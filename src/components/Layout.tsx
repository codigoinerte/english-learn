import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { useTheme } from '../theme/ThemeProvider'

const links = [
  { to: '/', label: 'Traducir', end: true },
  { to: '/history', label: 'Historial' },
  { to: '/words', label: 'Palabras' },
  { to: '/settings', label: 'Ajustes' },
]

function navClass({ isActive }: { isActive: boolean }) {
  return isActive ? 'active' : ''
}

export default function Layout() {
  const { user, signOut } = useAuth()
  const { isDark, toggle } = useTheme()

  return (
    <div className="min-h-full bg-base-200 text-base-content">
      <header className="border-b border-base-300 bg-base-100">
        <div className="navbar mx-auto max-w-4xl px-3">
          {/* Marca + menú móvil */}
          <div className="flex-1 items-center gap-2">
            <div className="dropdown md:hidden">
              <button tabIndex={0} className="btn btn-ghost btn-sm px-2" aria-label="Menú">
                ☰
              </button>
              <ul className="menu dropdown-content z-20 mt-1 w-44 rounded-box border border-base-300 bg-base-100 p-2 shadow">
                {links.map((l) => (
                  <li key={l.to}>
                    <NavLink to={l.to} end={l.end} className={navClass}>
                      {l.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
            <span className="text-lg font-bold text-primary">English Learn</span>
          </div>

          {/* Nav desktop */}
          <nav className="hidden md:flex">
            <ul className="menu menu-horizontal gap-1 px-1">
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
              className="btn btn-ghost btn-sm btn-circle"
              title={isDark ? 'Modo claro' : 'Modo oscuro'}
              aria-label="Cambiar tema"
            >
              {isDark ? '☀️' : '🌙'}
            </button>
            {user?.email && (
              <span className="hidden max-w-[10rem] truncate text-xs opacity-60 lg:inline">
                {user.email}
              </span>
            )}
            <button onClick={() => signOut()} className="btn btn-ghost btn-sm">
              Salir
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
