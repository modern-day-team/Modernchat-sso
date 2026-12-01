// Package service 业务层：账号/认证业务规则唯一归属地。
// 只依赖 store、token、apperr、mailer（本包），不感知 HTTP（gin）；错误一律返回 apperr 哨兵。
package service

import (
	"cmp"
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"errors"
	"fmt"
	"log/slog"
	"regexp"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"

	"github.com/modern-day-team/Modernchat-sso/server/internal/apperr"
	"github.com/modern-day-team/Modernchat-sso/server/internal/model"
	"github.com/modern-day-team/Modernchat-sso/server/internal/store"
	"github.com/modern-day-team/Modernchat-sso/server/internal/token"
)

// 邮件验证用途（业务概念；store 层只收字符串）。
const (
	EmailPurposeRegister = "register"
	EmailPurposeChange   = "change_email"
)

// usernamePattern 用户名规则与主仓库一致：3-20 位，仅字母/数字/下划线/连字符（规格 §4）。
var usernamePattern = regexp.MustCompile(`^[a-zA-Z0-9_-]{3,20}$`)

// 邮箱规则与主仓库一致（规格 §4）：^[^\s@]+@[^\s@]+\.[^\s@]+$，≤254 字符
var emailPattern = regexp.MustCompile(`^[^\s@]+@[^\s@]+\.[^\s@]+$`)

// 头像默认取色板（与主仓库 TDesign 色系一致）。
var avatarPalette = []string{"#0052d9", "#2ba471", "#d54941", "#ed7b2f", "#ca8d04"}

// AccountService 账号业务。
type AccountService struct {
	users         *store.UserStore
	emailCodes    *store.EmailCodeStore
	resets        *store.PasswordResetStore
	loginAttempts *store.LoginAttemptStore
	settings      *store.SettingStore
	mailer        Mailer
	publicURL     string     // 门户公开地址（重置密码链接前缀）
	secret        string     // JWT 签名密钥（与主仓库共享同一值即 token 互认）
	setupToken    string     // 安装令牌：首个注册账号须携带才能成为 admin
	registerMu    sync.Mutex // 串行化注册（首账号判定防竞态；服务为单实例部署）
}

// NewAccountService 构造。emailCodes/mailer/loginAttempts/settings/resets 允许 nil，对应能力降级：
// 无邮件通道时注册邮箱验证走 503 降级守卫（首账号豁免），无锁定表时不锁定。
func NewAccountService(users *store.UserStore, emailCodes *store.EmailCodeStore, mailer Mailer,
	loginAttempts *store.LoginAttemptStore, settings *store.SettingStore,
	resets *store.PasswordResetStore, publicURL, secret, setupToken string) *AccountService {
	return &AccountService{
		users: users, emailCodes: emailCodes, mailer: mailer,
		loginAttempts: loginAttempts, settings: settings,
		resets: resets, publicURL: publicURL, secret: secret, setupToken: setupToken,
	}
}

// dummyHash 等时化用：邮箱不存在时也跑一次同成本 bcrypt 比较，防时序探测邮箱存在性
// （主仓库 Forgot 同款；比较结果弃用）。
var dummyHash = func() string {
	h, _ := bcrypt.GenerateFromPassword([]byte("timing-equalizer"), bcrypt.DefaultCost)
	return string(h)
}()

// ops 运行开关（settings 缺失时回退默认值）。
func (s *AccountService) ops() store.Ops {
	if s.settings == nil {
		return store.DefaultOps()
	}
	return s.settings.Ops()
}

// mailerReady 邮件服务是否就绪（对齐主仓库的单一门禁）。
func (s *AccountService) mailerReady() bool {
	return s.mailer != nil && s.mailer.Enabled()
}

