import { Link } from 'react-router-dom'

/** Aviso mostrado cuando una función IA está bloqueada por falta de API key. */
export default function ApiKeyGate({ feature }: { feature: string }) {
  return (
    <div className="alert alert-warning text-sm">
      <span>
        🔒 {feature} requiere conectar tu API key.{' '}
        <Link to="/settings" className="link font-semibold">
          Ir a Ajustes
        </Link>
        .
      </span>
    </div>
  )
}
