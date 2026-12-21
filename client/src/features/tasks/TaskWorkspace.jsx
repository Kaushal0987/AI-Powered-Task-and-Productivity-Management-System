import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import TaskProgress from './TaskProgress.jsx'
import TaskSuggestions from './TaskSuggestions.jsx'
import './tasks.css'

const statusLabels = { todo: 'To do', in_progress: 'In progress', done: 'Done' }
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' })
const defaultQuery = { page: 1, q: '', status: '', priority: '', category: '', sort: 'updatedAt', order: 'desc' }

function TaskForm({ editing, pending, setPending, deleting, onSaved, onCancel }) {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [draftVersion, setDraftVersion] = useState(0)
  const titleInput = useRef(null)

  useEffect(() => {
    if (editing) titleInput.current?.focus()
  }, [editing])

  async function saveTask(event) {
    event.preventDefault()
    const form = event.currentTarget
    const task = Object.fromEntries(new FormData(form))
    task.dueDate = task.dueDate || null
    const changes = editing
      ? Object.fromEntries(Object.entries(task).filter(([key, value]) => editing[key] !== value))
      : task
    if (!Object.keys(changes).length) {
      setError('Change a field before saving.')
      return
    }
    setPending(true)
    setError('')

    try {
      const response = await fetch(editing ? `/api/tasks/${editing.id}` : '/api/tasks', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Protection': '1' },
        body: JSON.stringify(changes),
      })
      if (response.status === 401) {
        navigate('/login', { replace: true })
        return
      }

      const result = await response.json()
      if (!response.ok) {
        setError(Object.values(result.fields ?? {}).join(' ') || result.message)
        return
      }

      form.reset()
      setDraftVersion(value => value + 1)
      onSaved(editing ? 'Task updated.' : 'Task created.')
    } catch {
      setError('Unable to save the task. Try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="task-panel" aria-labelledby="task-form-title">
      <h2 id="task-form-title">{editing ? 'Edit task' : 'New task'}</h2>
      <form onSubmit={saveTask} aria-busy={pending}>
        <fieldset disabled={pending || deleting}>
          <label className="field">
            <span>Title</span>
            <input ref={titleInput} name="title" defaultValue={editing?.title} maxLength={120} required />
          </label>
          <label className="field">
            <span>Description</span>
            <textarea name="description" defaultValue={editing?.description} rows={3} maxLength={4000} />
          </label>
          <TaskSuggestions key={draftVersion} />
          <div className="task-form-row">
            <label className="field">
              <span>Priority</span>
              <select name="priority" defaultValue={editing?.priority ?? 'medium'}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </label>
            <label className="field">
              <span>Status</span>
              <select name="status" defaultValue={editing?.status ?? 'todo'}>
                {Object.entries(statusLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="field">
            <span>Category</span>
            <input name="category" defaultValue={editing?.category} maxLength={60} />
          </label>
          <label className="field">
            <span>Due date</span>
            <input name="dueDate" type="date" defaultValue={editing?.dueDate ?? ''} max="9999-12-31" />
          </label>
          {error && <p className="feedback failure" role="alert">{error}</p>}
          <div className="task-form-actions">
            <button className="submit-button" type="submit">
              {pending ? 'Saving…' : editing ? 'Save changes' : 'Create task'}
            </button>
            {editing && <button className="secondary-button" type="button" onClick={onCancel}>Cancel</button>}
          </div>
        </fieldset>
      </form>
    </section>
  )
}

function TaskList({ tasks, onEdit, onDelete, busy, deletingId }) {
  return (
    <ul className="task-list">
      {tasks.map(task => (
        <li key={task.id}>
          <div className="task-title-row">
            <h3>{task.title}</h3>
            <span className="task-status">{statusLabels[task.status]}</span>
          </div>
          {task.description && <p className="task-description">{task.description}</p>}
          <p className="task-meta">
            <span className="task-priority">{task.priority} priority</span>
            {task.category && <span>{task.category}</span>}
            {task.dueDate && <time dateTime={task.dueDate}>Due {dateFormat.format(new Date(task.dueDate))}</time>}
          </p>
          <div className="task-item-actions">
            <button className="secondary-button" type="button" disabled={busy}
              aria-label={`Edit ${task.title}`} onClick={() => onEdit(task)}>Edit</button>
            <button className="secondary-button delete-button" type="button" disabled={busy}
              aria-label={`Delete ${task.title}`} onClick={() => onDelete(task)}>
              {deletingId === task.id ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </li>
      ))}
    </ul>
  )
}

function TaskFilters({ query, categories, categoriesError, busy, onChange, onReset, onRetryCategories }) {
  const [search, setSearch] = useState(query.q)
  const active = query.q || query.status || query.priority || query.category
    || query.sort !== defaultQuery.sort || query.order !== defaultQuery.order
  const missingCategory = query.category && !categories.includes(query.category)

  return (
    <form className="task-filters" role="search" aria-label="Find tasks" onSubmit={event => {
      event.preventDefault()
      onChange({ q: search.trim() })
    }}>
      <fieldset disabled={busy}>
        <div className="task-search">
          <label className="field">
            <span>Search tasks</span>
            <input type="search" value={search} maxLength={120}
              placeholder="Title or description" onChange={event => setSearch(event.target.value)} />
          </label>
          <button className="secondary-button" type="submit">Search</button>
        </div>
        <div className="task-filter-grid">
          <label className="field">
            <span>Status</span>
            <select value={query.status} onChange={event => onChange({ status: event.target.value })}>
              <option value="">All statuses</option>
              {Object.entries(statusLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Priority</span>
            <select value={query.priority} onChange={event => onChange({ priority: event.target.value })}>
              <option value="">All priorities</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </label>
          <label className="field">
            <span>Category</span>
            <select value={query.category} onChange={event => onChange({ category: event.target.value })}>
              <option value="">All categories</option>
              {missingCategory && <option value={query.category}>{query.category}</option>}
              {categories.map(category => <option key={category} value={category}>{category}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Sort by</span>
            <select value={`${query.sort}:${query.order}`} onChange={event => {
              const [sort, order] = event.target.value.split(':')
              onChange({ sort, order })
            }}>
              <option value="updatedAt:desc">Recently updated</option>
              <option value="updatedAt:asc">Least recently updated</option>
              <option value="dueDate:asc">Due date (earliest)</option>
              <option value="dueDate:desc">Due date (latest)</option>
              <option value="priority:desc">Highest priority</option>
              <option value="priority:asc">Lowest priority</option>
            </select>
          </label>
        </div>
        {categoriesError && (
          <div className="task-list-error">
            <p className="feedback failure" role="alert">Unable to load categories.</p>
            <button className="secondary-button" type="button" onClick={onRetryCategories}>Retry categories</button>
          </div>
        )}
        {(active || search) && (
          <button className="secondary-button task-reset" type="button" onClick={() => {
            setSearch('')
            onReset()
          }}>Reset filters</button>
        )}
      </fieldset>
    </form>
  )
}

export default function TaskWorkspace() {
  const navigate = useNavigate()
  const [query, setQuery] = useState(defaultQuery)
  const [result, setResult] = useState(null)
  const [categories, setCategories] = useState([])
  const [categoriesError, setCategoriesError] = useState(false)
  const [categoryRevision, setCategoryRevision] = useState(0)
  const [taskRevision, setTaskRevision] = useState(0)
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [notice, setNotice] = useState(null)
  const loading = result?.query !== query
  const busy = saving || Boolean(deletingId)
  const filtered = Boolean(query.q || query.status || query.priority || query.category)

  useEffect(() => {
    const controller = new AbortController()

    async function loadTasks() {
      try {
        const params = new URLSearchParams(Object.entries(query).filter(([, value]) => value !== ''))
        const response = await fetch(`/api/tasks?${params}`, { signal: controller.signal })
        if (controller.signal.aborted) return
        if (response.status === 401) {
          navigate('/login', { replace: true })
          return
        }
        if (!response.ok) throw new Error('Task request failed')

        const data = await response.json()
        if (!controller.signal.aborted) setResult({ query, data })
      } catch {
        if (!controller.signal.aborted) setResult({ query, error: true })
      }
    }

    loadTasks()
    return () => controller.abort()
  }, [navigate, query])

  useEffect(() => {
    const controller = new AbortController()

    async function loadCategories() {
      try {
        const response = await fetch('/api/tasks/categories', { signal: controller.signal })
        if (controller.signal.aborted) return
        if (response.status === 401) {
          navigate('/login', { replace: true })
          return
        }
        if (!response.ok) throw new Error('Category request failed')
        const data = await response.json()
        if (!controller.signal.aborted) {
          setCategories(data.categories)
          setCategoriesError(false)
        }
      } catch {
        if (!controller.signal.aborted) setCategoriesError(true)
      }
    }

    loadCategories()
    return () => controller.abort()
  }, [navigate, categoryRevision, taskRevision])

  async function deleteTask(task) {
    if (!window.confirm(`Delete “${task.title}”?`)) return

    setDeletingId(task.id)
    setNotice(null)
    try {
      const response = await fetch(`/api/tasks/${task.id}`, {
        method: 'DELETE',
        headers: { 'X-CSRF-Protection': '1' },
      })
      if (response.status === 401) {
        navigate('/login', { replace: true })
        return
      }
      if (!response.ok && response.status !== 404) throw new Error('Task deletion failed')

      if (editing?.id === task.id) setEditing(null)
      const lastTaskOnPage = result.data.tasks.length === 1
      setQuery(current => ({ ...current, page: lastTaskOnPage ? Math.max(1, current.page - 1) : current.page }))
      setTaskRevision(value => value + 1)
      setNotice(response.ok ? { success: 'Task deleted.' } : { error: 'This task is no longer available.' })
    } catch {
      setNotice({ error: 'Unable to delete the task. Try again.' })
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="task-workspace">
      <TaskProgress revision={taskRevision} />
      <TaskForm key={editing?.id ?? 'new'} editing={editing} pending={saving} setPending={setSaving}
        deleting={Boolean(deletingId)} onCancel={() => setEditing(null)} onSaved={message => {
          setEditing(null)
          setQuery(current => ({ ...current, page: 1 }))
          setTaskRevision(value => value + 1)
          setNotice({ success: message })
        }} />
      <section className="task-panel" aria-labelledby="task-list-title">
        <h2 id="task-list-title">Your tasks</h2>
        <TaskFilters query={query} categories={categories} categoriesError={categoriesError} busy={busy}
          onChange={values => setQuery(current => ({ ...current, ...values, page: 1 }))}
          onReset={() => setQuery(defaultQuery)}
          onRetryCategories={() => setCategoryRevision(value => value + 1)} />
        {notice?.success && <p className="feedback success" role="status">{notice.success}</p>}
        {notice?.error && <p className="feedback failure" role="alert">{notice.error}</p>}
        {loading && <p className="hint" role="status">Loading tasks…</p>}
        {!loading && result.error && (
          <div className="task-list-error">
            <p className="feedback failure" role="alert">Unable to load tasks.</p>
            <button className="secondary-button" type="button" onClick={() => setQuery(current => ({ ...current }))}>
              Retry
            </button>
          </div>
        )}
        {!loading && result.data && (
          <>
            {result.data.tasks.length ? (
              <TaskList tasks={result.data.tasks} busy={busy} deletingId={deletingId}
                onEdit={setEditing} onDelete={deleteTask} />
            ) : (
              <p className="task-empty">
                {query.page > 1 ? 'No tasks on this page.' : filtered
                  ? 'No tasks match your search or filters.' : 'No tasks yet. Create one to get started.'}
              </p>
            )}
            {(query.page > 1 || result.data.pagination.hasNext) && (
              <nav className="task-pagination" aria-label="Task pages">
                <button className="secondary-button" type="button" disabled={busy || query.page === 1}
                  onClick={() => setQuery(current => ({ ...current, page: current.page - 1 }))}>Previous</button>
                <span className="hint">Page {query.page}</span>
                <button className="secondary-button" type="button" disabled={busy || !result.data.pagination.hasNext}
                  onClick={() => setQuery(current => ({ ...current, page: current.page + 1 }))}>Next</button>
              </nav>
            )}
          </>
        )}
      </section>
    </div>
  )
}
