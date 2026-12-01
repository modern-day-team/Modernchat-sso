package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestCSRFRejectsCrossSiteWrite(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.POST("/x", CSRF("https://sso.example.com"), func(c *gin.Context) { c.JSON(http.StatusOK, gin.H{"ok": true}) })

	// 跨站 Origin：拒绝
	req := httptest.NewRequest(http.MethodPost, "/x", nil)
	req.Header.Set("Origin", "https://evil.example")
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	if w.Code != http.StatusForbidden {
		t.Errorf("跨站 Origin 应 403，实际 %d", w.Code)
	}

	// 同源 Origin：放行
	req = httptest.NewRequest(http.MethodPost, "/x", nil)
	req.Header.Set("Origin", "https://sso.example.com")
	w = httptest.NewRecorder()
	r.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Errorf("同源 Origin 应放行，实际 %d", w.Code)
	}

	// 同源 Referer（无 Origin）：放行
	req = httptest.NewRequest(http.MethodPost, "/x", nil)
	req.Header.Set("Referer", "https://sso.example.com/some/path")
	w = httptest.NewRecorder()
	r.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Errorf("同源 Referer 应放行，实际 %d", w.Code)
	}
}

func TestCSRFPassesSafeMethods(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.GET("/x", CSRF("https://sso.example.com"), func(c *gin.Context) { c.JSON(http.StatusOK, gin.H{"ok": true}) })

	for _, method := range []string{http.MethodGet} {
		req := httptest.NewRequest(method, "/x", nil)
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		if w.Code != http.StatusOK {
			t.Errorf("%s 应放行，实际 %d", method, w.Code)
		}
	}
}
