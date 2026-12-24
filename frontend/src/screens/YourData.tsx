import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { getDataSummary, restore } from '../api'
import type { DataSummary } from '../api'
import { sizeText, whenText } from '../dates'
import { Page } from '../parts'
import { useStore } from '../store'

export function YourData() {
  const { revision, now, say, reload } = useStore()
  const [summary, setSummary] = useState<DataSummary | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let wanted = true
    getDataSummary().then((result) => { if (wanted) setSummary(result) }).catch((problem: Error) => say(problem.message, true))
    return () => { wanted = false }
  }, [revision, say])

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!file) return
    const form = event.currentTarget
    setBusy(true)
    restore(file)
      .then(async (result) => {
        await reload()
        form.reset()
        setFile(null)
        setSure(false)
        say(`Restored ${result.records} records. What you had before is kept as ${result.previous_copy}.`)
      })
      .catch((problem: Error) => say(problem.message, true))
      .finally(() => setBusy(false))
  }

  return (
    <Page title="Your data" lead="Everything you add stays in one file on this computer. If the computer is lost, so is the file, so keep a backup somewhere else.">
      {summary && (
        <dl className="facts">
          <div><dt>Records</dt><dd>{summary.records}</dd></div>
          <div><dt>Size</dt><dd>{sizeText(summary.size_bytes)}</dd></div>
          {summary.location && <div><dt>File</dt><dd><code>{summary.location}</code></dd></div>}
        </dl>
      )}
      <section>
        <h2>Take a copy</h2>
        <p>The backup holds everything, uploaded files too, and can be restored below. The JSON file is for reading or moving to another program. It lists uploaded files but does not contain them.</p>
        <p className="buttons">
          <a className="main" href="/api/data/backup" download>Download a backup</a>
          <a className="plain" href="/api/data/export" download>Download as JSON</a>
        </p>
      </section>
      <section>
        <h2>Restore a backup</h2>
        <form className="restore" onSubmit={submit}>
          <label>Backup file <input type="file" accept=".sqlite3,.db" required onChange={(event) => { setFile(event.target.files?.[0] ?? null); setSure(false) }} /></label>
          {file && (
            <label className="switch"><input type="checkbox" checked={sure} onChange={(event) => setSure(event.target.checked)} /> Replace everything in LifeOS with {file.name}</label>
          )}
          <button className="danger" disabled={!file || !sure || busy}>{busy ? 'Restoring' : 'Restore'}</button>
        </form>
        <p>The file is checked first, and a copy of what you have now is saved before anything is replaced.</p>
      </section>
      {summary && summary.copies.length > 0 && (
        <section>
          <h2>Copies LifeOS made</h2>
          <p>Saved in the <code>backups</code> folder next to the data file, before each restore or upgrade. Delete old ones there when you no longer need them.</p>
          <table>
            <thead><tr><th scope="col">Copy</th><th scope="col">Made</th><th scope="col">Size</th></tr></thead>
            <tbody>{summary.copies.map((copy) => <tr key={copy.name}><td><code>{copy.name}</code></td><td>{whenText(copy.made_at, now)}</td><td>{sizeText(copy.size_bytes)}</td></tr>)}</tbody>
          </table>
        </section>
      )}
    </Page>
  )
}
