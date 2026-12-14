import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Gate from './components/Gate'
import Login from './routes/Login'
import ResetPassword from './routes/ResetPassword'
import Settings from './routes/Settings'
import Translator from './routes/Translator'
import History from './routes/History'
import WordsHub from './routes/WordsHub'
import Activities from './routes/Activities'
import NotFound from './routes/NotFound'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route element={<Layout />}>
        <Route index element={<Translator />} />
        <Route
          path="history"
          element={
            <Gate level="account">
              <History />
            </Gate>
          }
        />
        <Route
          path="words"
          element={
            <Gate level="apikey">
              <WordsHub />
            </Gate>
          }
        />
        <Route
          path="activities"
          element={
            <Gate level="apikey">
              <Activities />
            </Gate>
          }
        />
        <Route
          path="settings"
          element={
            <Gate level="account">
              <Settings />
            </Gate>
          }
        />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
