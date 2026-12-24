import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { Kind, Values } from './api'
import { fileUrl } from './api'
import { endOfDay, fromDayInput, fromLocalInput, sizeText, toDayInput, toLocalInput } from './dates'
import { INFO } from './kinds'
import type { Choice, Field } from './kinds'
import { useStore } from './store'
import type { Editing } from './store'

const nameOf = (record: object) => {
  const values = record as { title?: string; name?: string; exam_name?: string; subject?: string }
  return values.title ?? values.name ?? [values.exam_name, values.subject].filter(Boolean).join(', ')
}

function toInput(field: Field, value: unknown): string {
  if (value === null || value === undefined) return field.start ?? ''
  if (field.type === 'when') return toLocalInput(String(value))
  if (field.type === 'day') return toDayInput(String(value))
  return String(value)
}
function fromInput(field: Field, text: string): unknown {
  const value = text.trim()
  if (field.type === 'when') return fromLocalInput(value)
  if (field.type === 'day') return fromDayInput(value)
  if (field.name === 'priority' || field.type === 'number') return Number(value)
  if (field.type === 'record' && field.from !== 'semesters') return value ? Number(value) : null
  if (field.name === 'tags') return value
  return value || null
}

export function EditDialog() {
  const { editing } = useStore()
  return editing ? <Form key={`${editing.kind}-${editing.id ?? 'new'}`} editing={editing} /> : null
}

function Form({ editing }: { editing: Editing }) {
  const store = useStore()
  const { kind, id } = editing
  const info = INFO[kind]
  const record = id === undefined ? undefined : store.data[kind].find((row) => row.id === id)
  const fields = info.fields.filter((field) => id === undefined || !field.onlyNew)
  const box = useRef<HTMLDialogElement>(null)
  const [values, setValues] = useState<Record<string, string>>(() => {
    const source = (record ?? editing.starting ?? {}) as Values
    return Object.fromEntries(fields.map((field) => [field.name, toInput(field, source[field.name])]))
  })
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState(false)

  useEffect(() => {
    const dialog = box.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  const set = (field: Field, value: string) => {
    setValues((current) => {
      const next = { ...current, [field.name]: value }
      // Moving the start of a block keeps its end after it.
      if (field.name === 'start_at' && value && (!current.end_at || current.end_at <= value)) {
        next.end_at = toLocalInput(new Date(new Date(value).getTime() + 3_600_000).toISOString())
      }
      return next
    })
  }

  const act = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true)
    setProblem('')
    try {
      await action()
      store.close()
      store.say(done)
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'That did not work.')
      setBusy(false)
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (values.recurrence_rule && !values.due_at) {
      setProblem('A repeating task needs a due date.')
      return
    }
    const body: Values = Object.fromEntries(fields.map((field) => [field.name, fromInput(field, values[field.name] ?? '')]))
    if (id === undefined) {
      if (kind === 'notes') body.filename = `${values.title}.md`
      for (const field of fields) {
        if (body[field.name] === null) delete body[field.name]
      }
      // Courses and topics always start as "active" / "planned" on the server.
      const wanted = body.status
      if (['tasks', 'courses', 'topics', 'drafts'].includes(kind)) delete body.status
      void act(async () => {
        const made = await store.add(kind, body)
        if (wanted && 'status' in made && made.status !== wanted) await store.change(kind, made.id, { status: wanted })
      }, `${info.saved}.`)
    } else {
      void act(() => store.change(kind, id, body), `${info.saved}.`)
    }
  }

  if (id !== undefined && !record) return null
  const task = kind === 'tasks' && record ? store.data.tasks.find((row) => row.id === id) : undefined
  const file = kind === 'files' ? store.data.files.find((row) => row.id === id) : undefined
  const prompt = kind === 'prompts' ? store.data.prompts.find((row) => row.id === id) : undefined

  return (
    <dialog ref={box} className="editor" aria-labelledby="editor-title" onCancel={(event) => { event.preventDefault(); store.close() }}>
      <form onSubmit={submit}>
        <header>
          <h2 id="editor-title">{record ? file?.filename ?? (prompt ? 'Prepared prompt' : nameOf(record) || `Edit ${info.one}`) : `New ${info.one}`}</h2>
          <button type="button" className="plain" onClick={store.close}>Close</button>
        </header>
        {file && (
          <p>
            <a href={fileUrl(file.id)} download={file.filename}>Download</a>, {sizeText(file.size_bytes)}. {file.subject}, {file.topic}.
          </p>
        )}
        {prompt && <pre className="prompt">{prompt.prompt_package}</pre>}
        <div className="fields">
          {fields.map((field, index) => (
            <FieldInput key={field.name} field={field} value={values[field.name] ?? ''} set={set} first={index === 0 && !record} ownId={kind === 'deadlines' ? undefined : id} />
          ))}
        </div>
        {problem && <p className="problem" role="alert">{problem}</p>}
        {removing ? (
          <footer className="sure">
            <p>Delete this {info.one} for good? {info.removeNote}</p>
            <button type="button" className="danger" disabled={busy} onClick={() => void act(() => store.drop(kind, id!), 'Deleted.')}>Delete</button>
            <button type="button" className="plain" onClick={() => setRemoving(false)}>Keep it</button>
          </footer>
        ) : (
          <footer>
            {fields.length > 0 && <button className="main" disabled={busy}>{busy ? 'Saving' : 'Save'}</button>}
            {task && (
              <button type="button" className="plain" disabled={busy} onClick={() => void act(() => store.change('tasks', task.id, { archived: !task.archived }), task.archived ? 'Back in your tasks.' : 'Archived. Find it under Archived.')}>
                {task.archived ? 'Take out of the archive' : 'Archive'}
              </button>
            )}
            {record && <button type="button" className="plain red" onClick={() => setRemoving(true)}>Delete</button>}
          </footer>
        )}
      </form>
    </dialog>
  )
}

