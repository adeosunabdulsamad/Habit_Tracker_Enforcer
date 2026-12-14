import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { Logo } from './components/Logo'
import { AuthPage } from './pages/AuthPage'
import { DashboardPage } from './pages/DashboardPage'
import { HabitsPage } from './pages/HabitsPage'
import { LedgerPage } from './pages/LedgerPage'
import { SettingsPage } from './pages/SettingsPage'
import { AppDataProvider, useApp } from './state/AppData'

function BootScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-ink px-6">
      <Logo to="/" />
      <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
        <span className="size-1.5 animate-pulse rounded-full bg-lime" />
        Checking your record…
      </div>
    </div>
  )
}

function Gate() {
  const { status } = useApp()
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
