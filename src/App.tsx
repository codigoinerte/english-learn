import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Placeholder from './components/Placeholder'
import Login from './routes/Login'
import ResetPassword from './routes/ResetPassword'
import Settings from './routes/Settings'
import Translator from './routes/Translator'
import History from './routes/History'
import ProtectedRoute from './auth/ProtectedRoute'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route index element={<Translator />} />
          <Route path="history" element={<History />} />
          <Route path="words" element={<Placeholder title="Palabras de la semana / mes" stage="E8" />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Route>
      <Route path="*" element={<Placeholder title="404 — No encontrado" stage="-" />} />
    </Routes>
  )
}
