import { STATE_VERSION, initialState, type DemoState } from './data'

// Everything a visitor does stays in this browser: the data and the uploaded files are in IndexedDB.
// Where it cannot be used (some private windows, no free space) the demo works until the page is closed.
const DATABASE = 'edubase4teachers-demo'
const TABLE = 'values'

/** Fired on `window` when a change could not be stored. */
export const DEMO_UNSAVED_EVENT = 'demo:unsaved'

export type DemoStore = {
  state: DemoState
  uploads: Map<string, Blob>
  /**
   * Runs a request on the latest data, one at a time over all open tabs of the demo.
   * The request calls `save` itself before it ends.
   */
  run: <T>(request: () => Promise<T>) => Promise<T>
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

const finished = (transaction: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error)
  })

function openDatabase(): Promise<IDBDatabase> {
  const request = indexedDB.open(DATABASE, 1)
  request.onupgradeneeded = () => request.result.createObjectStore(TABLE)
  return done(request)
}

export async function openStore(): Promise<DemoStore> {
  const db = await Promise.resolve().then(openDatabase).catch(() => null)
  // What the database held when this tab last read or wrote it; empty when it held nothing
  let seen = ''
  // Uploads that are not in the database yet. They go there together with the data that names them, or neither does.
  const waiting = new Set<string>()
  let queue: Promise<unknown> = Promise.resolve()

  const store: DemoStore = {
    state: initialState(),
    uploads: new Map(),

    run(request) {
      const task = async () => {
        await refresh()
        return request()
      }
      if (navigator.locks) return navigator.locks.request(DATABASE, task) as ReturnType<typeof request>
      const result = queue.then(task)
      queue = result.catch(() => {})
      return result
    },

    async save(changedUploads = []) {
      for (const key of changedUploads) waiting.add(key)
      const stored: { stamp: string; state: DemoState } = { stamp: `${Date.now()}-${Math.random()}`, state: store.state }
      try {
        if (!db) throw new Error('No database')
        const transaction = db.transaction(TABLE, 'readwrite')
        const values = transaction.objectStore(TABLE)
        try {
          values.put(stored, 'state')
          for (const key of waiting) {
            const blob = store.uploads.get(key)
            if (blob) values.put(blob, key)
            else values.delete(key)
          }
        } catch (e) {
          // What was already put would be stored without the rest
          transaction.abort()
          throw e
        }
        await finished(transaction)
        seen = stored.stamp
        waiting.clear()
      } catch {
        window.dispatchEvent(new Event(DEMO_UNSAVED_EVENT))
      }
    },

    async clear() {
      if (!db) return
      const transaction = db.transaction(TABLE, 'readwrite')
      transaction.objectStore(TABLE).clear()
      await finished(transaction).catch(() => {})
    },
  }

  // Takes over what another tab, or an earlier visit, has written
  async function refresh() {
    try {
      if (!db) return
      const values = db.transaction(TABLE, 'readonly').objectStore(TABLE)
      const stored = (await done(values.get('state'))) as { stamp: string; state: DemoState } | undefined
      const stamp = stored?.state?.version === STATE_VERSION ? stored.stamp : ''
      if (stamp === seen) return
      const uploads = new Map<string, Blob>()
      if (stamp) {
        const all = db.transaction(TABLE, 'readonly').objectStore(TABLE)
        const [keys, blobs] = await Promise.all([done(all.getAllKeys()), done(all.getAll())])
        keys.forEach((key, i) => blobs[i] instanceof Blob && uploads.set(String(key), blobs[i]))
      }
      // No data means that another tab started over
      store.state = stamp ? stored!.state : initialState()
      store.uploads = uploads
      seen = stamp
      waiting.clear()
    } catch {
      // unreadable data is as good as none
    }
  }

  return store
}
