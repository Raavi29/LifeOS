import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { KINDS, Unreachable, create, list, nextOccurrence, remove, update } from './api'
import type { AllRecords, Kind, Records, Task, Values } from './api'
import { whenText } from './dates'

export interface Editing { kind: Kind; id?: number; starting?: Values }

interface Store {
  data: AllRecords
  state: 'loading' | 'ready' | 'unreachable'
  /** Grows by one after every change, for screens that ask the server for their own view. */
  revision: number
  now: Date
  message: { text: string; bad: boolean } | null
  editing: Editing | null
  reload: () => Promise<void>
  say: (text: string, bad?: boolean) => void
  quiet: () => void
  open: (editing: Editing) => void
  close: () => void
  add: <K extends Kind>(kind: K, body: Values) => Promise<Records[K]>
  change: <K extends Kind>(kind: K, id: number, body: Values) => Promise<Records[K]>
  drop: (kind: Kind, id: number) => Promise<void>
  /** Run an action from a button: any problem is shown instead of thrown. */
  attempt: (action: () => Promise<unknown>) => Promise<void>
  finishTask: (task: Task) => Promise<void>
}

const Context = createContext<Store | null>(null)
const empty = Object.fromEntries(KINDS.map((kind) => [kind, []])) as unknown as AllRecords

const textOf = (problem: unknown) => (problem instanceof Error ? problem.message : 'Something went wrong.')

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AllRecords>(empty)
  const [state, setState] = useState<Store['state']>('loading')
  const [revision, setRevision] = useState(0)
  const [now, setNow] = useState(() => new Date())
  const [message, setMessage] = useState<Store['message']>(null)
  const [editing, setEditing] = useState<Editing | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const say = useCallback((text: string, bad = false) => {
    window.clearTimeout(timer.current)
    setMessage({ text, bad })
    if (!bad) timer.current = window.setTimeout(() => setMessage(null), 5000)
  }, [])

  const reload = useCallback(async () => {
    try {
      const lists = await Promise.all(KINDS.map((kind) => list(kind)))
      setData(Object.fromEntries(KINDS.map((kind, index) => [kind, lists[index]])) as unknown as AllRecords)
      setState('ready')
      setRevision((value) => value + 1)
    } catch (problem) {
      if (problem instanceof Unreachable) setState('unreachable')
      else {
        setState('ready')
        say(textOf(problem), true)
      }
    }
  }, [say])

  useEffect(() => {
    const first = window.setTimeout(() => void reload(), 0)
    const clock = window.setInterval(() => setNow(new Date()), 30_000)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(clock)
    }
  }, [reload])

  const put = useCallback(<K extends Kind>(kind: K, record: Records[K]) => {
    setData((current) => {
      const rows = current[kind] as Records[K][]
      const known = rows.some((row) => row.id === record.id)
      return { ...current, [kind]: known ? rows.map((row) => (row.id === record.id ? record : row)) : [record, ...rows] }
    })
    setRevision((value) => value + 1)
  }, [])

  const add = useCallback(async <K extends Kind>(kind: K, body: Values) => {
    const record = await create(kind, body)
    put(kind, record)
    // Uploading a file also makes a note that points to it.
    if (kind === 'files') await reload()
    return record
  }, [put, reload])

  const change = useCallback(async <K extends Kind>(kind: K, id: number, body: Values) => {
    const record = await update(kind, id, body)
    put(kind, record)
    // Renaming a semester renames it on courses, notes and files too.
    if (kind === 'semesters') await reload()
    return record
  }, [put, reload])

  const drop = useCallback(async (kind: Kind, id: number) => {
    await remove(kind, id)
    // Other records may have lost their link to this one.
    await reload()
  }, [reload])

  const attempt = useCallback(async (action: () => Promise<unknown>) => {
    try {
      await action()
    } catch (problem) {
      if (problem instanceof Unreachable) setState('unreachable')
      say(textOf(problem), true)
    }
  }, [say])

  const finishTask = useCallback((task: Task) => attempt(async () => {
    const done = task.status !== 'done'
    await change('tasks', task.id, { status: done ? 'done' : 'todo' })
    if (done && task.recurrence_rule && task.due_at) {
      const next = await nextOccurrence(task.id)
      put('tasks', next)
      say(`Done. The next one is due ${whenText(next.due_at!, new Date())}.`)
    } else {
      say(done ? `Done: ${task.title}` : `Reopened: ${task.title}`)
    }
  }), [attempt, change, put, say])

  const value = useMemo<Store>(() => ({
    data, state, revision, now, message, editing, reload, say, add, change, drop, attempt, finishTask,
    quiet: () => setMessage(null), open: setEditing, close: () => setEditing(null),
  }), [data, state, revision, now, message, editing, reload, say, add, change, drop, attempt, finishTask])

  return <Context.Provider value={value}>{children}</Context.Provider>
}

// eslint-disable-next-line react/only-export-components
export function useStore(): Store {
  const store = useContext(Context)
  if (!store) throw new Error('useStore needs a StoreProvider above it')
  return store
}
