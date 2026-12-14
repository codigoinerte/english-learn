import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import EyeIcon from '../components/EyeIcon'

/**
 * Página a la que llega el enlace de recuperación. Supabase establece una
 * sesión temporal al abrir el enlace; aquí el usuario fija su nueva contraseña.
 */
export default function ResetPassword() {
  const { session, loading, updatePassword } = useAuth()
  const navigate = useNavigate()

  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const [ready, setReady] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 800)
    return () => clearTimeout(t)
  }, [])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await updatePassword(password)
      setDone(true)
      setTimeout(() => navigate('/', { replace: true }), 1500)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar la contraseña')
    } finally {
      setBusy(false)
    }
  }

  const hasSession = Boolean(session)

  return (
    <div className="flex min-h-screen items-center justify-center bg-base-200 px-4">
      <div className="card w-full max-w-sm border border-base-300 bg-base-100 shadow-sm">
        <div className="card-body">
          <h1 className="text-center text-xl font-bold text-secondary">Nueva contraseña</h1>

          {!loading && ready && !hasSession ? (
            <div className="alert alert-warning mt-2 text-sm">
              <span>
                Enlace inválido o expirado. Solicita de nuevo el restablecimiento desde la pantalla
                de inicio de sesión.
              </span>
            </div>
          ) : done ? (
            <p className="mt-2 text-sm text-success">Contraseña actualizada ✅ Redirigiendo…</p>
          ) : (
            <form onSubmit={onSubmit} className="mt-4 space-y-3">
              <label className="form-control w-full">
                <span className="label-text mb-1">Contraseña nueva</span>
                <div className="join w-full">
                  <input
                    type={show ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input input-bordered join-item w-full"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShow((v) => !v)}
                    className="btn btn-outline join-item"
                    aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    <EyeIcon open={show} />
                  </button>
                </div>
              </label>

              {error && <p className="text-sm text-error">{error}</p>}

              <button type="submit" disabled={busy} className="btn btn-primary w-full">
                {busy ? 'Guardando…' : 'Cambiar contraseña'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
