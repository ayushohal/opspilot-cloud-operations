import { lazy, Suspense } from 'react'
import { Link, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { Loading, PageHeader } from './components/ui'
import { NotificationProvider, SessionProvider, useSession } from './context/Session'
import { Shell } from './layouts/Shell'
import AuthPage from './pages/AuthPage'
import { Records, RecordDetails, RecordEditor } from './pages/Records'
import Users from './pages/Users'

function Protected() {
  const { user } = useSession()
  if (user === undefined) return <Loading />
  return user ? <Outlet /> : <Navigate to="/login" replace />
}

const recordSections = ['incidents', 'services', 'deployments', 'resources']
const Dashboard = lazy(() => import('./pages/Dashboard'))

export default function App() {
  return <SessionProvider><NotificationProvider><Routes>
    <Route path="/login" element={<AuthPage key="login" mode="login" />} />
    <Route path="/register" element={<AuthPage key="register" mode="register" />} />
    <Route element={<Protected />}><Route element={<Shell />}>
      <Route index element={<Suspense fallback={<Loading />}><Dashboard /></Suspense>} />
      {recordSections.map(section => <Route key={section} path={section}>
        <Route index element={<Records key={section} section={section} />} />
        <Route path="new" element={<RecordEditor key={`new-${section}`} section={section} />} />
        <Route path=":id" element={<RecordDetails key={section} section={section} />} />
        <Route path=":id/edit" element={<RecordEditor key={`edit-${section}`} section={section} edit />} />
      </Route>)}
      <Route path="activity" element={<Records section="activity" />} />
      <Route path="users" element={<Users />} />
      <Route path="*" element={<><PageHeader title="Page unavailable" /><Link className="text-link" to="/">Return to overview</Link></>} />
    </Route></Route>
  </Routes></NotificationProvider></SessionProvider>
}
