import puppeteer from 'puppeteer-core'

const OUT = 'C:/Users/57320/AppData/Local/Temp/opencode/shots'
const BASE = 'http://127.0.0.1:5173/'

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--hide-scrollbars'],
})

const errors = []
function watch(p) {
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  p.on('pageerror', (e) => errors.push(e.message))
  return p
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const d = watch(await browser.newPage())
await d.setViewport({ width: 1440, height: 900 })
await d.goto(BASE, { waitUntil: 'networkidle2' })
await wait(6500)
await d.screenshot({ path: `${OUT}/u1-desktop.png` })

// hover en una tarjeta -> pin resaltado
await d.evaluate(() => {
  const card = document.querySelectorAll('.card')[2]
  card?.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
})
await wait(900)
await d.screenshot({ path: `${OUT}/u1-desktop-hover.png` })
const hoverClasses = await d.evaluate(() =>
  [...document.querySelectorAll('.pin.is-hovered')].map((el) => el.getAttribute('aria-label')),
)

// seleccionar
await d.evaluate(() => document.querySelectorAll('.card__open')[1]?.click())
await wait(2400)
await d.screenshot({ path: `${OUT}/u1-desktop-selected.png` })

const m = watch(await browser.newPage())
await m.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
await m.goto(BASE, { waitUntil: 'networkidle2' })
await wait(6500)
await m.screenshot({ path: `${OUT}/u1-mobile.png` })

await m.evaluate(() => document.querySelectorAll('.pin')[4]?.click())
await wait(2400)
await m.screenshot({ path: `${OUT}/u1-mobile-selected.png` })

console.log(JSON.stringify({ hoverClasses, errors }, null, 2))
await browser.close()
