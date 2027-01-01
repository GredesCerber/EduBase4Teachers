import { STATE_VERSION, initialState, type DemoState } from './data'

// Everything a visitor does stays in this browser: the data and the uploaded files are in IndexedDB.
// Where it is not available (private windows of some browsers) the demo works until the page is closed.
const DATABASE = 'edubase4teachers-demo'
const TABLE = 'values'

export type DemoStore = {
  state: DemoState
  uploads: Map<string, Blob>
  /** Writes the data, and the given uploads, for the next visit. */
  save: (changedUploads?: string[]) => Promise<void>
  /** Forgets everything the visitor did. */
  clear: () => Promise<void>
}

const done = <T,>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

function openDatabase(): Promise<IDBDatabase> {
  const request = indexedDB.open(DATABASE, 1)
  request.onupgradeneeded = () => request.result.createObjectStore(TABLE)
  return done(request)
}

export async function openStore(): Promise<DemoStore> {
  const db = await Promise.resolve().then(openDatabase).catch(() => null)
  const table = (mode: IDBTransactionMode) => db?.transaction(TABLE, mode).objectStore(TABLE)
  const uploads = new Map<string, Blob>()
  let state = initialState()
  try {
    const values = table('readonly')
    if (values) {
      const [keys, saved] = await Promise.all([done(values.getAllKeys()), done(values.getAll())])
      const old = saved[keys.indexOf('state')] as DemoState | undefined
      if (old?.version === STATE_VERSION) {
        state = old
        keys.forEach((key, i) => {
          if (saved[i] instanceof Blob) uploads.set(String(key), saved[i])
        })
      } else {
        await done(table('readwrite')!.clear())
      }
    }
  } catch {
    // unreadable data is as good as none
  }

  return {
    state,
    uploads,
    async save(changedUploads = []) {
      try {
        const values = table('readwrite')
        if (!values) return
        const requests: IDBRequest[] = [values.put(state, 'state')]
        for (const key of changedUploads) {
          const blob = uploads.get(key)
          requests.push(blob ? values.put(blob, key) : values.delete(key))
        }
        await Promise.all(requests.map(done))
      } catch {
        // no room or no access: the change lives until the page is closed
      }
    },
    async clear() {
      try {
        const values = table('readwrite')
        if (values) await done(values.clear())
      } catch {
        // nothing is stored then
      }
    },
  }
}
