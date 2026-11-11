// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'

function mockSystemDark(dark: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches: dark,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }) as unknown as MediaQueryList,
  )
}

async function loadTheme() {
  const mod = await import('./useTheme')
  return mod.useTheme()
}

beforeEach(() => {
  vi.resetModules()
  window.localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.style.colorScheme = ''
  document.head.innerHTML = '<meta name="theme-color" content="#fffefe" />'
  mockSystemDark(false)
})

describe('tema claro/oscuro', () => {
  it('aplica y guarda el tema elegido, y actualiza theme-color', async () => {
    const { theme, setTheme } = await loadTheme()

    expect(theme.value).toBe('light')

    setTheme('dark')

    expect(theme.value).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.documentElement.style.colorScheme).toBe('dark')
    expect(window.localStorage.getItem('native-theme')).toBe('dark')
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#121212')

    setTheme('light')

    expect(document.documentElement.dataset.theme).toBe('light')
    expect(window.localStorage.getItem('native-theme')).toBe('light')
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#fffefe')
  })

  it('alterna el tema y respeta la preferencia del sistema sin nada guardado', async () => {
    mockSystemDark(true)

    const { theme, toggleTheme } = await loadTheme()

    expect(theme.value).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(window.localStorage.getItem('native-theme')).toBeNull()

    toggleTheme()

    expect(theme.value).toBe('light')
    expect(window.localStorage.getItem('native-theme')).toBe('light')
  })
})
