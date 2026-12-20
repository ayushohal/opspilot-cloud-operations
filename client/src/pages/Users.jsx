import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { PageHeader } from '../components/ui'
import { useNotice, useSession } from '../context/Session'
import { api, errorMessage } from '../services/api'
import { capitalize, dateLabel } from '../utils/format'
import { Listing, useListing } from './Records'

function RoleControl({ record, refresh }) {
  const [role, setRole] = useState(record.role)
  const [busy, setBusy] = useState(false)
  const notice = useNotice()
  async function update(event) {
    event.preventDefault()
    setBusy(true)
    try {
      await api.patch(`/users/${record._id}`, { role })
      notice('User role updated.')
      refresh()
    } catch (error) { notice(errorMessage(error), 'error') }
    finally { setBusy(false) }
  }
  return <form className="role-form" onSubmit={update}>
    <select aria-label={`Role for ${record.name}`} value={role} onChange={event => setRole(event.target.value)}>
      {['admin', 'engineer', 'viewer'].map(value => <option key={value} value={value}>{capitalize(value)}</option>)}
    </select>
    <button className="button button-secondary" disabled={busy || role === record.role}>{busy ? 'Saving…' : 'Save'}</button>
  </form>
}

function UserList({ user }) {
  const result = useListing('users')
  const columns = [
    { label: 'Name', key: 'name' }, { label: 'Email', key: 'email' },
    { label: 'Role', render: record => record._id === user._id ? `${capitalize(record.role)} (you)` :
      <RoleControl key={record.role} record={record} refresh={result.refresh} /> },
    { label: 'Joined', render: record => dateLabel(record.createdAt) },
  ]
  return <><PageHeader title="Users" description="Review accounts and manage workspace permissions." />
    <Listing result={result} filters={{}} columns={columns} /></>
}

export default function Users() {
  const { user } = useSession()
  return user.role === 'admin' ? <UserList user={user} /> : <Navigate to="/" replace />
}
