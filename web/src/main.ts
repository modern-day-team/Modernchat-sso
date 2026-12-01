import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'
import { initTheme } from './composables/useTheme'
import i18n from './i18n'

// 引入 TDesign 的基础样式表（--td-* 令牌与主题跟随 documentElement[theme-mode]）；
// 不 app.use(TDesign)、不写任何 TDesign 组件：界面组件一律用 components/ui 下的自研套件，
// 避免整库进包。
import 'tdesign-vue-next/es/style/index.css'
// 浏览器默认样式复位：与主仓库的预检同一套规则（*{box-sizing;border-width:0;border-style:solid}、
// button 去 UA 灰底、标题/列表去默认边距、a 去下划线）。自研 Ui* 控件把「未声明即无边框、
// 无 UA 灰底」写进了约定（如 UiButton 的 border-none、UiPopup 的边框），不引入会与基准断开。
// 必须排在 main.css 之前：main.css 的 a{color;text-decoration} 需要有同等特异性才能覆盖。
import '@unocss/reset/tailwind.css'
import './assets/main.css'
// 栅格系统（与主仓库 web/src/assets/grid.css 逐字节相同）
import './assets/grid.css'
// UnoCSS 工具类最后引入
import 'virtual:uno.css'

const app = createApp(App)

initTheme() // 启动即落持久化的亮暗偏好（TDesign 令牌随 documentElement[theme-mode] 切换）

app.use(createPinia())
app.use(i18n)
app.use(router)

app.mount('#app')
