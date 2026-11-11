import { readonly, ref } from 'vue'

export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'native-theme'
const DARK_QUERY = '(prefers-color-scheme: dark)'

const theme = ref<Theme>('light')
let started = false

function media(): MediaQueryList | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null
  return window.matchMedia(DARK_QUERY)
}

function readStored(): Theme | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

function systemTheme(): Theme {
  return media()?.matches ? 'dark' : 'light'
}

function syncMeta(next: Theme) {
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', next === 'dark' ? '#121212' : '#fffefe')
}

function apply(next: Theme, persist: boolean) {
  theme.value = next
  if (typeof document === 'undefined') return

  const root = document.documentElement
  root.dataset.theme = next
  root.style.colorScheme = next
  syncMeta(next)

  if (!persist) return
  try {
    window.localStorage.setItem(STORAGE_KEY, next)
  } catch {
    /* El almacenamiento puede estar bloqueado; el tema sigue funcionando. */
  }
}

/**
 * Lee la preferencia guardada (o la del sistema) una sola vez y mantiene el
 * atributo data-theme sincronizado con el DOM. El script de index.html aplica
 * el tema antes del primer pintado para evitar el destello claro.
 */
export function initTheme() {
  if (started) return
  started = true

  apply(readStored() ?? systemTheme(), false)

  const query = media()
  if (!query) return

  query.addEventListener?.('change', (event) => {
    if (readStored()) return
    apply(event.matches ? 'dark' : 'light', false)
  })
}

export function useTheme() {
  initTheme()

  function setTheme(next: Theme) {
    apply(next, true)
  }

  function toggleTheme() {
    apply(theme.value === 'dark' ? 'light' : 'dark', true)
  }

  return { theme: readonly(theme), setTheme, toggleTheme }
}
