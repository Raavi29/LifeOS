import { useEffect, useRef, useState } from 'react'
import type { ComponentType } from 'react'
import { search } from './api'
import type { SearchHit } from './api'
import { EditDialog } from './EditDialog'
import { KIND_OF } from './kinds'
import { Calendar } from './screens/Calendar'
import { Activities, Career, Exams, ResearchScreen } from './screens/Plans'
import { Projects } from './screens/Projects'
import { Studies } from './screens/Studies'
import { Tasks } from './screens/Tasks'
import { Today } from './screens/Today'
import { Prompts, Writing } from './screens/Writing'
import { YourData } from './screens/YourData'
import { StoreProvider, useStore } from './store'

const SCREENS: Record<string, [name: string, screen: ComponentType]> = {
  today: ['Today', Today],
  calendar: ['Calendar', Calendar],
  tasks: ['Tasks', Tasks],
  projects: ['Projects', Projects],
  studies: ['Studies', Studies],
  exams: ['Exams', Exams],
  career: ['Career', Career],
  research: ['Research', ResearchScreen],
  activities: ['Activities', Activities],
  writing: ['Writing', Writing],
  prompts: ['Prompts', Prompts],
  data: ['Your data', YourData],
}

const currentScreen = () => {
  const name = window.location.hash.replace(/^#\/?/, '')
  return name in SCREENS ? name : 'today'
}

export default function App() {
  return <StoreProvider><Shell /></StoreProvider>
}

function Shell() {
  const { state, message, quiet, reload, editing } = useStore()
  const [screen, setScreen] = useState(currentScreen)
  const [menu, setMenu] = useState(false)
  const main = useRef<HTMLElement>(null)

  useEffect(() => {
    const move = () => {
      setScreen(currentScreen())
      setMenu(false)
      window.scrollTo(0, 0)
      // Screen readers hear the new heading after a move.
      window.setTimeout(() => main.current?.querySelector('h1')?.focus({ preventScroll: true }), 0)
    }
    window.addEventListener('hashchange', move)
    return () => window.removeEventListener('hashchange', move)
  }, [])
  const [name, Screen] = SCREENS[screen]
  useEffect(() => { document.title = `${name} | LifeOS` }, [name])

  return (
    <div className="app">
      <a className="skip" href="#main" onClick={(event) => { event.preventDefault(); main.current?.focus() }}>Skip to the page</a>
      <div className="side">
        <a className="brand" href="#/today">LifeOS</a>
        <button className="plain menu-button" aria-expanded={menu} aria-controls="menu" onClick={() => setMenu(!menu)}>{menu ? 'Close menu' : 'Menu'}</button>
        <nav id="menu" className={menu ? 'open' : ''} aria-label="Main">
          {Object.entries(SCREENS).map(([key, [label]]) => (
            <a key={key} href={`#/${key}`} aria-current={key === screen ? 'page' : undefined} onClick={() => setMenu(false)}>{label}</a>
          ))}
        </nav>
      </div>
      <div className="page">
        <Search />
        <main id="main" ref={main} tabIndex={-1}>
          {state === 'unreachable' ? (
            <div className="unreachable" role="alert">
              <h1>LifeOS can't reach its server</h1>
              <p>Your records are safe on disk. Start the server again with <code>scripts/start.sh</code>, or <code>.\scripts\start.ps1</code> on Windows, then try again.</p>
              <button className="main" onClick={() => void reload()}>Try again</button>
            </div>
          ) : state === 'loading' ? <p className="empty" role="status">Opening LifeOS</p> : <Screen />}
        </main>
      </div>
      <div className="messages" aria-live="polite">
        {message && !editing && (
          <p className={message.bad ? 'message bad' : 'message'} role={message.bad ? 'alert' : undefined}>{message.text} <button onClick={quiet}>Close</button></p>
        )}
      </div>
      <EditDialog />
    </div>
  )
}

function Search() {
  const { open, say } = useStore()
  const [text, setText] = useState('')
  const [hits, setHits] = useState<SearchHit[] | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const wanted = text.trim()

  useEffect(() => {
    if (wanted.length < 2) return
    let current = true
    const timer = window.setTimeout(() => {
      search(wanted).then((result) => { if (current) setHits(result) }).catch((problem: Error) => say(problem.message, true))
    }, 200)
    return () => { current = false; window.clearTimeout(timer) }
  }, [wanted, say])
  useEffect(() => {
    const away = (event: MouseEvent) => { if (!box.current?.contains(event.target as Node)) setHits(null) }
    document.addEventListener('mousedown', away)
    return () => document.removeEventListener('mousedown', away)
  }, [])

  const clear = () => { setText(''); setHits(null) }
  return (
    <div className="search" role="search" ref={box} onKeyDown={(event) => { if (event.key === 'Escape') clear() }}>
      <label htmlFor="search">Search everything</label>
      <input id="search" type="search" autoComplete="off" maxLength={100} value={text} onChange={(event) => { setText(event.target.value); if (event.target.value.trim().length < 2) setHits(null) }} />
      {hits && (
        <div className="hits">
          <p role="status">{hits.length === 0 ? `Nothing matches “${wanted}”.` : `${hits.length} found`}</p>
          <ul>
            {hits.map((hit) => (
              <li key={`${hit.kind}-${hit.id}`}>
                <button onClick={() => { clear(); open({ kind: KIND_OF[hit.kind].kind, id: hit.id }) }}>
                  <strong>{hit.title}</strong> <span>{KIND_OF[hit.kind].label}{hit.detail ? `, ${hit.detail}` : ''}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
