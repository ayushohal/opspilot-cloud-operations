import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, errorMessage } from '../services/api'
import { useApi } from '../hooks/useApi'
import { ErrorState, Loading } from './ui'

export default function RecordForm({ config, section, record, onSave }) {
  const services = useApi(config.fields.some(field => field.relation === 'services') ? '/services/options' : null)
  const people = useApi(config.fields.some(field => field.relation === 'people') ? '/users/assignable' : null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const cancel = record ? `/${section}/${record._id}` : `/${section}`
  if (services.error) return <ErrorState message={services.error} retry={services.retry} />
  if (people.error) return <ErrorState message={people.error} retry={people.retry} />
  if (services.loading || people.loading) return <Loading />

  async function submit(event) {
    event.preventDefault()
    const submitted = new FormData(event.currentTarget)
    const payload = {}
    for (const field of config.fields) {
      let value = submitted.get(field.name).trim()
      if (field.relation) value ||= null
      if (field.type === 'number') value = Number(value)
      if (field.required && field.type !== 'number' && !value) {
        setError(`${field.label} is required.`)
        return
      }
      if (!record || value !== (record[field.name] ?? (field.relation ? null : ''))) payload[field.name] = value
    }
    if (record && !Object.keys(payload).length) return onSave(record, false)
    setBusy(true)
    setError('')
    try {
      const response = record ? await api.patch(cancel, payload) : await api.post(`/${section}`, payload)
      onSave(response.data.data, true)
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally { setBusy(false) }
  }

  return <form className="record-form field-layout" onSubmit={submit}>
    {error && <ErrorState message={error} />}
    <div className="form-grid">{config.fields.map(field => {
      const value = record?.[field.name] ?? field.initial ?? field.options?.[0] ?? ''
      if (field.relation || field.options) {
        const available = field.relation === 'services' ? services.data : people.data
        const items = field.options?.map(option => ({ value: option, text: option })) ?? (available || []).map(item => ({
          value: item._id, text: item.environment ? `${item.name} · ${item.environment}` : item.name,
        }))
        if (value && !items.some(item => item.value === value)) items.unshift({ value, text: record?.[field.display] ?? value })
        const labelId = `record-${field.name}-label`
        return <label key={field.name}><span id={labelId}>{field.label}</span>
          <select name={field.name} defaultValue={value} required={field.required} aria-labelledby={labelId}>
          {field.relation && <option value="">{field.required ? 'Select an option' : 'None'}</option>}
          {items.map(item => <option key={item.value} value={item.value}>{item.text}</option>)}
        </select></label>
      }
      return <label className={field.type === 'textarea' ? 'full-field' : ''} key={field.name}>{field.label}
        {field.type === 'textarea' ? <textarea name={field.name} defaultValue={value} maxLength={field.max} rows={4} required={field.required} /> :
          <input name={field.name} defaultValue={value} maxLength={field.max ?? 120} type={field.type ?? 'text'}
            step={field.type === 'number' ? '0.01' : undefined} min={field.type === 'number' ? 0 : undefined}
            max={field.type === 'number' ? 1000000 : undefined} required={field.required} />}
      </label>
    })}</div>
    <div className="form-actions"><Link className="button button-secondary" to={cancel}>Cancel</Link>
      <button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : record ? 'Save changes' : `Create ${config.singular}`}</button></div>
  </form>
}