// Register 注册：参数校验、站点开关、邮箱验证码、首个注册者携安装令牌成为 admin（防抢注）、默认头像色。
func (s *AccountService) Register(username, password, nickname string, email, emailCode, setupToken string) (*model.User, error) {
	if !usernamePattern.MatchString(username) || len(password) < 6 || len(password) > 72 {
		return nil, apperr.ErrInvalidInput
	}
	ops := s.ops()
	if !ops.AllowRegister {
		return nil, apperr.ErrRegisterClosed
	}
	if ops.RequireEmailVerify && email == "" {
		return nil, apperr.ErrEmailRequired
	}
	if email != "" {
		email = normalizeEmail(email)
		if !validEmail(email) {
			return nil, apperr.ErrInvalidEmail
		}
		if _, err := s.users.FindByEmail(email); err == nil {
			return nil, apperr.ErrEmailTaken
		} else if !errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, err
		}
	}
	count, err := s.users.Count()
	if err != nil {
		return nil, err
	}
	mailerReady := s.mailerReady()
	// 首账号豁免验证码（部署引导）；RequireEmailVerify 开启且非首账号时强制（主仓库同款）。
	needCode := ops.RequireEmailVerify && mailerReady && count > 0
	if ops.RequireEmailVerify && !mailerReady && count > 0 {
		// 降级守卫：不能因为邮件没配好就绕过验证策略批量注册（主仓库同款）
		return nil, apperr.ErrMailNotReady
	}
	if needCode {
		if emailCode == "" {
			return nil, apperr.ErrEmailCodeRequired
		}
		ok, err := s.emailCodes.Verify(email, EmailPurposeRegister, emailCode)
		if err != nil {
			return nil, err
		}
		if !ok {
			return nil, apperr.ErrEmailCodeInvalid
		}
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return nil, err
	}
	u := model.User{
		Username:      username,
		PasswordHash:  string(hash),
		Nickname:      cmp.Or(nickname, username),
		AvatarColor:   avatarPalette[int(count)%len(avatarPalette)],
		EmailVerified: needCode,
	}
	if email != "" {
		u.Email = &email
	}
	// 首个注册者即为管理员：须持有部署方安装令牌（SETUP_TOKEN，未配置时启动随机生成并记日志），
	// 防止全新部署被抢先注册接管。count 读到 Create 全程持锁，两个并发注册不能都看到 count==0。
	s.registerMu.Lock()
	defer s.registerMu.Unlock()
	count, err = s.users.Count()
	if err != nil {
		return nil, err
	}
	if count == 0 {
		if s.setupToken == "" || subtle.ConstantTimeCompare([]byte(setupToken), []byte(s.setupToken)) != 1 {
			return nil, apperr.ErrSetupRequired
		}
		u.Role = "admin"
	}
	if err := s.users.Create(&u); err != nil {
		// 用户名/邮箱唯一索引兜底并发场景
		return nil, err
	}
	return &u, nil
}

// SendEmailCode 生成并发送邮箱验证码；返回冷却秒数
// （冷却期内返回剩余+1，防枚举——与主仓库一致）。
func (s *AccountService) SendEmailCode(email, purpose string) (int, error) {
	if !s.mailerReady() {
		return 0, apperr.ErrMailNotReady
	}
	email = normalizeEmail(email)
	if !validEmail(email) {
		return 0, apperr.ErrInvalidEmail
	}
	code, retryAfter, err := s.emailCodes.Issue(email, purpose)
	if err != nil {
		return 0, err
	}
	if code == "" {
		return int(retryAfter.Seconds()) + 1, nil
	}
	subject, body := emailCodeMessage(purpose, code)
	if err := s.mailer.Send(context.Background(), MailMessage{To: email, Subject: subject, Text: body}); err != nil {
		// 项目组规则：日志不含验证码正文
		slog.Error("验证码邮件发送失败", "err", err, "purpose", purpose)
		return 0, apperr.ErrMailSendFailed
	}
	return int(store.EmailCodeCooldown.Seconds()), nil
}

// emailCodeMessage 验证码邮件文案（对齐主仓库 mailer.go SendVerifyCode）。
func emailCodeMessage(purpose, code string) (subject, body string) {
	switch purpose {
	case EmailPurposeRegister:
		subject = "Modernchat SSO 注册验证码"
		body = fmt.Sprintf("你的注册验证码是：%s\n有效期 10 分钟，仅可使用一次，请勿转发给他人。\n若非本人操作，请忽略本邮件。", code)
	default:
		subject = "Modernchat SSO 邮箱验证码"
		body = fmt.Sprintf("你的验证码是：%s\n有效期 10 分钟，仅可使用一次，请勿转发给他人。\n若非本人操作，请忽略本邮件。", code)
	}
	return subject, body
}

