import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

export default function Login() {
  const { state } = useLocation()
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function signIn(event) {
    event.preventDefault()
    const credentials = Object.fromEntries(new FormData(event.currentTarget))
    setPending(true)
    setError('')

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Protection': '1' },
        body: JSON.stringify(credentials),
      })
      if (!response.ok) {
        const body = await response.json()
        setError(body.message || 'Unable to sign in. Try again.')
        return
      }
      navigate('/dashboard', { replace: true })
    } catch {
      setError('Sign-in is unavailable right now. Try again shortly.')
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="registration">
      <section className="registration-card" aria-labelledby="login-title">
        <p className="product-name">Task &amp; Productivity</p>
        <h1 id="login-title">Sign in</h1>
        <form onSubmit={signIn} aria-busy={pending}>
          <fieldset disabled={pending}>
            <div className="field">
              <label htmlFor="email">Email address</label>
              <input id="email" name="email" type="email" autoComplete="username"
                defaultValue={state?.email ?? ''} maxLength={254} required />
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <input id="password" name="password" type="password" autoComplete="current-password"
                maxLength={256} required />
            </div>
            {error && <p className="feedback failure" role="alert">{error}</p>}
            <button className="submit-button" type="submit">
              {pending ? 'Signing in…' : 'Sign in'}
            </button>
          </fieldset>
        </form>
        <p className="account-switch">New here? <Link to="/register">Create an account</Link></p>
      </section>
    </main>
  )
}
