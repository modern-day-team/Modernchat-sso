package service

import (
	"crypto/rand"
	"errors"
	"log/slog"
	"math/big"
	"time"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"

	"github.com/modern-day-team/Modernchat-sso/server/internal/apperr"
	"github.com/modern-day-team/Modernchat-sso/server/internal/model"
	"github.com/modern-day-team/Modernchat-sso/server/internal/store"
)

// resetPasswordAlphabet 站长重置密码的随机字母表：排除易混淆字符（i/l/1/0/o，主仓库同款）。
const resetPasswordAlphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"

// AdminService 站长账号管理业务（约束与副作用在此，handler 只做 HTTP 映射）。
type AdminService struct {
	users         *store.UserStore
	loginAttempts *store.LoginAttemptStore
	audit         *store.AuditStore // 审计写入（组合根注入；nil 时跳过落审计）
}

// NewAdminService 构造。
func NewAdminService(users *store.UserStore, loginAttempts *store.LoginAttemptStore) *AdminService {
	return &AdminService{users: users, loginAttempts: loginAttempts}
}

// SetAuditStore 注入审计写入（组合根调用；未注入时写操作不落审计）。
func (s *AdminService) SetAuditStore(a *store.AuditStore) { s.audit = a }

// recordAudit 落一条审计；写入失败只告警不阻断业务（审计是旁路）。
func (s *AdminService) recordAudit(operator string, operatorID uint, ip, action string, targetID uint, targetName, detail string) {
	if s.audit == nil {
		return
	}
	if err := s.audit.Create(&model.AuditLog{
		OperatorID: operatorID, Operator: operator, Action: action,
		TargetID: targetID, TargetName: targetName, IP: ip, Detail: detail,
	}); err != nil {
		slog.Warn("审计写入失败", "action", action, "err", err.Error())
	}
}

// List 分页用户列表（page/pageSize 归一在 store 层）。
func (s *AdminService) List(page, pageSize int, kw, role, status string) ([]model.User, int64, error) {
	return s.users.List(store.UserListQuery{
		Page: page, PageSize: pageSize, Kw: kw, Role: role, Status: status,
	})
}

// userByID 按 id 取用户；不存在返回 404 语义错误。
func (s *AdminService) userByID(id uint) (*model.User, error) {
	u, err := s.users.FindByID(id)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, apperr.ErrUserNotFound
		}
		return nil, err
	}
	return u, nil
}

// Ban 封禁：days 0-3650（0=永久 +100 年）；封禁 admin 角色→403；tv bump 全端失效。
// operator/ip 用于审计落库。
func (s *AdminService) Ban(id uint, days int, reason, operator string, operatorID uint, ip string) error {
	if days < 0 || days > 3650 {
		return apperr.ErrInvalidDays
	}
	u, err := s.userByID(id)
	if err != nil {
		return err
	}
	if u.Role == "admin" {
		return apperr.ErrCannotBanAdmin
	}
	var until time.Time
	if days == 0 {
		until = time.Now().AddDate(100, 0, 0)
	} else {
		until = time.Now().AddDate(0, 0, days)
	}
	u.BannedUntil = &until
	if reason != "" {
		u.BanReason = &reason
	} else {
		u.BanReason = nil // 清掉上次封禁残留的原因
	}
	u.TokenVersion++
	if err := s.users.Save(u); err != nil {
		return err
	}
	s.recordAudit(operator, operatorID, ip, "ban", id, u.Username, "封禁用户")
	return nil
}

// Unban 解封：清 BannedUntil/BanReason；不 bump tv（被禁用户本就无有效 token，主仓库同款）。
func (s *AdminService) Unban(id uint, operator string, operatorID uint, ip string) error {
	u, err := s.userByID(id)
	if err != nil {
		return err
	}
	u.BannedUntil = nil
	u.BanReason = nil
	if err := s.users.Save(u); err != nil {
		return err
	}
	s.recordAudit(operator, operatorID, ip, "unban", id, u.Username, "解封用户")
	return nil
}

// ResetPassword 生成 12 位随机密码（排除易混字符），tv bump 全端失效；返回新密码供站长转达。
func (s *AdminService) ResetPassword(id uint, operator string, operatorID uint, ip string) (string, error) {
	u, err := s.userByID(id)
	if err != nil {
		return "", err
	}
	b := make([]byte, 12)
	for i := range b {
		k, err := rand.Int(rand.Reader, big.NewInt(int64(len(resetPasswordAlphabet))))
		if err != nil {
			return "", err
		}
		b[i] = resetPasswordAlphabet[k.Int64()]
	}
	newPassword := string(b)
	hash, err := bcrypt.GenerateFromPassword([]byte(newPassword), bcrypt.DefaultCost)
	if err != nil {
		return "", err
	}
	u.PasswordHash = string(hash)
	u.TokenVersion++
	if err := s.users.Save(u); err != nil {
		return "", err
	}
	s.recordAudit(operator, operatorID, ip, "reset_password", id, u.Username, "站长重置密码")
	return newPassword, nil
}

// SetRole 角色变更（admin/user）；降职最后站长→403。
// 不 bump tv——Auth 每请求查库，角色变更即时生效（主仓库注释同款）。
func (s *AdminService) SetRole(id uint, role, operator string, operatorID uint, ip string) error {
	if role != "user" && role != "admin" {
		return apperr.ErrInvalidRole
	}
	// 先确认目标存在：store 的 SetRole 对不存在的 id 只会 UPDATE 0 行并返回 nil
	u, err := s.userByID(id)
	if err != nil {
		return err
	}
	err = s.users.SetRole(id, role)
	if errors.Is(err, store.ErrLastAdmin) {
		return apperr.ErrLastAdmin
	}
	if err != nil {
		return err
	}
	s.recordAudit(operator, operatorID, ip, "set_role", id, u.Username, "改角色为 "+role)
	return nil
}
