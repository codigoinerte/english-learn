import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { supabaseConfigured } from '../lib/supabase'

type Mode = 'signin' | 'signup' | 'reset'

export default function Login() {
  const { signIn, signUp, resetPassword } = useAuth()
  const navigate = useNavigate()
  const location = useLocation() as { state?: { from?: { pathname?: string } } }
  const redirectTo = location.state?.from?.pathname ?? '/'

  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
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

  const subtitle =
    mode === 'signin'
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
          <h1 className="text-center text-xl font-bold text-primary">English Learn</h1>
          <p className="text-center text-sm opacity-60">{subtitle}</p>

          {!supabaseConfigured && (
            <div className="alert alert-warning mt-2 text-xs">
              <span>
                Falta configurar Supabase en <span className="font-mono">.env</span>.
              </span>
            </div>
          )}

          <form onSubmit={onSubmit} className="mt-4 space-y-3">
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
                    {showPassword ? '🙈' : '👁️'}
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
        </div>
      </div>
    </div>
  )
}
