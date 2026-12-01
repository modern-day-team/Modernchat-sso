package model

import "time"

// AuditLog SSO 站长操作审计：谁（operator）、从哪（ip）、何时、对哪个用户做了什么。
// 高危写操作（封禁/解封/重置密码/改角色/站点设置变更）成功后落一条。
type AuditLog struct {
	ID         uint      `gorm:"primaryKey" json:"id"`
	OperatorID uint      `json:"operatorId"`
	Operator   string    `gorm:"size:30" json:"operator"`     // 站长用户名快照
	Action     string    `gorm:"size:40;index" json:"action"` // ban | unban | reset_password | set_role | update_settings ...
	TargetID   uint      `json:"targetId,omitempty"`
	TargetName string    `gorm:"size:30" json:"targetName,omitempty"`
	IP         string    `gorm:"size:45" json:"ip,omitempty"`
	Detail     string    `gorm:"size:255" json:"detail,omitempty"`
	CreatedAt  time.Time `json:"createdAt"`
}
