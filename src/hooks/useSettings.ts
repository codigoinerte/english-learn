import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { getSettings } from '../lib/settings'
import type { UserSettings } from '../types'

/** Carga la configuración del usuario actual. */
export function useSettings() {
  const { user } = useAuth()
  const [settings, setSettings] = useState<UserSettings | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) {
      setLoading(false)
      return
    }
    let active = true
    setLoading(true)
    getSettings(user.id)
      .then((s) => active && setSettings(s))
      .catch(() => active && setSettings(null))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [user])

  return { settings, loading }
}
