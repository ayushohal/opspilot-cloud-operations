import { useState } from 'react'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'
import { Brand } from '../layouts/Shell'
import { ErrorState, Loading } from '../components/ui'
import { useSession } from '../context/Session'
import { errorMessage } from '../services/api'

export default function AuthPage({ mode }) {
  const { user, authenticate, sessionError, retry } = useSession()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [show, setShow] = useState(false)
  const registration = mode === 'register'
  if (user === undefined) return <Loading />
  if (user) return <Navigate to="/" replace />
  async function submit(event) {
    event.preventDefault()
    setError('')
    const values = Object.fromEntries(new FormData(event.currentTarget))
    if (new TextEncoder().encode(values.password).length > 72) {
      setError('Use a password of at most 72 UTF-8 bytes.')
      return
    }
    setPending(true)
    try { await authenticate(mode, values) }
    catch (requestError) { setError(errorMessage(requestError)); setPending(false) }
  }
  return <main className="auth-page">
    <section className="auth-side"><Brand /><div><h2>Cloud operations in one workspace</h2><p>Track incidents, service health, and deployment history.</p></div></section>
    <section className="auth-main"><div className="auth-card">
      <h1>{registration ? 'Create your account' : 'Sign in to OpsPilot'}</h1>
      <p>{registration ? 'New accounts start with viewer access.' : 'Enter your email and password to open your workspace.'}</p>
      {sessionError && <ErrorState message={sessionError} retry={retry} />}
      {error && <ErrorState message={error} />}
      <form className="field-layout" onSubmit={submit}>
        {registration && <label>Name<input name="name" required maxLength={120} autoComplete="name" /></label>}
        <label>Email<input name="email" type="email" maxLength={254} required autoComplete="email" placeholder="you@example.com" /></label>
        <label>Password<span className="password-field">
          <input name="password" type={show ? 'text' : 'password'} minLength={registration ? 10 : undefined}
            required autoComplete={registration ? 'new-password' : 'current-password'} />
          <button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button></span></label>
        <button className="button button-primary auth-submit" disabled={pending}>
          {pending ? 'Please wait…' : registration ? 'Create account' : 'Sign in'} <ArrowRight size={17} />
        </button>
      </form>
      <p className="auth-switch">{registration ? 'Already have an account?' : 'New to OpsPilot?'}{' '}
        <Link to={registration ? '/login' : '/register'}>{registration ? 'Sign in' : 'Create an account'}</Link></p>
    </div></section>
  </main>
}
