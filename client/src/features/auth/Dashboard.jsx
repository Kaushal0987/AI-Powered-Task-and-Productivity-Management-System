import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import TaskWorkspace from '../tasks/TaskWorkspace.jsx'

export default function Dashboard() {
  const navigate = useNavigate()
  const [session, setSession] = useState({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [signingOut, setSigningOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadSession() {
      try {
        const response = await fetch('/api/auth/me', { signal: controller.signal })
        if (response.status === 401) {
          setSession({ status: 'signedOut' })
          return
        }
        if (!response.ok) throw new Error('Session check failed')

        const { user } = await response.json()
        setSession({ status: 'ready', user })
      } catch {
        if (!controller.signal.aborted) setSession({ status: 'error' })
      }
    }

    loadSession()
    return () => controller.abort()
  }, [attempt])

  async function signOut() {
    setSigningOut(true)
    setLogoutError('')
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'X-CSRF-Protection': '1' },
      })
      if (!response.ok) throw new Error('Logout failed')
      navigate('/login', { replace: true })
    } catch {
      setLogoutError('Unable to sign out. Try again.')
    } finally {
      setSigningOut(false)
    }
  }

  if (session.status === 'signedOut') return <Navigate to="/login" replace />

  if (session.status === 'ready') {
    return (
      <main className="dashboard">
        <header className="dashboard-header">
          <div>
            <p className="product-name">Task &amp; Productivity</p>
            <h1>Dashboard</h1>
            <p className="hint">{session.user.email} · {session.user.timeZone}</p>
          </div>
          <div className="dashboard-account">
            <button className="secondary-button" type="button" disabled={signingOut} onClick={signOut}>
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
            {logoutError && <p className="feedback failure" role="alert">{logoutError}</p>}
          </div>
        </header>
        <TaskWorkspace />
      </main>
    )
  }

  return (
    <main className="registration">
      <section className="registration-card" aria-labelledby="dashboard-title">
        <p className="product-name">Task &amp; Productivity</p>
        <h1 id="dashboard-title">Dashboard</h1>
        {session.status === 'loading' && <p role="status">Checking your session…</p>}
        {session.status === 'error' && (
          <div className="account-actions">
            <p className="feedback failure" role="alert">Unable to check your session.</p>
            <button className="submit-button" type="button" onClick={() => {
              setSession({ status: 'loading' })
              setAttempt(value => value + 1)
            }}>Retry</button>
          </div>
        )}
      </section>
    </main>
  )
}
