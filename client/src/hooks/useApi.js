import { useEffect, useState } from 'react'
import { api, errorMessage } from '../services/api'

export function useApi(path, revision = 0) {
  const [state, setState] = useState(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    api.get(path, { signal: controller.signal }).then(({ data }) => {
      setState({ path, revision, attempt, data: data.data })
    }).catch(error => {
      if (!controller.signal.aborted) setState({ path, revision, attempt, error: errorMessage(error) })
    })
    return () => controller.abort()
  }, [path, revision, attempt])

  const ready = state?.path === path && state?.revision === revision && state?.attempt === attempt
  return {
    data: ready ? state.data : null,
    error: ready ? state.error : '',
    loading: Boolean(path && !ready),
    retry: () => setAttempt(value => value + 1),
  }
}
