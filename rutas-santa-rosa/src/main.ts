import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { initTheme } from './composables/useTheme'
import { reveal } from './directives/reveal'
import './style.css'

initTheme()

createApp(App).directive('reveal', reveal).use(createPinia()).use(router).mount('#app')
