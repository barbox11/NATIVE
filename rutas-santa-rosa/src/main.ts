import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { initTheme } from './composables/useTheme'
import { vReveal } from './anim/reveal'
import './style.css'

initTheme()

createApp(App).use(createPinia()).use(router).directive('reveal', vReveal).mount('#app')
