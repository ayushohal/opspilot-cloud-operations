import { createContext, useContext, useEffect, useState } from 'react'
import { api, errorMessage } from '../services/api'

const Session = createContext(null)
const Notifications = createContext(null)

export function SessionProvider({ children }) {
  const [user, setUser] = useState(undefined)
  const [sessionError, setSessionError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    api.get('/auth/me', { signal: controller.signal }).then(({ data }) => {
      setSessionError('')
      setUser(data.data)
    }).catch(error => {
      if (controller.signal.aborted) return
      setSessionError(error.response?.status === 401 ? '' : errorMessage(error))
      setUser(null)
    })
    const interceptor = api.interceptors.response.use(value => value, error => {
      if (error.response?.status === 401 && !error.config?.url?.startsWith('/auth/')) setUser(null)
      return Promise.reject(error)
    })
    return () => {
      controller.abort()
      api.interceptors.response.eject(interceptor)
    }
  }, [attempt])

  async function authenticate(mode, values) {
    const { data } = await api.post(`/auth/${mode}`, values)
    setSessionError('')
    setUser(data.data)
  }
  async function logout() {
    await api.post('/auth/logout')
    setUser(null)
  }
  return <Session.Provider value={{
    user, authenticate, logout, sessionError,
    retry: () => { setUser(undefined); setAttempt(value => value + 1) },
  }}>{children}</Session.Provider>
}

export function NotificationProvider({ children }) {
  const [notice, setNotice] = useState(null)
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), 4500)
    return () => clearTimeout(timer)
  }, [notice])
  return <Notifications.Provider value={(message, variant = 'success') => setNotice({ message, variant })}>
    {children}
    {notice && <div className={`toast ${notice.variant}`} role="status">
      <span>{notice.message}</span><button onClick={() => setNotice(null)} aria-label="Dismiss notification">×</button>
    </div>}
  </Notifications.Provider>
}

export const useSession = () => useContext(Session)
export const useNotice = () => useContext(Notifications)
