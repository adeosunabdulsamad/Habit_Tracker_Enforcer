import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { Logo } from './components/Logo'
import { AuthPage } from './pages/AuthPage'
import { DashboardPage } from './pages/DashboardPage'
import { HabitsPage } from './pages/HabitsPage'
import { LedgerPage } from './pages/LedgerPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { SettingsPage } from './pages/SettingsPage'
import { AppDataProvider, useApp } from './state/AppData'
import { Skeleton } from './components/Primitives'

function BootScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-ink px-6">
      <Logo to="/" />
      <div role="status" aria-live="polite" className="flex w-48 flex-col gap-3">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-2 w-3/4" />
        <span className="sr-only">Checking your record…</span>
      </div>
    </div>
  )
}

function Gate() {
  const { status } = useApp()
  const location = useLocation()
  if (location.pathname === '/reset-password') return <ResetPasswordPage />
  if (status === 'booting') return <BootScreen />
  if (status === 'signed-out') return <AuthPage />
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/habits" element={<HabitsPage />} />
        <Route path="/ledger" element={<LedgerPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppDataProvider>
        <Gate />
      </AppDataProvider>
    </BrowserRouter>
  )
}
