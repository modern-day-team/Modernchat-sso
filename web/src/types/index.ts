/** 与后端 model.User 的 JSON 形状一致（camelCase；PasswordHash/TokenVersion 不下发） */
export interface User {
  id: number
  username: string
  nickname: string
  avatarColor: string
  email?: string
  /** 邮箱是否已验证（Me 接口下发；列表接口由后端按同口径补充） */
  emailVerified?: boolean
  role: 'user' | 'admin'
  bannedUntil?: string
  banReason?: string
  createdAt: string
}
