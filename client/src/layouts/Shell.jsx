import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Activity, Box, ChevronDown, Cloud, Gauge, LogOut, Menu, Rocket, Server, ShieldAlert, Users, X } from 'lucide-react'
import { useNotice, useSession } from '../context/Session'
import { errorMessage } from '../services/api'
import { capitalize } from '../utils/format'

const navigation = [
  ['/', 'Overview', Gauge], ['/incidents', 'Incidents', ShieldAlert], ['/services', 'Services', Server],
  ['/deployments', 'Deployments', Rocket], ['/resources', 'Resources', Box], ['/activity', 'Activity', Activity],
]

export function Brand() {
  return <div className="brand"><span><Cloud size={21} strokeWidth={2.3} /></span><strong>OpsPilot</strong></div>
}

export function Shell() {
  const { user, logout } = useSession()
  const notice = useNotice()
  const [sidebar, setSidebar] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const { pathname } = useLocation()
  const links = user.role === 'admin' ? [...navigation, ['/users', 'Users', Users]] : navigation
  const page = links.find(([path]) => path === '/' ? pathname === '/' : pathname.startsWith(path))?.[1] || 'Workspace'
  const initials = user.name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()

  async function signOut() {
    setSigningOut(true)
    try { await logout() } catch (error) { notice(errorMessage(error), 'error') }
    finally { setSigningOut(false) }
  }

  return <div className="shell">
    {sidebar && <button className="nav-overlay" aria-label="Close navigation" onClick={() => setSidebar(false)} />}
    <aside id="workspace-navigation" className={`sidebar ${sidebar ? 'sidebar-open' : ''}`}>
      <div className="sidebar-brand"><Link to="/" onClick={() => setSidebar(false)}><Brand /></Link>
        <button className="sidebar-close" aria-label="Close navigation" onClick={() => setSidebar(false)}><X size={20} /></button></div>
      <nav aria-label="Main navigation">
        <span className="nav-label">Workspace</span>
        {links.map(([to, label, Icon]) => <NavLink key={to} end={to === '/'} to={to} onClick={() => setSidebar(false)}>
          <Icon size={19} /><span>{label}</span>
        </NavLink>)}
      </nav>
      <div className="sidebar-foot"><span className="demo-dot" /> Demo workspace</div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <div className="breadcrumb"><button className="nav-toggle button-icon" aria-label="Open navigation"
          aria-expanded={sidebar} aria-controls="workspace-navigation" onClick={() => setSidebar(true)}><Menu size={22} /></button>
          <span>Workspace</span><span className="breadcrumb-divider">/</span><strong>{page}</strong></div>
        <details className="profile">
          <summary><div className="avatar">{initials}</div><div className="profile-text"><strong>{user.name}</strong><small>{capitalize(user.role)}</small></div><ChevronDown size={15} /></summary>
          <div className="profile-menu"><p>{user.email}</p><button onClick={signOut} disabled={signingOut}><LogOut size={16} /> {signingOut ? 'Signing out…' : 'Sign out'}</button></div>
        </details>
      </header>
      <main className="content"><Outlet /></main>
    </div>
  </div>
}
