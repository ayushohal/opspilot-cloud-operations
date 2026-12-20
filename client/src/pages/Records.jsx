import { useState } from 'react'
import { ArrowLeft, Box, DollarSign, Pencil, Plus, Trash2 } from 'lucide-react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Badge, Empty, ErrorState, Filters, Loading, PageHeader, Pagination, Panel, SortHint, Stat, Table } from '../components/ui'
import RecordForm from '../components/RecordForm'
import { useNotice, useSession } from '../context/Session'
import { useApi } from '../hooks/useApi'
import { api, errorMessage } from '../services/api'
import { capitalize, currency, dateLabel } from '../utils/format'
import { recordConfig } from './recordConfig'

export function useListing(path) {
  const [search, setSearch] = useSearchParams()
  const [revision, setRevision] = useState(0)
  function update(key, value) {
    const next = new URLSearchParams(search)
    if (key !== 'page') next.delete('page')
    if (value) next.set(key, value)
    else next.delete(key)
    setSearch(next, { replace: key === 'search' })
  }
  const result = useApi(`/${path}?${search}`, revision)
  return { ...result, search, update, refresh: () => setRevision(value => value + 1) }
}

export function Listing({ result, columns, filters }) {
  const { data, loading, error, retry, search, update } = result
  return <Panel>
    <div className="list-toolbar"><Filters search={search} update={update} filters={filters} /><SortHint /></div>
    {loading ? <Loading /> : error ? <ErrorState message={error} retry={retry} /> : data && <>
      <Table columns={columns} items={data.items} empty="No records match these filters." />
      <Pagination {...data} onPage={page => update('page', page)} />
    </>}
  </Panel>
}

function Inventory({ summary }) {
  const max = Math.max(1, ...summary.byType.map(item => item.count))
  return <div className="inventory-grid">
    <Stat icon={DollarSign} label="Simulated monthly cost" value={currency(summary.monthlyCost)} detail="USD across simulated inventory" tone="green" />
    <Panel title="Resource distribution">
      {!summary.byType.length ? <Empty message="No simulated resources." /> : <ul className="distribution">
        {summary.byType.map(item => <li key={item._id}><Box size={15} /><span>{item._id}</span>
          <div><i style={{ width: `${item.count * 100 / max}%` }} /></div><strong>{item.count}</strong></li>)}
      </ul>}
    </Panel>
  </div>
}

export function Records({ section }) {
  const config = recordConfig[section]
  const { user } = useSession()
  const result = useListing(section)
  const action = config.roles.includes(user.role) && <Link className="button button-primary" to={`/${section}/new`}>
    <Plus size={18} /> New {config.singular}
  </Link>
  return <>
    <PageHeader title={config.title} description={config.description} action={action} />
    {result.data?.summary && <Inventory summary={result.data.summary} />}
    <Listing result={result} filters={config.filters} columns={config.columns} />
  </>
}

const Return = ({ to, children }) => <Link to={to} className="back-link"><ArrowLeft size={17} />{children}</Link>

export function RecordEditor({ section, edit }) {
  const config = recordConfig[section]
  const { id } = useParams()
  const { user } = useSession()
  const notice = useNotice()
  const navigate = useNavigate()
  const allowed = config.roles.includes(user.role) && (!edit || config.editable)
  const result = useApi(edit && allowed ? `/${section}/${id}` : null)
  if (!allowed) return <Navigate to={`/${section}`} replace />
  function onSave(record, changed) {
    if (changed) notice(edit ? 'Changes saved.' : `${capitalize(config.singular)} created.`)
    navigate(`/${section}/${record._id}`)
  }
  return <>
    <Return to={edit ? `/${section}/${id}` : `/${section}`}>{edit ? 'Back to details' : `Back to ${config.title.toLowerCase()}`}</Return>
    <PageHeader title={`${edit ? 'Edit' : 'New'} ${config.singular}`} description={section === 'resources' ? 'Resource values and costs are simulated.' : undefined} />
    <Panel>{result.loading ? <Loading /> : result.error ? <ErrorState message={result.error} retry={result.retry} /> :
      <RecordForm key={id ?? section} section={section} config={config} record={result.data} onSave={onSave} />}</Panel>
  </>
}

export function RecordDetails({ section }) {
  const config = recordConfig[section]
  const { id } = useParams()
  const { user } = useSession()
  const navigate = useNavigate()
  const notice = useNotice()
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const path = `/${section}/${id}`
  const { data, loading, error, retry } = useApi(path)
  const editable = config.editable && config.roles.includes(user.role)
  async function remove() {
    setBusy(true)
    try {
      await api.delete(path)
      notice(`${capitalize(config.singular)} deleted.`)
      navigate(`/${section}`)
    } catch (requestError) {
      notice(errorMessage(requestError), 'error')
      setBusy(false)
    }
  }
  return <>
    <Return to={`/${section}`}>Back to {config.title.toLowerCase()}</Return>
    {loading ? <Loading /> : error ? <ErrorState message={error} retry={retry} /> : data && <>
      <PageHeader title={data[config.key]} description={section === 'resources' ? 'Simulated cloud resource' : `${capitalize(config.singular)} details`}
        action={editable && <div className="header-actions">
          <Link className="button button-primary" to={`${path}/edit`}><Pencil size={16} /> Edit {config.singular}</Link>
          {user.role === 'admin' && <button className="button button-danger" onClick={() => setConfirm(true)}>
            <Trash2 size={16} /> Delete</button>}
        </div>} />
      {confirm && <Panel title={`Delete this ${config.singular}?`} description="This action cannot be undone.">
        <div className="confirm-actions"><button className="button button-secondary" disabled={busy} onClick={() => setConfirm(false)}>Cancel</button>
          <button className="button button-danger" disabled={busy} onClick={remove}>{busy ? 'Deleting…' : 'Confirm deletion'}</button></div>
      </Panel>}
      <Panel title="Details">
        <dl className="record-details">{config.fields.filter(field => field.name !== config.key)
          .map(field => ({ ...field, key: field.display ?? field.name })).concat(
            config.extra ?? [], [{ key: 'createdAt', label: 'Created', format: dateLabel }, { key: 'updatedAt', label: 'Updated', format: dateLabel }],
          ).map(field => <div key={field.key} className={field.type === 'textarea' ? 'full-field' : ''}>
            <dt>{field.label}</dt><dd>{['status', 'severity'].includes(field.key) ? <Badge>{data[field.key]}</Badge> :
              field.format ? field.format(data[field.key]) : data[field.key] || '—'}</dd>
          </div>)}</dl>
      </Panel>
    </>}
  </>
}