// Login 登录：校验凭证（锁定只拦错误凭据）→ 封禁检查 → 签发 token。
// 项目组规则：登录失败只记用户名与 IP，绝不记密码/令牌；账号不存在与密码错误同一错误。
// 锁定语义（防定向封号/登录 DoS）：失败计数只针对错误密码；密码正确即放行并清零——
// 攻击者连错 5 次锁的是「错误凭据的尝试」，真实用户凭正确密码随时能登录。
func (s *AccountService) Login(username, password, ip string) (string, *model.User, error) {
	ops := s.ops()
	u, err := s.users.FindByUsername(username)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			slog.Warn("登录失败", "username", username, "ip", ip)
			return "", nil, apperr.ErrInvalidCredentials
		}
		return "", nil, err
	}
	if err := bcrypt.CompareHashAndPassword([]byte(u.PasswordHash), []byte(password)); err != nil {
		slog.Warn("登录失败", "username", username, "ip", ip)
		if s.loginAttempts != nil && ops.LoginMaxAttempts > 0 {
			lockedUntil, lerr := s.loginAttempts.IsLocked(username)
			if lerr != nil {
				return "", nil, lerr
			}
			if lockedUntil.After(time.Now()) {
				// 锁定期内拒绝错误凭据但不续锁（续锁会被无限延长=永久封号）
				mins := int(time.Until(lockedUntil).Minutes()) + 1
				return "", nil, fmt.Errorf("%w，请 %d 分钟后重试", apperr.ErrAccountLocked, mins)
			}
			if ferr := s.loginAttempts.Fail(username, ops.LoginMaxAttempts, time.Duration(ops.LoginLockMinutes)*time.Minute); ferr != nil {
				slog.Warn("登录失败计数写入失败", "err", ferr)
			}
		}
		return "", nil, apperr.ErrInvalidCredentials
	}
	if u.IsBanned() {
		return "", nil, bannedErr(u.BanReason)
	}
	// 凭据正确即删除失败记录（计数清零，同时解除已生效的锁定）
	if s.loginAttempts != nil {
		if rerr := s.loginAttempts.Reset(username); rerr != nil {
			slog.Warn("登录失败计数清零失败", "err", rerr)
		}
	}
	t, err := token.Issue(u.ID, u.TokenVersion, s.secret)
	if err != nil {
		return "", nil, err
	}
	return t, u, nil
}

// Logout 登出：token_version + 1，使该用户已签发的全部 token 失效。
func (s *AccountService) Logout(userID uint) error {
	return s.users.BumpTokenVersion(userID)
}

// Forgot 忘记密码：为存在邮箱的用户签发重置令牌并发邮件；恒不暴露邮箱存在性。
// 发送失败只记日志（对齐主仓库 SendResetLink 吞错语义，区别于验证码的显式 503）。
func (s *AccountService) Forgot(email string) {
	email = normalizeEmail(email)
	if !validEmail(email) {
		return
	}
	u, err := s.users.FindByEmail(email)
	if err != nil {
		// 邮箱不存在：跑一次同成本 bcrypt 等时化后静默返回（响应恒 ok）
		if errors.Is(err, gorm.ErrRecordNotFound) {
			_ = bcrypt.CompareHashAndPassword([]byte(dummyHash), []byte(email))
		}
		return
	}
	tokenBytes := make([]byte, 32)
	if _, err := rand.Read(tokenBytes); err != nil {
		slog.Error("重置令牌生成失败", "err", err)
		return
	}
	tokenStr := hex.EncodeToString(tokenBytes)
	pr := model.PasswordReset{
		UserID:    u.ID,
		Token:     tokenStr,
		ExpiresAt: time.Now().Add(15 * time.Minute),
	}
	if err := s.resets.Create(&pr); err != nil {
		slog.Error("重置令牌落库失败", "err", err)
		return
	}
	link := strings.TrimSuffix(s.publicURL, "/") + "/forgot?token=" + tokenStr
	msg := MailMessage{
		To:      email,
		Subject: "Modernchat SSO 密码重置",
		Text: fmt.Sprintf(
			"请在 15 分钟内点击以下链接重置密码：\n\n%s\n\n若链接无法点击，可打开「忘记密码」页面并把下面的令牌粘贴进去：\n\n%s\n\n若非本人操作，请忽略本邮件。\n",
			link, tokenStr,
		),
	}
	// 与验证码不同：重置邮件发送失败只记日志，不影响响应（防暴露邮箱存在性）
	if err := s.mailer.Send(context.Background(), msg); err != nil {
		slog.Error("重置密码邮件发送失败", "err", err)
	}
}

