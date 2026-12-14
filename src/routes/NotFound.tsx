import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-base-200 px-4 text-center">
      <h1 className="text-3xl font-bold text-secondary">404</h1>
      <p className="opacity-70">La página que buscas no existe.</p>
      <Link to="/" className="btn btn-primary btn-sm">
        Ir al traductor
      </Link>
    </div>
  )
}
