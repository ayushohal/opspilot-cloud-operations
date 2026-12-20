import axios from 'axios'

export const api = axios.create({
  baseURL: '/api', withCredentials: true, timeout: 20000,
})

export function errorMessage(error) {
  const body = error?.response?.data?.error
  if (body?.details?.length) return body.details.map(({ field, message }) => field ? `${field}: ${message}` : message).join(' · ')
  return body?.message ?? 'The request could not be completed. Please try again.'
}
