import { onScopeDispose, ref, type Ref } from 'vue'

/** 服务端冷却上限与基准一致（AuthView.vue:66 的 Math.min(600, …)） */
export const CODE_COOLDOWN_MAX = 600
/** 服务端没给 / 给了非法值时按 60s 起算（后端成功恒返回 60） */
export const CODE_COOLDOWN_DEFAULT = 60

/**
 * 把服务端 cooldownSeconds 归一成倒计时秒数：
 * 上限 600、下限 1；非数值或 ≤0 时退回 60。
 */
export function normalizeCooldown(seconds: unknown): number {
  const n = Math.floor(Number(seconds))
  if (!Number.isFinite(n) || n <= 0) return CODE_COOLDOWN_DEFAULT
  return Math.min(CODE_COOLDOWN_MAX, Math.max(1, n))
}

/**
 * 邮箱验证码冷却倒计时（注册 / 换绑邮箱共用）。
 *
 * 状态形状对齐基准 AuthView.vue:54-74：sending 表示请求中，cooldown 为剩余秒数
 * （>0 时按钮禁用并显示 {n} 秒后重发）。倒计时由服务端返回值驱动，不在前端自造 60s。
 */
export function useEmailCode(now: () => number = () => Date.now()) {
  const cooldown = ref(0)
  const sending = ref(false)
  let timer: ReturnType<typeof setInterval> | undefined
  let deadline = 0

  function stop() {
    if (timer !== undefined) {
      clearInterval(timer)
      timer = undefined
    }
  }

  function tick() {
    // 以截止时间而不是「减一」计算：标签页后台被节流时也不会把倒计时拖慢
    cooldown.value = Math.max(0, Math.ceil((deadline - now()) / 1000))
    if (cooldown.value <= 0) stop()
  }

  /** 开始倒计时（服务端返回值驱动） */
  function start(seconds: unknown) {
    const total = normalizeCooldown(seconds)
    deadline = now() + total * 1000
    cooldown.value = total
    stop()
    timer = setInterval(tick, 1000)
  }

  /** 冷却中不允许再次发送；sending 期间也不允许 */
  function canSend(): boolean {
    return !sending.value && cooldown.value <= 0
  }

  // 组件卸载（或宿主 effectScope 销毁）时立即停表，不在后台空转
  onScopeDispose(stop)

  return { cooldown: cooldown as Ref<number>, sending, start, stop, canSend }
}