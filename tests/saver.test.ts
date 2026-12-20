// Step 3: saving by itself (D46). One save after a burst of changes, one write
// at a time with the newest text, a failed save kept and tried again, and what's
// waiting saved on closing. The files are kept in memory (memoryStore); the
// Rust side's own safe write (a crash part-way leaves the old file whole) is
// tested by `cargo test` in src-tauri.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSaver, type SaveState } from '../src/data/saver'
import { memoryStore } from '../src/data/store'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

function setUp() {
  const store = memoryStore({ 'budget.json': 'the old budget' })
  const states: SaveState[] = []
  const saver = createSaver(store, 'budget.json', (s) => states.push(s), 500)
  return { store, states, saver }
}

describe('saving by itself', () => {
  it('saves once, half a second after the last of a burst of changes', async () => {
    const { store, saver, states } = setUp()
    saver.change('a')
    await vi.advanceTimersByTimeAsync(300)
    saver.change('ab')
    await vi.advanceTimersByTimeAsync(300)
    saver.change('abc')
    expect(store.writes).toEqual([])
    await vi.advanceTimersByTimeAsync(499)
    expect(store.writes).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(store.writes).toEqual([{ name: 'budget.json', text: 'abc' }])
    expect(states.at(-1)).toEqual({ state: 'saved' })
  })

  it('one write at a time, and the newest text wins', async () => {
    const { store, saver } = setUp()
    let release!: () => void
    const slow = store.write
    store.write = (name, text) => new Promise<void>((done) => (release = () => void slow(name, text).then(done)))
    saver.change('first')
    await vi.advanceTimersByTimeAsync(500) // the first write starts, and hangs
    saver.change('second')
    saver.change('third')
    const flushed = saver.flush() // waits for the first, then writes the newest
    store.write = slow
    release()
    await flushed
    expect(store.writes.map((w) => w.text)).toEqual(['first', 'third'])
    expect(store.files.get('budget.json')).toBe('third')
  })

  it('a failed save leaves the old file, says why, and is tried again with the next change', async () => {
    const { store, saver, states } = setUp()
    store.failNextWrite('There is not enough space on the disk. (os error 112)')
    saver.change('new')
    await vi.advanceTimersByTimeAsync(500)
    expect(store.files.get('budget.json')).toBe('the old budget')
    expect(states.at(-1)).toEqual({ state: 'failed', problem: 'There is not enough space on the disk. (os error 112)' })

    saver.change('newer')
    await vi.advanceTimersByTimeAsync(500)
    expect(store.files.get('budget.json')).toBe('newer')
    expect(states.at(-1)).toEqual({ state: 'saved' })
  })

  it('a failed save is tried again on closing, even with no further change', async () => {
    const { store, saver } = setUp()
    store.failNextWrite('The device is not ready. (os error 21)')
    saver.change('new')
    await vi.advanceTimersByTimeAsync(500)
    expect(await saver.flush()).toBe(true)
    expect(store.files.get('budget.json')).toBe('new')
  })

  it('closing says whether everything got saved, so the window can stay open to say so', async () => {
    const { store, saver } = setUp()
    saver.change('new')
    store.failNextWrite('The device is not ready. (os error 21)')
    expect(await saver.flush()).toBe(false)
    expect(store.files.get('budget.json')).toBe('the old budget')
    expect(await saver.flush()).toBe(true)
  })

  it("closing saves what's waiting straight away, and only once", async () => {
    const { store, saver } = setUp()
    saver.change('closing')
    await saver.flush()
    expect(store.writes.map((w) => w.text)).toEqual(['closing'])
    await vi.advanceTimersByTimeAsync(1000)
    await saver.flush()
    expect(store.writes).toHaveLength(1)
  })

  it('nothing changed, nothing written', async () => {
    const { store, saver } = setUp()
    await saver.flush()
    await vi.advanceTimersByTimeAsync(1000)
    expect(store.writes).toEqual([])
  })
})
