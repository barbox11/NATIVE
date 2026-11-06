const MAX_BYTES = 10 * 1024 * 1024

async function loadBitmap(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file)
    } catch {
      // Algunos navegadores no decodifican ciertos formatos con esta API.
    }
  }

  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * Comprime una foto en el cliente: limita el lado mayor, re-encodea a JPEG y
 * descarta los metadatos EXIF (incluida la geolocalización) al pasar por canvas.
 */
export async function compressImage(
  file: File,
  maxSize = 1280,
  quality = 0.72,
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('El archivo no es una imagen.')
  }
  if (file.size > MAX_BYTES) {
    throw new Error('La imagen pasa de 10 MB. Elige una más ligera.')
  }

  const bitmap = await loadBitmap(file)
  const width = 'width' in bitmap ? bitmap.width : 0
  const height = 'height' in bitmap ? bitmap.height : 0
  if (!width || !height) throw new Error('No pudimos leer la imagen.')

  const scale = Math.min(1, maxSize / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)

  const context = canvas.getContext('2d')
  if (!context) throw new Error('Este navegador no permite procesar la imagen.')

  context.imageSmoothingQuality = 'high'
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  if ('close' in bitmap) bitmap.close()

  return canvas.toDataURL('image/jpeg', quality)
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 997)
}
