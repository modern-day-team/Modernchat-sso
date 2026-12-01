// Modernchat-sso：Modernchat 项目组的 SSO 认证服务入口。
package main

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"github.com/modern-day-team/Modernchat-sso/server/internal/config"
	"github.com/modern-day-team/Modernchat-sso/server/internal/router"
	"github.com/modern-day-team/Modernchat-sso/server/internal/service"
	"github.com/modern-day-team/Modernchat-sso/server/internal/store"
)

func main() {
	slog.SetDefault(slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo})))

	cfg, err := config.Load()
	if err != nil {
		slog.Error("配置加载失败", "err", err)
		os.Exit(1)
	}
	db, err := store.Open(cfg.DBDSN, true)
	if err != nil {
		slog.Error("数据库连接失败（本地开发先在仓库根目录 docker compose up -d）", "err", err)
		os.Exit(1)
	}

	// 安装令牌：未配置 SETUP_TOKEN 且库中尚无用户时，随机生成一个并写入 0600 文件，
	// 首个注册账号须携带它才能成为 admin（防止全新部署被抢先注册接管）。
	// 令牌明文绝不进日志：只记录已生成与落盘路径，部署者从文件读取。
	if cfg.SetupToken == "" {
		users := store.NewUserStore(db)
		if n, err := users.Count(); err == nil && n == 0 {
			b := make([]byte, 16)
			if _, rerr := rand.Read(b); rerr == nil {
				cfg.SetupToken = hex.EncodeToString(b)
				tokenFile := strings.TrimSpace(os.Getenv("SETUP_TOKEN_FILE"))
				if tokenFile == "" {
					tokenFile = ".setup-token"
				}
				if err := os.WriteFile(tokenFile, []byte(cfg.SetupToken+"\n"), 0600); err != nil {
					slog.Error("安装令牌生成失败：无法写入 "+tokenFile+"，请改用环境变量 SETUP_TOKEN", "err", err)
					os.Exit(1)
				}
				slog.Warn("未配置 SETUP_TOKEN，已生成安装令牌并写入（0600）：首个注册账号请在注册请求中携带它成为管理员；读取路径：" + tokenFile)
			}
		}
	}

	// 站点开关、用户表等 store 的构建在 router 组合根内完成（main 只传 db）

	// 在线更新（站长侧）：WEB_UPDATE=false 整体关闭；可用性由 Updater.Available()
	// 检测（systemd 模板单元 + bin/ 下二进制）。更新源优先 RELEASE_API_URL/RELEASE_DL_URL，
	// 未配置时按 RELEASE_REPO_GITHUB 或默认官方仓库派生 GitHub Release 地址。
	var upd *service.Updater
	if cfg.WebUpdate {
		wd, wdErr := os.Getwd()
		root := ""
		if wdErr == nil {
			root = filepath.Dir(wd)
		}
		upd = service.NewUpdater(root, cfg.Port, service.ReleaseSource{
			API:   cfg.ReleaseAPIURL,
			DL:    cfg.ReleaseDLURL,
			Repo:  cfg.ReleaseRepoGitHub,
			Token: cfg.GitHubToken,
		})
		if upd.Available() {
			slog.Info("在线更新已启用", "repo", upd.Repo(), "root", upd.RootDir(), "port", upd.Port())
		}
	} else {
		upd = service.NewUpdater("", cfg.Port, service.ReleaseSource{})
		slog.Info("在线更新已关闭（WEB_UPDATE=false）")
	}

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           router.Setup(cfg, db, upd),
		ReadHeaderTimeout: 5 * time.Second,
	}

	go func() {
		slog.Info("SSO 服务启动", "port", cfg.Port)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			slog.Error("HTTP 服务异常退出", "err", err)
			os.Exit(1)
		}
	}()

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	<-ctx.Done()

	slog.Info("收到退出信号，正在优雅关机……")
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		slog.Error("关机超时", "err", err)
	}
	slog.Info("已退出")
}
