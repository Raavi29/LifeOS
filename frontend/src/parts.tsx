import type { ReactNode } from 'react'
import type { Kind } from './api'
import { STATUS, isWebLink } from './kinds'
import { useStore } from './store'

export function Page({ title, children, action, lead }: { title: string; children: ReactNode; action?: ReactNode; lead?: string }) {
  return (
    <>
      <header className="page-head">
        <h1 tabIndex={-1}>{title}</h1>
        {action}
        {lead && <p>{lead}</p>}
      </header>
      {children}
    </>
  )
}

export function NewButton({ kind, children, starting, plain }: {
  kind: Kind; children: ReactNode; starting?: Record<string, unknown>; plain?: boolean
}) {
  const { open } = useStore()
  return <button className={plain ? 'plain' : 'main'} onClick={() => open({ kind, starting })}>{children}</button>
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>

/** One record in a list. The title opens it for editing. */
export function Row({ kind, id, title, when, late, done, before, side, children }: {
  kind: Kind; id: number; title: string; when?: ReactNode; late?: boolean; done?: boolean
  before?: ReactNode; side?: ReactNode; children?: ReactNode
}) {
  const { open } = useStore()
  return (
    <li className={done ? 'row done' : 'row'}>
      {before}
      <div className="row-body">
        <button className="row-title" onClick={() => open({ kind, id })}>{title}</button>
        {children && <div className="row-more">{children}</div>}
      </div>
      {when && <span className={late ? 'when late' : 'when'}>{when}</span>}
      {side}
    </li>
  )
}

export function StatusSelect({ kind, id, value, name }: { kind: Kind; id: number; value: string; name: string }) {
  const { attempt, change } = useStore()
  return (
    <select className="status" aria-label={`Status of ${name}`} value={value} onChange={(event) => void attempt(() => change(kind, id, { status: event.target.value }))}>
      {STATUS[kind]!.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select>
  )
}

export function WebLink({ href, children }: { href: string | null; children: ReactNode }) {
  return isWebLink(href) ? <a href={href} target="_blank" rel="noreferrer">{children}</a> : null
}

export function Tabs<T extends string>({ options, value, onChange, label }: {
  options: [T, string][]; value: T; onChange: (value: T) => void; label: string
}) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button key={key} aria-pressed={key === value} onClick={() => onChange(key)}>{text}</button>
      ))}
    </div>
  )
}

export function CopyButton({ text, children, done }: { text: string; children: ReactNode; done: string }) {
  const { attempt, say } = useStore()
  return (
    <button className="plain" onClick={() => void attempt(async () => { await navigator.clipboard.writeText(text); say(done) })}>{children}</button>
  )
}
