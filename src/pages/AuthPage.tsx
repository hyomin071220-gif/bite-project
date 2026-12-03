import { useState, type FormEvent } from 'react'
import { strings } from '../constants/strings'
import { toAuthMessage } from '../lib/authErrors'
import { supabase } from '../lib/supabaseClient'

type Mode = 'login' | 'signup'

const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD = 8

const inputClass =
  'w-full rounded-md border border-line bg-bg px-3 py-2 outline-none focus:border-fg'

export default function AuthPage() {
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const t = strings.auth

  function switchMode(next: Mode) {
    setMode(next)
    setError(null)
    setNotice(null)
  }

  // Client-side checks before calling the server.
  function validate(): string | null {
    if (!EMAIL_PATTERN.test(email.trim())) return t.errors.invalidEmail
    if (password.length < MIN_PASSWORD) return t.errors.shortPassword
    if (mode === 'signup' && !USERNAME_PATTERN.test(username.trim().toLowerCase()))
      return t.errors.invalidUsername
    return null
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (submitting) return
    setError(null)
    setNotice(null)

    const invalid = validate()
    if (invalid) {
      setError(invalid)
      return
    }

    setSubmitting(true)
    try {
      if (mode === 'login') {
        const { error: loginError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
        if (loginError) throw loginError
        // On success, AuthProvider receives the session and the app opens.
      } else {
        const name = username.trim().toLowerCase()
        const { data: available, error: checkError } = await supabase.rpc(
          'is_username_available',
          { p_username: name },
        )
        if (checkError) throw checkError
        if (!available) {
          setError(t.errors.usernameTaken)
          return
        }

        const { data, error: signupError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { username: name } },
        })
        if (signupError) throw signupError
        // No session means email confirmation is turned on in Supabase.
        if (!data.session) {
          setNotice(t.checkEmail)
          setMode('login')
          setPassword('')
        }
      }
    } catch (err) {
      setError(toAuthMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const tabClass = (active: boolean) =>
    `flex-1 border-b-2 pb-2 text-sm ${active ? 'border-fg text-fg' : 'border-transparent text-muted'}`

  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg px-6 text-fg">
      <div className="w-full max-w-sm">
        <h1 className="text-center text-3xl font-bold tracking-tight">{strings.app.name}</h1>
        <p className="mt-1 text-center text-sm text-muted">{strings.app.tagline}</p>

        <div className="mt-8 flex gap-2">
          <button type="button" className={tabClass(mode === 'login')} onClick={() => switchMode('login')}>
            {t.loginTab}
          </button>
          <button type="button" className={tabClass(mode === 'signup')} onClick={() => switchMode('signup')}>
            {t.signupTab}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          {mode === 'signup' && (
            <label className="block">
              <span className="text-sm">{t.username}</span>
              <input
                className={`${inputClass} mt-1`}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                maxLength={20}
              />
              <span className="mt-1 block text-xs text-muted">{t.usernameHint}</span>
            </label>
          )}

          <label className="block">
            <span className="text-sm">{t.email}</span>
            <input
              className={`${inputClass} mt-1`}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </label>

          <label className="block">
            <span className="text-sm">{t.password}</span>
            <input
              className={`${inputClass} mt-1`}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
            {mode === 'signup' && (
              <span className="mt-1 block text-xs text-muted">{t.passwordHint}</span>
            )}
          </label>

          {error && <p className="text-sm text-fg" role="alert">{error}</p>}
          {notice && <p className="text-sm text-muted">{notice}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-fg py-2.5 font-medium text-bg disabled:opacity-50"
          >
            {mode === 'login'
              ? submitting ? t.loggingIn : t.loginButton
              : submitting ? t.signingUp : t.signupButton}
          </button>
        </form>
      </div>
    </div>
  )
}
