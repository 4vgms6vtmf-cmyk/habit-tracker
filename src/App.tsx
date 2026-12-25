import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import MiniPlayer from './components/MiniPlayer'
import NavBar from './components/NavBar'
import Today from './screens/Today'
import Tasks from './screens/Tasks'
import Us from './screens/Us'
import Stats from './screens/Stats'
import Settings from './screens/Settings'
import Login from './screens/Login'
import Join from './screens/Join'
import SetupNotice from './screens/SetupNotice'
import { useAuth } from './lib/auth'
import { supabaseConfigured } from './lib/supabase'

function Shell() {
  return (
    <div className="mx-auto w-full max-w-[430px] px-4 pb-28 pt-4 md:max-w-[680px] lg:grid lg:max-w-[1320px] lg:grid-cols-[148px_minmax(0,1fr)] lg:items-start lg:gap-10 lg:px-8 lg:pb-16 lg:pt-8">
      <NavBar />
      <MiniPlayer />
      <main className="min-w-0">
        <Outlet />
      </main>
    </div>
  )
}

function Guarded() {
  const { user } = useAuth()
  if (!user) return <Login />
  return <Shell />
}

export default function App() {
  const { loading } = useAuth()

  if (!supabaseConfigured) return <SetupNotice />

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-[12px] text-muted">لحظة…</div>
    )
  }

  return (
    <Routes>
      <Route path="/join/:code" element={<Join />} />
      <Route element={<Guarded />}>
        <Route path="/" element={<Today />} />
        <Route path="/tasks" element={<Tasks />} />
        <Route path="/us" element={<Us />} />
        <Route path="/history" element={<Stats />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
