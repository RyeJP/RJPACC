// Where the data files are read and written: one small interface, two kinds.
//
// - In the app, the Rust side (src-tauri/src/files.rs) owns the folder,
//   Documents\RJPACC (the dev copy's Documents\RJPACC (dev copy), D43). The
//   screens ask for a file by name only; the Rust side saves it safely.
// - In a plain browser (npm run dev:web, look.mjs) and the tests, the files
//   are kept in memory and go when the page closes.
import { invoke } from '@tauri-apps/api/core'

export interface Store {
  /** The data folder's full path, shown in Settings and the backup reminder. */
  folder: string
  /** The dev copy (or a browser), which offers "pretend today is…" for trying the reminder. */
  dev: boolean
  /** A file's text, or null if it isn't there yet. */
  read(name: string): Promise<string | null>
  /** Saves a file (safely, in the app: design §6). */
  write(name: string, text: string): Promise<void>
  /** The years with a transactions file, oldest first (step 6). */
  years(): Promise<number[]>
  /** Opens the folder in Explorer. */
  openFolder(): Promise<void>
  /** The ING exports folder (step 18). */
  exports: ExportsFolder
}

/**
 * The ING exports folder (step 18, D121–D126): C:\RJP_Documents\ING exports
 * in the app (src-tauri/src/exports.rs), where an export saved is offered,
 * and moved into its Imported folder once its rows are in. Exports are named
 * by their plain file names only.
 */
export interface ExportsFolder {
  /** Its full path, shown in Settings and the banner. */
  folder: string
  /** The exports waiting there, oldest first. */
  list(): Promise<string[]>
  /** An export's text. */
  read(name: string): Promise<string>
  /** Moves an export into Imported; resolves to its name there. */
  fileAway(name: string): Promise<string>
  /** Opens the folder in Explorer. */
  open(): Promise<void>
}

/** The app's store: the data folder and the exports folder, through the Rust side. */
export async function appStore(): Promise<Store> {
  const [folder, dev, exportsFolder] = await Promise.all([invoke<string>('data_folder'), invoke<boolean>('is_dev_copy'), invoke<string>('exports_folder')])
  return {
    folder,
    dev,
    read: (name) => invoke<string | null>('read_file', { name }),
    write: (name, text) => invoke<void>('write_file', { name, text }),
    years: () => invoke<number[]>('transaction_years'),
    openFolder: () => invoke<void>('open_folder'),
    exports: {
      folder: exportsFolder,
      list: () => invoke<string[]>('list_exports'),
      read: (name) => invoke<string>('read_export', { name }),
      fileAway: (name) => invoke<string>('file_export', { name }),
      open: () => invoke<void>('open_exports_folder'),
    },
  }
}

/** The exports folder in memory: for a plain browser and the tests. `waiting` is the folder, oldest first; `imported` its Imported folder. */
export interface MemoryExports extends ExportsFolder {
  waiting: Map<string, string>
  imported: Map<string, string>
  opened: number
}

export function memoryExports(files: Record<string, string> = {}, folder = '(browser preview: no real exports folder)'): MemoryExports {
  const exp: MemoryExports = {
    folder,
    waiting: new Map(Object.entries(files)),
    imported: new Map(),
    opened: 0,
    async list() {
      return [...exp.waiting.keys()]
    },
    async read(name) {
      const text = exp.waiting.get(name)
      if (text === undefined) throw new Error(`${name} isn't in the ING exports folder`)
      return text
    },
    async fileAway(name) {
      const text = await exp.read(name)
      const stem = name.slice(0, -4)
      let target = name
      for (let n = 2; exp.imported.has(target); n++) target = `${stem} (${n})${name.slice(-4)}`
      exp.waiting.delete(name)
      exp.imported.set(target, text)
      return target
    },
    async open() {
      exp.opened++
    },
  }
  return exp
}

export interface MemoryStore extends Store {
  files: Map<string, string>
  exports: MemoryExports
  /** Makes the next write fail with this message (the tests' stand-in for a full disk). */
  failNextWrite(message: string): void
  /** How many times the folder was opened. */
  opened: number
  /** Every write, in order. */
  writes: { name: string; text: string }[]
}

/** Files kept in memory: for a plain browser and the tests. */
export function memoryStore(files: Record<string, string> = {}, folder = '(browser preview: no real folder)'): MemoryStore {
  let failure: string | null = null
  const store: MemoryStore = {
    folder,
    dev: true,
    files: new Map(Object.entries(files)),
    exports: memoryExports(),
    opened: 0,
    writes: [],
    failNextWrite(message) {
      failure = message
    },
    async read(name) {
      return store.files.get(name) ?? null
    },
    async write(name, text) {
      if (failure !== null) {
        const message = failure
        failure = null
        throw message
      }
      store.files.set(name, text)
      store.writes.push({ name, text })
    },
    async openFolder() {
      store.opened++
    },
    async years() {
      return [...store.files.keys()]
        .map((name) => /^transactions-(\d{4})\.json$/.exec(name))
        .filter((m) => m !== null)
        .map((m) => Number(m[1]))
        .sort((a, b) => a - b)
    },
  }
  return store
}
