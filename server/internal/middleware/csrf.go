package middleware

import (
	"net/http"
	"net/url"
	"strings"

	"github.com/gin-gonic/gin"
)

// CSRF 写操作同源校验：cookie 认证的写请求（POST/PUT/PATCH/DELETE）必须携带
// 与本站同源的 Origin（或 Referer），否则拒绝——防止跨站站点伪造站长请求。
// 浏览器跨站请求会自动带上攻击者域的 cookie，但 Origin/Referer 会暴露来源。
// allowedOrigin 形如 https://sso.example.com（不含路径）。
func CSRF(allowedOrigin string) gin.HandlerFunc {
	origin := strings.TrimRight(allowedOrigin, "/")
	return func(c *gin.Context) {
		switch c.Request.Method {
		case http.MethodGet, http.MethodHead, http.MethodOptions:
			c.Next()
			return
		}
		if sameOrigin(c, origin) {
			c.Next()
			return
		}
		c.AbortWithStatusJSON(http.StatusForbidden, gin.H{"error": "跨站请求被拒绝（CSRF 防护）"})
	}
}

// sameOrigin 判断请求来源与本站同源：Origin 头优先，缺失则看 Referer。
func sameOrigin(c *gin.Context, origin string) bool {
	if origin == "" {
		return true // 未配置站点地址时不强制（避免误伤合法部署）
	}
	if o := strings.TrimSpace(c.GetHeader("Origin")); o != "" {
		return originMatches(o, origin)
	}
	if ref := strings.TrimSpace(c.GetHeader("Referer")); ref != "" {
		return originMatches(ref, origin)
	}
	// 既无 Origin 也无 Referer：非浏览器客户端（如服务端脚本）放行；
	// 浏览器写请求总会带其一，缺失即视为可疑但交给上层鉴权兜底。
	return true
}

func originMatches(raw, origin string) bool {
	u, err := url.Parse(raw)
	if err != nil {
		return false
	}
	got := u.Scheme + "://" + u.Host
	return strings.EqualFold(got, origin)
}
