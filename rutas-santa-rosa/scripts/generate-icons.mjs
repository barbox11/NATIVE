import { fileURLToPath, URL } from 'node:url'
import sharp from 'sharp'

const root = fileURLToPath(new URL('..', import.meta.url))
const source = `${root}/public/icon.svg`

const sizes = [
  ['public/pwa-64x64.png', 64],
  ['public/pwa-192x192.png', 192],
  ['public/pwa-512x512.png', 512],
  ['public/apple-touch-icon-180x180.png', 180],
]

for (const [file, size] of sizes) {
  await sharp(source).resize(size, size).png().toFile(`${root}/${file}`)
}

// La zona segura de un ícono maskable es el 80% central: se escala el arte y
// se rellena con el mismo carbón de marca para que cualquier máscara encaje.
const inner = await sharp(source).resize(400, 400).png().toBuffer()
await sharp(inner)
  .extend({ top: 56, bottom: 56, left: 56, right: 56, background: '#232323' })
  .png()
  .toFile(`${root}/public/maskable-icon-512x512.png`)

console.log('Íconos de NATIVE generados.')
