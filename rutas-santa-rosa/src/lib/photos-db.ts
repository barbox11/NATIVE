/**
 * Fotos en IndexedDB.
 *
 * El estado social vive en localStorage, que es pequeño y no aguanta fotos en
 * base64: antes, cuando la cuota se llenaba, las fotos caían en silencio. Aquí
 * cada foto se guarda por su id en IndexedDB y el estado solo conserva el
 * texto; al cargar se vuelven a unir. Si el navegador no tiene IndexedDB, el
 * sistema sigue funcionando como antes (foto dentro del estado).
 */

const DB_NAME = 'native-photos'
const DB_VERSION = 1
const STORE = 'photos'

let dbPromise: Promise<IDBDatabase | null> | null = null

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase | null>((resolve) => {
      try {
        const request = indexedDB.open(DB_NAME, DB_VERSION)
        request.onupgradeneeded = () => {
          const db = request.result
          if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
        }
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => resolve(null)
        request.onblocked = () => resolve(null)
      } catch {
        resolve(null)
      }
    })
  }
  return dbPromise
}

function run(mode: IDBTransactionMode, work: (store: IDBObjectStore) => void): Promise<boolean> {
  return openDb().then(
    (db) =>
      new Promise<boolean>((resolve) => {
        if (!db) {
          resolve(false)
          return
        }
        try {
          const tx = db.transaction(STORE, mode)
          work(tx.objectStore(STORE))
          tx.oncomplete = () => resolve(true)
          tx.onerror = () => resolve(false)
          tx.onabort = () => resolve(false)
        } catch {
          resolve(false)
        }
      }),
  )
}

export function putPhoto(id: string, dataUrl: string): Promise<boolean> {
  return run('readwrite', (store) => {
    store.put(dataUrl, id)
  })
}

/** Guarda un lote y devuelve los ids que sí quedaron escritos. */
export async function putPhotos(entries: Array<{ id: string; src: string }>): Promise<string[]> {
  const written: string[] = []
  for (const entry of entries) {
    if (await putPhoto(entry.id, entry.src)) written.push(entry.id)
  }
  return written
}

export async function getPhoto(id: string): Promise<string | null> {
  const db = await openDb()
  if (!db) return null
  return new Promise<string | null>((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readonly')
      const request = tx.objectStore(STORE).get(id)
      request.onsuccess = () =>
        resolve(typeof request.result === 'string' ? request.result : null)
      request.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function getAllPhotos(): Promise<Map<string, string>> {
  const db = await openDb()
  const result = new Map<string, string>()
  if (!db) return result

  return new Promise<Map<string, string>>((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readonly')
      const store = tx.objectStore(STORE)
      const keysRequest = store.getAllKeys()
      const valuesRequest = store.getAll()
      let keys: IDBValidKey[] = []
      let values: unknown[] = []
      let pending = 2

      const finish = () => {
        pending -= 1
        if (pending !== 0) return
        keys.forEach((key, index) => {
          const value = values[index]
          if (typeof value === 'string') result.set(String(key), value)
        })
        resolve(result)
      }

      keysRequest.onsuccess = () => {
        keys = keysRequest.result
        finish()
      }
      valuesRequest.onsuccess = () => {
        values = valuesRequest.result
        finish()
      }
      tx.onerror = () => resolve(result)
      tx.onabort = () => resolve(result)
    } catch {
      resolve(result)
    }
  })
}

export function deletePhoto(id: string): Promise<boolean> {
  return run('readwrite', (store) => {
    store.delete(id)
  })
}

export async function deletePhotos(ids: string[]): Promise<void> {
  for (const id of ids) await deletePhoto(id)
}

/** Vacía el almacén (reinicio de la demo). */
export function clearPhotos(): Promise<boolean> {
  return run('readwrite', (store) => {
    store.clear()
  })
}
