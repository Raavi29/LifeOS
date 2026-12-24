import { useState } from 'react'
import type { FormEvent } from 'react'
import { labelOf } from '../kinds'
import { whenText } from '../dates'
import { CopyButton, Empty, NewButton, Page, Row, StatusSelect } from '../parts'
import { useStore } from '../store'

const LINKEDIN_LIMIT = 3000

export function Writing() {
  const { data, now, open } = useStore()
  const drafts = [...data.drafts].sort((a, b) => Number(a.status === 'archived') - Number(b.status === 'archived') || b.updated_at.localeCompare(a.updated_at))
  return (
    <Page title="Writing" lead="Posts are drafted and kept here. LifeOS never posts for you: copy a draft when it is ready." action={<NewButton kind="drafts">New draft</NewButton>}>
      {drafts.length === 0 && <Empty>Write a post while an event is still fresh, then come back and tighten it.</Empty>}
      {drafts.map((draft) => {
        const over = draft.body.length - LINKEDIN_LIMIT
        return (
          <article className={draft.status === 'archived' ? 'block draft done' : 'block draft'} key={draft.id}>
            <header>
              <h2><button className="row-title" onClick={() => open({ kind: 'drafts', id: draft.id })}>{draft.title}</button></h2>
              <StatusSelect kind="drafts" id={draft.id} value={draft.status} name={draft.title} />
            </header>
            {draft.status !== 'archived' && <p className="post">{draft.body}</p>}
            <p className="row-more">
              {draft.event_context && <span>About: {draft.event_context}</span>}
              {draft.media_references && <span>Pictures: {draft.media_references}</span>}
              <span className={over > 0 ? 'late' : ''}>{over > 0 ? `${over} characters over LinkedIn's limit of 3,000` : `${draft.body.length} characters`}</span>
            </p>
            <p className="buttons"><CopyButton text={draft.body} done={`Copied. It is marked “${labelOf('drafts', draft.status)}”.`}>Copy the post</CopyButton></p>
          </article>
        )
      })}
      <section>
        <h2>Your own writing</h2>
        <p>Keep a few things you wrote yourself, to compare a draft with how you really sound.</p>
        <ul className="rows">{data.samples.map((sample) => (
          <Row key={sample.id} kind="samples" id={sample.id} title={sample.title} when={whenText(sample.created_at, now)}><span className="preview">{sample.content.slice(0, 200)}</span></Row>
        ))}</ul>
        <p className="buttons"><NewButton kind="samples" plain>Add a writing sample</NewButton></p>
      </section>
    </Page>
  )
}

export function Prompts() {
  const { data, now, add, attempt, change, say, open } = useStore()
  const usable = data.skills.filter((skill) => skill.active)
  const [skill, setSkill] = useState('')
  const [question, setQuestion] = useState('')
  const chosen = usable.some((item) => String(item.id) === skill) ? skill : String(usable[0]?.id ?? '')

  const prepare = (event: FormEvent) => {
    event.preventDefault()
    void attempt(async () => {
      const made = await add('prompts', { skill_id: Number(chosen), input_text: question.trim() })
      setQuestion('')
      say('Prompt ready to copy.')
      open({ kind: 'prompts', id: made.id })
    })
  }

  return (
    <Page title="Prompts" lead="LifeOS does not call any AI. It joins your saved instructions with your question, so you can paste the result into the assistant you use." action={<NewButton kind="skills">New instructions</NewButton>}>
      {data.skills.length === 0 ? <Empty>Save instructions you reuse, such as “explain it like a teacher” or “check my report for gaps”.</Empty> : (
        <section>
          <h2>Your instructions</h2>
          <ul className="rows">{data.skills.map((item) => (
            <Row key={item.id} kind="skills" id={item.id} title={item.name} side={
              <label className="switch"><input type="checkbox" checked={item.active} onChange={() => void attempt(async () => { await change('skills', item.id, { active: !item.active }); say(item.active ? 'Turned off.' : 'Turned on. You can use it below.') })} /> In use</label>
            }><span>{item.description}</span></Row>
          ))}</ul>
        </section>
      )}
      {usable.length > 0 && (
        <form className="prepare" onSubmit={prepare}>
          <h2>Prepare a prompt</h2>
          <label>Instructions <select value={chosen} onChange={(event) => setSkill(event.target.value)}>{usable.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label>What you want to ask <textarea required rows={4} maxLength={50_000} value={question} onChange={(event) => setQuestion(event.target.value)} /></label>
          <button className="main" disabled={!question.trim()}>Prepare</button>
        </form>
      )}
      {data.prompts.length > 0 && (
        <section>
          <h2>Prepared prompts</h2>
          <ul className="rows">{data.prompts.map((item) => (
            <Row key={item.id} kind="prompts" id={item.id} title={item.input_text.length > 90 ? `${item.input_text.slice(0, 90)}…` : item.input_text} when={whenText(item.created_at, now)}
              side={<CopyButton text={item.prompt_package} done="Prompt copied.">Copy</CopyButton>}>
              <span>{data.skills.find((row) => row.id === item.skill_id)?.name}</span>
            </Row>
          ))}</ul>
        </section>
      )}
    </Page>
  )
}
