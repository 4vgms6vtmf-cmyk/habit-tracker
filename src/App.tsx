import { Navigate, Route, Routes, Outlet } from 'react-router-dom'
import NavBar from './components/NavBar'
import Today from './screens/Today'
import Us from './screens/Us'
import History from './screens/History'
import Settings from './screens/Settings'
import Login from './screens/Login'
import SetupNotice from './screens/SetupNotice'
import { useAuth } from './lib/auth'
import { supabaseConfigured } from './lib/supabase'

function Shell() {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col px-4 pb-24 pt-5">
      <Outlet />
      <NavBar />
    </div>
  )
}

export default function App() {
  const { user, loading } = useAuth()

  if (!supabaseConfigured) return <SetupNotice />

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-400">
        لحظة…
      </div>
    )
  }

  if (!user) return <Login />

  return (
    <Routes>
      <Route element={<Shell />}>
        <Route path="/" element={<Today />} />
        <Route path="/us" element={<Us />} />
        <Route path="/history" element={<History />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
