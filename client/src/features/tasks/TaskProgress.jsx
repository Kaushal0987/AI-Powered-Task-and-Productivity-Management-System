import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'

const number = new Intl.NumberFormat()

export default function TaskProgress({ revision }) {
  const navigate = useNavigate()
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState(null)
  const loading = result?.revision !== revision || result?.attempt !== attempt
  const stats = result?.stats

  useEffect(() => {
    const controller = new AbortController()

    async function loadProgress() {
      try {
        const response = await fetch('/api/tasks/stats', { signal: controller.signal })
        if (controller.signal.aborted) return
        if (response.status === 401) {
          navigate('/login', { replace: true })
          return
        }
        if (!response.ok) throw new Error('Progress request failed')
        const data = await response.json()
        if (!controller.signal.aborted) setResult({ revision, attempt, stats: data })
      } catch {
        if (!controller.signal.aborted) setResult({ revision, attempt, error: true })
      }
    }

    loadProgress()
    return () => controller.abort()
  }, [navigate, revision, attempt])

  return (
    <section className="task-panel task-progress" aria-labelledby="task-progress-title">
      <div className="task-progress-header">
        <h2 id="task-progress-title">Progress</h2>
        <p className="hint">All tasks</p>
      </div>
      {loading && <p className="hint" role="status">{stats ? 'Updating progress…' : 'Loading progress…'}</p>}
      {!loading && result.error && (
        <div className="task-list-error">
          <p className="feedback failure" role="alert">Unable to load progress.</p>
          <button type="button" className="secondary-button" onClick={() => setAttempt(value => value + 1)}>
            Retry
          </button>
        </div>
      )}
      {stats && (
        <>
          <dl className="task-stat-grid">
            {[
              ['Total', stats.total],
              ['To do', stats.byStatus.todo],
              ['In progress', stats.byStatus.in_progress],
              ['Completed', stats.byStatus.done],
              ['Overdue', stats.overdue],
            ].map(([label, count]) => (
              <div key={label} className={label === 'Overdue' && count > 0 ? 'task-stat task-stat-overdue' : 'task-stat'}>
                <dt>{label}</dt>
                <dd>{number.format(count)}</dd>
              </div>
            ))}
          </dl>
          <div className="task-completion">
            <label htmlFor="task-completion-bar">Completion</label>
            <strong>{stats.completionPercentage}%</strong>
            <progress id="task-completion-bar" value={stats.completionPercentage} max={100} />
          </div>
        </>
      )}
    </section>
  )
}
