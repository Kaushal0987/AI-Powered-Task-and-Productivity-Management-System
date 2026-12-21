import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'

export default function TaskSuggestions() {
  const navigate = useNavigate()
  const activeRequest = useRef(null)
  const [pending, setPending] = useState(false)
  const [suggestion, setSuggestion] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => () => activeRequest.current?.abort(), [])

  async function generate(event, mode) {
    if (activeRequest.current) return
    const draft = new FormData(event.currentTarget.form)
    const title = draft.get('title').trim()
    if (!title) {
      setError('Enter a task title first.')
      return
    }

    const controller = new AbortController()
    activeRequest.current = controller
    setPending(true)
    setError('')
    setSuggestion(null)

    try {
      const response = await fetch('/api/ai/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Protection': '1' },
        body: JSON.stringify({ mode, title, description: draft.get('description') }),
        signal: controller.signal,
      })
      if (response.status === 401) {
        navigate('/login', { replace: true })
        return
      }
      const data = await response.json()
      if (controller.signal.aborted) return
      if (!response.ok) {
        setError(data.message || 'Unable to generate a suggestion. Try again.')
        return
      }
      setSuggestion(data.suggestion)
    } catch {
      if (!controller.signal.aborted) setError('Unable to generate a suggestion. Try again.')
    } finally {
      activeRequest.current = null
      if (!controller.signal.aborted) setPending(false)
    }
  }

  function apply(event) {
    const description = event.currentTarget.form.elements.namedItem('description')
    const text = suggestion.mode === 'description'
      ? suggestion.description
      : [description.value.trimEnd(), suggestion.steps.map(step => `- [ ] ${step}`).join('\n')].filter(Boolean).join('\n\n')

    if (text.length > description.maxLength) {
      setError('The checklist would make the description too long. Shorten the description first.')
      return
    }

    description.value = text
    setSuggestion(null)
    setError('')
    description.focus()
  }

  return (
    <div className="task-suggestions" role="group" aria-labelledby="task-suggestions-title">
      <h3 id="task-suggestions-title">AI assistance</h3>
      <p className="hint">When LiteRouter is enabled, these actions send your task title and description to it.</p>
      <div className="suggestion-actions">
        <button className="secondary-button" type="button" disabled={pending}
          onClick={event => generate(event, 'description')}>Draft description</button>
        <button className="secondary-button" type="button" disabled={pending}
          onClick={event => generate(event, 'steps')}>Break into steps</button>
      </div>
      {pending && <p className="hint" role="status">Generating suggestion…</p>}
      {error && <p className="feedback failure" role="alert">{error}</p>}
      {suggestion && (
        <div className="suggestion-preview">
          <h4>{suggestion.source === 'mock' ? 'Mock suggestion' : 'Suggested draft'}</h4>
          {suggestion.mode === 'description'
            ? <p>{suggestion.description}</p>
            : <ol>{suggestion.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>}
          <div className="suggestion-actions">
            <button className="secondary-button" type="button" onClick={apply}>
              {suggestion.mode === 'description' ? 'Use as description' : 'Add checklist'}
            </button>
            <button className="secondary-button" type="button" onClick={() => {
              setSuggestion(null)
              setError('')
            }}>Dismiss</button>
          </div>
        </div>
      )}
    </div>
  )
}
