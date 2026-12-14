import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { supabaseConfigured } from '../lib/supabase'
import EyeIcon from '../components/EyeIcon'

type Mode = 'signin' | 'signup' | 'reset'

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.2 5.6c4.3-3.9 7.1-9.7 7.1-17.1z" />
      <path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-2.9-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.2-5.6c-2 1.4-4.6 2.3-8.7 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  )
}

export default function Login() {
  const { signIn, signUp, signInWithGoogle, resetPassword } = useAuth()
  const navigate = useNavigate()
  const location = useLocation() as { state?: { from?: { pathname?: string } } }
  const redirectTo = location.state?.from?.pathname ?? '/'

  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [showEmail, setShowEmail] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setInfo(null)
    setBusy(true)
    try {
      if (mode === 'signin') {
        await signIn(email, password)
        navigate(redirectTo, { replace: true })
      } else if (mode === 'reset') {
        await resetPassword(email)
        setInfo(
          'Si el correo existe, te enviamos un enlace para restablecer tu contraseña. Revisa tu bandeja (y spam).',
        )
      } else {
        const { needsConfirmation } = await signUp(email, password)
        if (needsConfirmation) {
          setInfo('Cuenta creada. Revisa tu correo para confirmarla antes de iniciar sesión.')
          setMode('signin')
        } else {
          navigate(redirectTo, { replace: true })
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado')
    } finally {
      setBusy(false)
    }
  }

  async function onGoogle() {
    setError(null)
    setInfo(null)
    setBusy(true)
    try {
      await signInWithGoogle(redirectTo)
      // Si todo va bien el navegador ya está yendo a Google; no hay nada más que hacer aquí.
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión con Google')
      setBusy(false)
    }
  }

  const subtitle = !showEmail
    ? 'Inicia sesión o crea tu cuenta'
    : mode === 'signin'
      ? 'Inicia sesión para continuar'
      : mode === 'signup'
        ? 'Crea tu cuenta'
        : 'Restablecer contraseña'

  const submitLabel = busy
    ? 'Procesando…'
    : mode === 'signin'
      ? 'Entrar'
      : mode === 'signup'
        ? 'Crear cuenta'
        : 'Enviar enlace'

  return (
    <div className="flex min-h-screen items-center justify-center bg-base-200 px-4">
      <div className="card w-full max-w-sm border border-base-300 bg-base-100 shadow-sm">
        <div className="card-body">
          <h1 className="text-center text-xl font-bold text-secondary">English Learn</h1>
          <p className="text-center text-sm opacity-60">{subtitle}</p>

          {!supabaseConfigured && (
            <div className="alert alert-warning mt-2 text-xs">
              <span>
                Falta configurar Supabase en <span className="font-mono">.env</span>.
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onGoogle}
            disabled={busy || !supabaseConfigured}
            className="btn btn-outline mt-4 w-full gap-2"
          >
            <GoogleIcon />
            Continuar con Google
          </button>

          {!showEmail && error && <p className="text-center text-sm text-error">{error}</p>}

          {!showEmail ? (
            <button
              type="button"
              onClick={() => setShowEmail(true)}
              className="link link-hover mt-1 text-center text-sm opacity-70"
            >
              Usar correo y contraseña
            </button>
          ) : (
            <>
          <div className="divider my-1 text-xs opacity-60">o con correo</div>

          <form onSubmit={onSubmit} className="space-y-3">
            <label className="form-control w-full">
              <span className="label-text mb-1">Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input input-bordered w-full"
                autoComplete="email"
              />
            </label>

            {mode !== 'reset' && (
              <label className="form-control w-full">
                <span className="label-text mb-1">Contraseña</span>
                <div className="join w-full">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input input-bordered join-item w-full"
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="btn btn-outline join-item"
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    <EyeIcon open={showPassword} />
                  </button>
                </div>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset')
                      setError(null)
                      setInfo(null)
                    }}
                    className="link link-hover mt-1.5 self-start text-xs opacity-70"
                  >
                    ¿Olvidaste tu contraseña?
                  </button>
                )}
              </label>
            )}

            {error && <p className="text-sm text-error">{error}</p>}
            {info && <p className="text-sm text-success">{info}</p>}

            <button type="submit" disabled={busy} className="btn btn-primary w-full">
              {submitLabel}
            </button>
          </form>

          <button
            onClick={() => {
              setMode(mode === 'signin' ? 'signup' : 'signin')
              setError(null)
              setInfo(null)
            }}
            className="link link-hover mt-2 text-center text-sm opacity-70"
          >
            {mode === 'signin'
              ? '¿No tienes cuenta? Regístrate'
              : mode === 'signup'
                ? '¿Ya tienes cuenta? Inicia sesión'
                : '← Volver a iniciar sesión'}
          </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
