import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { useSettings } from '../hooks/useSettings'
import { hasAiKey } from '../lib/settings'
import Spinner from './Spinner'

interface Props {
  /** 'account': requiere estar logueado. 'apikey': requiere cuenta + API de IA configurada. */
  level: 'account' | 'apikey'
  children: ReactNode
}

/**
 * Bloqueo total de una vista: sin cuenta (o sin API key en nivel 'apikey'), muestra el contenido
 * de fondo borroso y sin interacción, con una tarjeta centrada indicando qué falta.
 */
export default function Gate({ level, children }: Props) {
  const { user, loading: authLoading } = useAuth()
  const { settings, loading: settingsLoading } = useSettings()

  if (authLoading || (user && settingsLoading)) return <Spinner />

  const missingAccount = !user
  const missingKey = level === 'apikey' && !hasAiKey(settings)

  if (!missingAccount && !missingKey) return <>{children}</>

  return (
    <div className="relative min-h-[70vh]">
      <div className="pointer-events-none blur-sm select-none" aria-hidden="true">
        {children}
      </div>
      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div className="card max-w-sm rounded-3xl border border-base-300 bg-base-100/95 shadow-xl">
          <div className="card-body items-center gap-3 text-center">
            <span className="badge badge-neutral gap-1 px-3 py-3 text-primary">🔒</span>
            {missingAccount ? (
              <>
                <p className="text-sm">Creá una cuenta gratis para acceder a esta función.</p>
                <Link to="/login" className="btn btn-primary btn-sm rounded-full">
                  Crear cuenta / Iniciar sesión
                </Link>
              </>
            ) : (
              <>
                <p className="text-sm">
                  Agregá tu API de IA en Ajustes para acceder a las funciones avanzadas de historial y
                  práctica.
                </p>
                <Link to="/settings" className="btn btn-primary btn-sm rounded-full">
                  Ir a Ajustes
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
