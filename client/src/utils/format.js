const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const currencyFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

export const dateLabel = value => value ? dateTime.format(new Date(value)) : '—'
export const currency = value => currencyFormat.format(value)
export const capitalize = value => value ? value[0].toUpperCase() + value.slice(1) : ''
