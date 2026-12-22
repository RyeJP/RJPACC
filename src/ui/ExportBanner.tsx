// A new ING export in the exports folder (step 18; design §4; D123): the card
// at the top of every page, in the blue of the page's offers rather than the
// backup reminder's warm one, since it's news, not a warning. Import opens
// the usual preview on Tracking with the oldest file; "Not now" hides it
// until RJPACC next opens, or a different file arrives.

export function ExportBanner({
  names,
  folder,
  onImport,
  onOpenFolder,
  onNotNow,
}: {
  /** The exports waiting, oldest first; the first is the one Import opens. */
  names: string[]
  folder: string
  onImport: () => void
  onOpenFolder: () => void
  onNotNow: () => void
}) {
  const [first] = names
  const more = names.length - 1
  return (
    <section className="rule-card" role="status" aria-labelledby="export-banner">
      <div className="rule-card-text">
        <h2 id="export-banner">{names.length === 1 ? 'New ING export' : `${names.length} new ING exports`}</h2>
        <p className="sub">
          <b className="file-name">{first}</b>
          {more > 0 ? ` and ${more} more` : ''} in <span className="path">{folder}</span>. Import shows what's in it first; nothing is added until you press
          Add, and then it moves to the Imported folder.
        </p>
      </div>
      <div className="buttons">
        <button type="button" className="btn main" onClick={onImport}>
          Import
        </button>
        <button type="button" className="btn outline" onClick={onOpenFolder}>
          Open folder
        </button>
        <button type="button" className="btn plain" onClick={onNotNow}>
          Not now
        </button>
      </div>
    </section>
  )
}