function FieldInput({ field, value, set, first, ownId }: {
  field: Field; value: string; set: (field: Field, value: string) => void; first: boolean; ownId?: number
}) {
  const { data } = useStore()
  const inputId = `field-${field.name}`
  const common = {
    id: inputId, value, required: field.required, autoFocus: first,
    'aria-describedby': field.hint ? `${inputId}-hint` : undefined,
    onChange: (event: { target: { value: string } }) => set(field, event.target.value),
  }
  let choices: Choice[] = field.choices ?? []
  if (field.type === 'record' && field.from) {
    const rows = data[field.from].filter((row) => !('archived' in row && row.archived && String(row.id) !== value) && row.id !== ownId)
    choices = [['', 'None'], ...rows.map((row): Choice => [field.from === 'semesters' ? nameOf(row) : String(row.id), nameOf(row)])]
  }
  // A saved value that is not in the list (typed in an older version) stays selectable.
  if (choices.length > 0 && !choices.some(([key]) => key === value)) choices = [...choices, [value, value || 'None']]

  return (
    <div className={field.half ? 'field half' : 'field'}>
      <label htmlFor={inputId}>{field.label}</label>
      {field.type === 'long' ? (
        <textarea {...common} rows={field.name === 'content' || field.name === 'body' || field.name === 'instructions' ? 9 : 4} maxLength={field.max} />
      ) : choices.length > 0 ? (
        <select {...common}>{choices.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
      ) : (
        <input
          {...common}
          type={field.type === 'when' ? 'datetime-local' : field.type === 'day' ? 'date' : field.type === 'number' ? 'number' : field.type === 'link' ? 'url' : 'text'}
          min={field.type === 'number' ? 1 : undefined}
          max={field.type === 'number' ? field.max : undefined}
          maxLength={field.type === undefined || field.type === 'text' ? field.max : undefined}
        />
      )}
      {field.type === 'when' && !field.required && !value && (
        <button type="button" className="hint-button" onClick={() => set(field, toLocalInput(endOfDay(new Date()).toISOString()))}>End of today</button>
      )}
      {field.hint && <small id={`${inputId}-hint`}>{field.hint}</small>}
    </div>
  )
}

export type { Kind }