// Reset 重置密码：校验令牌 → 同一事务内消费令牌 + 写新密码 + token_version++（全端失效）。
// SSO 无 WS：tv bump 即等效主仓库的 KickUser（旧 token 立即 401）。
func (s *AccountService) Reset(tokenStr, newPassword string) error {
	if len(newPassword) < 6 || len(newPassword) > 72 {
		return apperr.ErrInvalidInput
	}
	pr, err := s.resets.Valid(tokenStr)
	if err != nil {
		return err
	}
	if pr == nil {
		return apperr.ErrResetTokenInvalid
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(newPassword), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	err = s.resets.Use(pr, func(tx *gorm.DB) error {
		var u model.User
		if err := tx.First(&u, pr.UserID).Error; err != nil {
			return err
		}
		u.PasswordHash = string(hash)
		u.TokenVersion++
		return tx.Save(&u).Error
	})
	if errors.Is(err, store.ErrResetTokenUsed) {
		return apperr.ErrResetTokenStale
	}
	if err != nil {
		return err
	}
	slog.Info("密码重置成功", "uid", pr.UserID)
	return nil
}

// ChangePassword 自身改密（SSO 新增端点，主仓库本期无独立入口）：旧密码校验 + tv bump 全端失效。
func (s *AccountService) ChangePassword(userID uint, oldPassword, newPassword string) error {
	if len(newPassword) < 6 || len(newPassword) > 72 {
		return apperr.ErrInvalidInput
	}
	u, err := s.users.FindByID(userID)
	if err != nil {
		return err
	}
	if err := bcrypt.CompareHashAndPassword([]byte(u.PasswordHash), []byte(oldPassword)); err != nil {
		return apperr.ErrOldPassword
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(newPassword), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	u.PasswordHash = string(hash)
	u.TokenVersion++
	if err := s.users.Save(u); err != nil {
		return err
	}
	slog.Info("用户改密成功", "uid", u.ID)
	return nil
}

// UpdateProfile 改昵称 / 换绑邮箱：
//   - 昵称 1-20 runes（空则保持不变）
//   - 邮箱未变则不动；换绑时站点开启邮箱验证须带新邮箱验证码（消费后置 verified）
//   - 换绑成功置 EmailVerified（与注册同口径：未走验证码的邮箱不视为已验证）
func (s *AccountService) UpdateProfile(userID uint, nickname, email, emailCode string) error {
	u, err := s.users.FindByID(userID)
	if err != nil {
		return err
	}
	if nickname != "" {
		if utf8.RuneCountInString(nickname) > 20 {
			return apperr.ErrInvalidInput
		}
		u.Nickname = nickname
	}
	// 邮箱：空 = 不变；与原值相同 = 保持原状；不同 = 换绑
	email = normalizeEmail(email)
	ops := s.ops()
	if email != "" && (u.Email == nil || *u.Email != email) {
		if !validEmail(email) {
			return apperr.ErrInvalidEmail
		}
		// 与注册同口径：先查重，避免撞唯一索引后落到 500
		if other, ferr := s.users.FindByEmail(email); ferr == nil {
			if other.ID != u.ID {
				return apperr.ErrEmailTaken
			}
		} else if !errors.Is(ferr, gorm.ErrRecordNotFound) {
			return ferr
		}
		verified := false
		if ops.RequireEmailVerify {
			if emailCode == "" {
				return apperr.ErrEmailCodeRequired
			}
			purpose := EmailPurposeChange
			ok, verr := s.emailCodes.Verify(email, purpose, emailCode)
			if verr != nil {
				return verr
			}
			if !ok {
				return apperr.ErrEmailCodeInvalid
			}
			verified = true
		}
		u.Email = &email
		u.EmailVerified = verified
		slog.Info("用户换绑邮箱成功", "uid", u.ID)
	}
	if err := s.users.Save(u); err != nil {
		return err
	}
	return nil
}

// Authenticate 把原始凭证（JWT）解析为当前用户，供 HTTP 中间件经窄接口调用。
// 复核 token_version（旧 token 一律失效）与封禁状态。
func (s *AccountService) Authenticate(rawToken string) (*model.User, error) {
	claims, err := token.Parse(rawToken, s.secret)
	if err != nil {
		return nil, apperr.ErrInvalidToken
	}
	u, err := s.users.FindByID(claims.UID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, apperr.ErrInvalidToken
		}
		return nil, err
	}
	if u.TokenVersion != claims.TV {
		return nil, apperr.ErrInvalidToken
	}
	if u.IsBanned() {
		return nil, bannedErr(u.BanReason)
	}
	return u, nil
}

func bannedErr(reason *string) error {
	if reason == nil || *reason == "" {
		return apperr.ErrBanned
	}
	return fmt.Errorf("%w：%s", apperr.ErrBanned, *reason)
}

// normalizeEmail 去空格小写（主仓库 mailer.go NormalizeEmail 同语义）。
func normalizeEmail(s string) string { return strings.ToLower(strings.TrimSpace(s)) }

func validEmail(s string) bool {
	return len(s) <= 254 && emailPattern.MatchString(s)
}
