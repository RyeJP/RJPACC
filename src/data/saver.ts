// Saving by itself (D46): a moment after the last change, without a Save
// button. Typing a name or a figure makes a burst of changes; waiting half a
// second after the last one saves once, not on every key ("debouncing";
// explainers). One write at a time, always the newest text; once more when the
// window closes (flush).
//
// A save that fails (a full disk, the folder gone) keeps the change on screen,
// reports it, and is tried again with the next change or on closing. If it
// still fails on closing, the window stays open once to say so (App.tsx).
import type { Store } from './store'

export type SaveState = { state: 'saved' } | { state: 'waiting' } | { state: 'failed'; problem: string }

export interface Saver {
  /** The file's new text; saved after a pause. */
  change(text: string): void
  /** Saves anything waiting now; resolves once it's written (true) or has failed (false). */
  flush(): Promise<boolean>
}

export function createSaver(store: Store, name: string, onState: (s: SaveState) => void, delay = 500): Saver {
  let waiting: string | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  // Each write starts only after the one before has finished.
  let chain: Promise<void> = Promise.resolve()

  const writeNewest = async () => {
    if (waiting === null) return
    const text = waiting
    waiting = null
    try {
      await store.write(name, text)
      onState(waiting === null ? { state: 'saved' } : { state: 'waiting' })
    } catch (e) {
      // Keep it for the next try, unless a newer change has come in meanwhile.
      if (waiting === null) waiting = text
      onState({ state: 'failed', problem: String(e instanceof Error ? e.message : e) })
    }
  }

  const flush = async () => {
    clearTimeout(timer)
    timer = undefined
    chain = chain.then(writeNewest)
    await chain
    return waiting === null
  }

  return {
    change(text) {
      waiting = text
      onState({ state: 'waiting' })
      clearTimeout(timer)
      timer = setTimeout(() => void flush(), delay)
    },
    flush,
  }
}
