package service

import (
	"errors"
	"os"
	"testing"

	mysqldriver "github.com/go-sql-driver/mysql"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"

	"github.com/modern-day-team/Modernchat-sso/server/internal/apperr"
	"github.com/modern-day-team/Modernchat-sso/server/internal/model"
	"github.com/modern-day-team/Modernchat-sso/server/internal/store"
)

// newAccountTestDB 连接 CI/本地注入的 MySQL（DB_DSN）；不可用则跳过。
// 使用独立测试库，避免与 store 包的测试并行运行时互相清理数据。
func newAccountTestDB(t *testing.T) *gorm.DB {
	t.Helper()
	dsn := os.Getenv("DB_DSN")
	if dsn == "" {
		t.Skip("DB_DSN 未设置，跳过账号服务集成测试（CI 已配置 MySQL 服务）")
	}
	cfg, err := mysqldriver.ParseDSN(dsn)
	if err != nil {
		t.Skipf("DB_DSN 解析失败，跳过：%v", err)
	}
	const dbName = "modernchat_sso_account_test"
	adminCfg := *cfg
	adminCfg.DBName = ""
	adminDB, err := gorm.Open(mysql.Open(adminCfg.FormatDSN()), &gorm.Config{})
	if err != nil {
		t.Skipf("数据库连接失败，跳过：%v", err)
	}
	t.Cleanup(func() {
		if sqlDB, derr := adminDB.DB(); derr == nil {
			_ = sqlDB.Close()
		}
	})
	if err := adminDB.Exec("CREATE DATABASE IF NOT EXISTS `" + dbName + "`").Error; err != nil {
		t.Skipf("创建测试库失败，跳过：%v", err)
	}
	cfg.DBName = dbName
	db, err := gorm.Open(mysql.Open(cfg.FormatDSN()), &gorm.Config{})
	if err != nil {
		t.Skipf("连接测试库失败，跳过：%v", err)
	}
	t.Cleanup(func() {
		if sqlDB, derr := db.DB(); derr == nil {
			_ = sqlDB.Close()
		}
	})
	if err := db.AutoMigrate(
		&model.User{}, &model.SystemSetting{}, &model.EmailCode{},
		&model.LoginAttempt{}, &model.PasswordReset{},
	); err != nil {
		t.Fatalf("AutoMigrate: %v", err)
	}
	cleanup := func() {
		db.Exec("DELETE FROM password_resets")
		db.Exec("DELETE FROM email_codes")
		db.Exec("DELETE FROM login_attempts")
		db.Exec("DELETE FROM system_settings")
		db.Exec("DELETE FROM users")
	}
	cleanup()
	t.Cleanup(cleanup)
	return db
}

func newTestUser(t *testing.T, db *gorm.DB, username string) *model.User {
	t.Helper()
	hash, err := bcrypt.GenerateFromPassword([]byte("test-password"), bcrypt.DefaultCost)
	if err != nil {
		t.Fatalf("生成 bcrypt 失败: %v", err)
	}
	u := &model.User{Username: username, PasswordHash: string(hash), Nickname: username}
	if err := db.Create(u).Error; err != nil {
		t.Fatalf("创建测试用户失败: %v", err)
	}
	return u
}

// TestUpdateProfile_PersistsVerifiedEmail 换绑邮箱必须落库并置验证态；
// 昵称上限按 rune 计（旧实现用字节长度，7 字以上中文昵称会被误拒）。
func TestUpdateProfile_PersistsVerifiedEmail(t *testing.T) {
	db := newAccountTestDB(t)
	users := store.NewUserStore(db)
	emailCodes := store.NewEmailCodeStore(db, "test-secret-for-account-test")
	settings := store.NewSettingStore(db)
	svc := NewAccountService(users, emailCodes, nil, nil, settings, nil, "http://localhost", "test-secret-for-account-test", "")

	u := newTestUser(t, db, "profile-owner")
	const newEmail = "new@example.com"
	code, _, err := emailCodes.Issue(newEmail, EmailPurposeChange)
	if err != nil {
		t.Fatalf("Issue 验证码: %v", err)
	}
	if code == "" {
		t.Fatal("首次发送验证码不应命中冷却")
	}

	nickname := "这是一个超过六个汉字的新昵称"
	// 邮箱带空格与大写：应被规范化后再落库
	if err := svc.UpdateProfile(u.ID, nickname, "  New@Example.COM  ", code); err != nil {
		t.Fatalf("UpdateProfile: %v", err)
	}

	got, err := users.FindByID(u.ID)
	if err != nil {
		t.Fatalf("FindByID: %v", err)
	}
	if got.Email == nil || *got.Email != newEmail {
		t.Fatalf("换绑后的邮箱应落库为 %q，got %v", newEmail, got.Email)
	}
	if !got.EmailVerified {
		t.Fatal("验证码通过的换绑邮箱应置 EmailVerified=true")
	}
	if got.Nickname != nickname {
		t.Fatalf("昵称应为 %q，got %q", nickname, got.Nickname)
	}
}

// TestUpdateProfile_RejectsDuplicateEmail 换绑到他人邮箱必须返回 ErrEmailTaken（而非撞唯一索引 500）。
func TestUpdateProfile_RejectsDuplicateEmail(t *testing.T) {
	db := newAccountTestDB(t)
	users := store.NewUserStore(db)
	settings := store.NewSettingStore(db)
	svc := NewAccountService(users, store.NewEmailCodeStore(db, "test-secret-for-account-test"), nil, nil, settings, nil,
		"http://localhost", "test-secret-for-account-test", "")

	u := newTestUser(t, db, "profile-duplicate-a")
	other := newTestUser(t, db, "profile-duplicate-b")
	taken := "taken@example.com"
	if err := db.Model(&model.User{}).Where("id = ?", other.ID).Update("email", taken).Error; err != nil {
		t.Fatalf("设置他人邮箱: %v", err)
	}

	err := svc.UpdateProfile(u.ID, "", taken, "")
	if !errors.Is(err, apperr.ErrEmailTaken) {
		t.Fatalf("换绑到他人邮箱应返回 ErrEmailTaken，got %v", err)
	}
}

// TestSetRole_UnknownUser 不存在的用户不能静默返回成功（store 的 UPDATE 0 行不报错）。
func TestSetRole_UnknownUser(t *testing.T) {
	db := newAccountTestDB(t)
	svc := NewAdminService(store.NewUserStore(db), nil)

	if err := svc.SetRole(1_000_000, "user", "", 0, ""); !errors.Is(err, apperr.ErrUserNotFound) {
		t.Fatalf("不存在的用户应返回 ErrUserNotFound，got %v", err)
	}
}
