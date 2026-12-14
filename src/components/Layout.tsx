import { useEffect, useRef } from 'react'
import { NavLink, Outlet, Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { useTheme } from '../theme/ThemeProvider'
import { hasLocalSearches, syncLocalHistory } from '../lib/localHistory'

const links = [
  { to: '/', label: 'Traducir', end: true },
  { to: '/history', label: 'Historial' },
  { to: '/words', label: 'Palabras' },
  { to: '/activities', label: 'Actividades' },
  { to: '/settings', label: 'Ajustes' },
]

function navClass({ isActive }: { isActive: boolean }) {
  return `rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
    isActive
      ? 'bg-neutral text-neutral-content'
      : 'text-base-content/60 hover:text-base-content'
  }`
}

export default function Layout() {
  const { user, signOut } = useAuth()
  const { isDark, toggle } = useTheme()
  const syncedRef = useRef(false)

  // Al iniciar sesión, sube al backend el historial guardado localmente como invitado (una sola vez).
  useEffect(() => {
    if (user && !syncedRef.current && hasLocalSearches()) {
      syncedRef.current = true
      syncLocalHistory(user.id).catch(() => {})
    }
  }, [user])

  return (
    <div className="min-h-full bg-base-200 text-base-content">
      <header className="sticky top-0 z-20 px-3 pt-3">
        <div className="navbar mx-auto max-w-4xl gap-2 rounded-full border border-base-300 bg-base-100/95 px-3 shadow-sm backdrop-blur">
          {/* Marca + menú móvil */}
          <div className="flex-1 items-center gap-2">
            <div className="dropdown md:hidden">
              <button tabIndex={0} className="btn btn-ghost btn-sm btn-circle" aria-label="Menú">
                ☰
              </button>
              <ul className="menu dropdown-content z-20 mt-2 w-44 rounded-2xl border border-base-300 bg-base-100 p-2 shadow-lg">
                {links.map((l) => (
                  <li key={l.to}>
                    <NavLink
                      to={l.to}
                      end={l.end}
                      className={navClass}
                      onClick={(e) => e.currentTarget.blur()}
                    >
                      {l.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
            <Link to="/" className="flex items-center">
              <img
                src={isDark ? '/brand/logo-dark.svg' : '/brand/logo-light.svg'}
                alt="translate"
                className="h-6 w-auto sm:h-7"
              />
            </Link>
          </div>

          {/* Nav desktop */}
          <nav className="hidden md:flex">
            <ul className="flex items-center gap-1">
              {links.map((l) => (
                <li key={l.to}>
                  <NavLink to={l.to} end={l.end} className={navClass}>
                    {l.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          {/* Acciones */}
          <div className="flex flex-none items-center gap-1.5">
            <button
              onClick={toggle}
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                isDark ? 'bg-white' : 'bg-base-300'
              }`}
              title={isDark ? 'Modo claro' : 'Modo oscuro'}
              aria-label="Cambiar tema"
              aria-pressed={isDark}
            >
              {!isDark && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#16213e"
                  strokeWidth="2"
                  strokeLinecap="round"
                  className="pointer-events-none absolute left-1.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-60"
                >
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
                </svg>
              )}
              {isDark && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="#16213e"
                  className="pointer-events-none absolute right-1.5 top-1/2 h-3 w-3 -translate-y-1/2 opacity-60"
                >
                  <path d="M20.35 14.9A8.5 8.5 0 1 1 9.1 3.65a7 7 0 0 0 11.25 11.25z" />
                </svg>
              )}
              <span
                className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full shadow-[0_1px_3px_rgba(0,0,0,0.35)] transition-transform ${
                  isDark ? 'translate-x-0 bg-neutral' : 'translate-x-5 bg-white'
                }`}
              />
            </button>
            {user?.email && (
              <span className="hidden max-w-[10rem] truncate text-xs opacity-60 lg:inline">
                {user.email}
              </span>
            )}
            {user ? (
              <button onClick={() => signOut()} className="btn btn-primary btn-sm rounded-full">
                Salir
              </button>
            ) : (
              <Link to="/login" className="btn btn-primary btn-sm rounded-full">
                Iniciar sesión
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
