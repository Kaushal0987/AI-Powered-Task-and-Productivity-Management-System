import { useState } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router'
import Dashboard from './features/auth/Dashboard.jsx'
import Login from './features/auth/Login.jsx'
import './App.css'

const timeZones = Intl.supportedValuesOf('timeZone')

function Registration() {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(null)
  const [account, setAccount] = useState(null)
  const [showPassword, setShowPassword] = useState(false)

  async function register(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = Object.fromEntries(new FormData(form))
    setPending(true)
    setError(null)

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fields),
      })
      const result = await response.json()

      if (!response.ok) {
        setError(result)
        return
      }

      form.reset()
      setAccount(result.user)
    } catch {
      setError({ message: 'Registration is unavailable right now. Try again shortly.' })
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="registration">
      <section className="registration-card" aria-labelledby="registration-title">
        <p className="product-name">Task &amp; Productivity</p>
        <h1 id="registration-title">{account ? 'Account created' : 'Create an account'}</h1>
        {account ? (
          <div className="account-actions">
            <p className="feedback success" role="status">
              Your account for <strong>{account.email}</strong> is ready.
            </p>
            <Link to="/login" state={{ email: account.email }}>Sign in</Link>
          </div>
        ) : (
          <form onSubmit={register} aria-busy={pending}>
            <fieldset disabled={pending}>
              <div className="field">
                <label htmlFor="email">Email address</label>
                <input
                  id="email" name="email" type="email" autoComplete="email" maxLength={254} required
                  aria-invalid={Boolean(error?.fields?.email)}
                  aria-describedby={error?.fields?.email ? 'email-error' : undefined}
                />
                {error?.fields?.email && <p id="email-error" className="field-error">{error.fields.email}</p>}
              </div>

              <div className="field">
                <label htmlFor="password">Password</label>
                <div className="password-input">
                  <input
                    id="password" name="password" type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password" minLength={15} maxLength={256} required
                    aria-invalid={Boolean(error?.fields?.password)}
                    aria-describedby={error?.fields?.password ? 'password-hint password-error' : 'password-hint'}
                  />
                  <button type="button" className="visibility" aria-controls="password"
                    onClick={() => setShowPassword(visible => !visible)}>
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                <p id="password-hint" className="hint">Use 15 to 128 characters.</p>
                {error?.fields?.password && <p id="password-error" className="field-error">{error.fields.password}</p>}
              </div>

              <div className="field">
                <label htmlFor="time-zone">Time zone</label>
                <input
                  id="time-zone" name="timeZone" list="time-zones" maxLength={100} required
                  defaultValue={Intl.DateTimeFormat().resolvedOptions().timeZone}
                  aria-invalid={Boolean(error?.fields?.timeZone)}
                  aria-describedby={error?.fields?.timeZone ? 'time-zone-hint time-zone-error' : 'time-zone-hint'}
                />
                <datalist id="time-zones">
                  <option value="UTC" />
                  {timeZones.map(zone => <option key={zone} value={zone} />)}
                </datalist>
                <p id="time-zone-hint" className="hint">Used to determine when your tasks are due.</p>
                {error?.fields?.timeZone && <p id="time-zone-error" className="field-error">{error.fields.timeZone}</p>}
              </div>

              {error && <p className="feedback failure" role="alert">{error.message}</p>}
              <button className="submit-button" type="submit">
                {pending ? 'Creating account…' : 'Create account'}
              </button>
            </fieldset>
            <p className="account-switch">Already registered? <Link to="/login">Sign in</Link></p>
          </form>
        )}
      </section>
    </main>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Registration />} />
        <Route path="/register" element={<Registration />} />
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
