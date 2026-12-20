import { Activity, AlertCircle, ArrowDown, ArrowLeft, ArrowRight, Circle, Inbox, LoaderCircle, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { dateLabel } from '../utils/format'

const tones = {
  Critical: 'red', High: 'orange', Medium: 'amber', Low: 'blue', Open: 'blue',
  Investigating: 'orange', Monitoring: 'purple', Resolved: 'green',
  Healthy: 'green', Degraded: 'amber', Down: 'red', Successful: 'green', Failed: 'red',
  'In Progress': 'blue', Running: 'green', Available: 'green', Stopped: 'gray',
}

export function Badge({ children }) {
  return <span className={`badge badge-${tones[children] || 'gray'}`}><Circle size={6} fill="currentColor" />{children}</span>
}

export function PageHeader({ title, description, action }) {
  return <header className="page-header"><div><h1>{title}</h1><p>{description}</p></div>{action}</header>
}

export function Panel({ title, description, action, children, className = '' }) {
  return <section className={`panel ${className}`}>
    {title && <div className="panel-header"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>}
    {children}
  </section>
}

export function Stat({ icon: Icon, label, value, detail, tone = 'blue' }) {
  return <article className="stat">
    <div className={`stat-icon tone-${tone}`}><Icon size={19} /></div>
    <div><p>{label}</p><strong>{value}</strong>{detail && <small>{detail}</small>}</div>
  </article>
}

export function Loading() {
  return <div className="feedback" role="status"><LoaderCircle size={20} className="animate-spin" /> Loading…</div>
}

export function ErrorState({ message, retry }) {
  return <div className="feedback feedback-error" role="alert"><AlertCircle size={20} /><span>{message}</span>
    {retry && <button className="button button-secondary" onClick={retry}>Retry</button>}</div>
}

export function Empty({ message }) {
  return <div className="feedback"><Inbox size={20} /><span>{message}</span></div>
}

export function Table({ columns, items, empty = 'No records to display.' }) {
  if (!items.length) return <Empty message={empty} />
  return <div className="table-scroll"><table>
    <thead><tr>{columns.map(({ label, key }) => <th key={key ?? label} scope="col">{label}</th>)}</tr></thead>
    <tbody>{items.map(item => <tr key={item._id}>{columns.map(({ label, key, render }) =>
      <td key={key ?? label}>{render ? render(item) : (item[key] ?? '—')}</td>,
    )}</tr>)}</tbody>
  </table></div>
}

export function Filters({ search, update, filters }) {
  return <form className="filters" onSubmit={event => event.preventDefault()}>
    <label className="search-field"><Search size={17} /><input value={search.get('search') || ''} placeholder="Search records…" aria-label="Search records"
      onChange={event => update('search', event.target.value)} /></label>
    {Object.entries(filters).map(([name, options]) => <label className="filter-select" key={name}>
      <span className="sr-only">{name}</span>
      <select aria-label={name === 'entityType' ? 'Entity type' : name}
        value={search.get(name) || ''} onChange={event => update(name, event.target.value)}>
        <option value="">{name === 'entityType' ? 'All entities' : `All ${name === 'status' ? 'statuses' : name === 'severity' ? 'severities' : `${name}s`}`}</option>
        {options.map(option => <option key={option}>{option}</option>)}
      </select>
    </label>)}
  </form>
}

export function Pagination({ page, pages, total, onPage }) {
  return <div className="pagination"><span>{total} {total === 1 ? 'record' : 'records'} · Page {page} of {pages}</span>
    <div>
      <button className="button button-secondary button-icon" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}><ArrowLeft size={16} /></button>
      <button className="button button-secondary button-icon" aria-label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)}><ArrowRight size={16} /></button>
    </div>
  </div>
}

export const ViewAll = ({ to, children }) => <Link className="text-link" to={to}>{children}<ArrowRight size={15} /></Link>

export function ActivityList({ items }) {
  if (!items.length) return <Empty message="No activity yet." />
  return <ol className="activity-list">{items.map(item => <li key={item._id}>
    <span className="activity-icon"><Activity size={15} /></span><div>
      <strong>{item.action}</strong><p>{item.entityName} <span>· {item.actorName}</span></p>
      <time dateTime={item.createdAt}>{dateLabel(item.createdAt)}</time>
    </div>
  </li>)}</ol>
}

export const SortHint = () => <span className="sort-hint"><ArrowDown size={13} /> Newest first</span>
