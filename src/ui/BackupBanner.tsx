// The backup reminder (design §7; D25, D44): the warm banner at the top of
// every page once the set number of days have passed without a backup, as the
// canvas's "This month" board draws it. "I've backed it up" records today and
// restarts the count; "Not now" (Riley's addition, D44) hides it until RJPACC
// next opens.

export function BackupBanner({
  days,
  everBackedUp,
  folder,
  onOpenFolder,
  onBackedUp,
  onNotNow,
}: {
  days: number
  everBackedUp: boolean
  folder: string
  onOpenFolder: () => void
  onBackedUp: () => void
  onNotNow: () => void
}) {
  const since = everBackedUp ? `It's ${days} days since your last backup.` : `It's ${days} days since RJPACC started, and there's no backup yet.`
  return (
    <section className="banner" role="status" aria-label="Backup reminder">
      <div className="banner-text">
        <p>
          {since} Copy the <b className="path">{folder}</b> folder to your USB drive.
        </p>
      </div>
      <div className="banner-buttons">
        <button type="button" className="btn outline" onClick={onOpenFolder}>
          Open folder
        </button>
        <button type="button" className="btn main" onClick={onBackedUp}>
          I've backed it up
        </button>
        <button type="button" className="btn plain" onClick={onNotNow}>
          Not now
        </button>
      </div>
    </section>
  )
}
