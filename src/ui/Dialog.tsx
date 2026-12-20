// A dialog over a dimmed page (design §11), as the import preview has: a
// title and a Close button, the content, then a foot with the buttons.
// Escape closes it, wherever the focus is (a button that goes away, such as
// Remove line, leaves it on the page); it takes the keyboard's focus when it
// opens and gives it back to whatever had it when it closes.
import { useEffect, useId, useRef, type ReactNode } from 'react'

/** `wide` for a preview with a table (the import boards' width); otherwise a form's narrower width. */
export function Dialog({ title, onClose, children, foot, wide = false }: { title: string; onClose: () => void; children: ReactNode; foot: ReactNode; wide?: boolean }) {
  const box = useRef<HTMLElement>(null)
  const titleId = useId()
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    box.current?.focus()
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        close.current()
      } else if (e.key === 'Tab') {
        keepFocusInside(e, box.current)
      }
    }
    document.addEventListener('keydown', keys)
    return () => {
      document.removeEventListener('keydown', keys)
      before?.focus?.()
    }
  }, [])

  return (
    <div className="scrim">
      <section
        ref={box}
        className={`dialog${wide ? '' : ' narrow'}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className="dialog-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="btn outline icon" aria-label="Close" onClick={onClose}>
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M4 4l10 10M14 4 4 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        {children}
        <div className="dialog-foot">{foot}</div>
      </section>
    </div>
  )
}

/**
 * Tab and Shift+Tab go round the dialog's own boxes and buttons, never to the
 * page behind it (which could open another line while this one is open).
 */
function keepFocusInside(e: KeyboardEvent, box: HTMLElement | null): void {
  if (!box) return
  const inside = [...box.querySelectorAll<HTMLElement>('button, input, select, textarea, [href], [tabindex]:not([tabindex="-1"])')].filter(
    (el) => !el.hasAttribute('disabled') && !el.hidden,
  )
  if (inside.length === 0) return
  const first = inside[0]
  const last = inside[inside.length - 1]
  const at = document.activeElement
  if (!box.contains(at) || (e.shiftKey && (at === first || at === box)) || (!e.shiftKey && at === last)) {
    e.preventDefault()
    ;(e.shiftKey ? last : first).focus()
  }
}
