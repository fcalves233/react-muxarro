import { useCallback, useState } from 'react'

/**
 * Tracks one async request for a form or button.
 * `run(request)` returns the result, or null when the request failed.
 */
export function useRequest() {
  const [state, setState] = useState({ status: 'idle', result: null, error: null })

  const run = useCallback(async (request) => {
    setState({ status: 'sending', result: null, error: null })
    try {
      const result = await request()
      setState({ status: 'done', result, error: null })
      return result
    } catch (error) {
      setState({ status: 'failed', result: null, error })
      return null
    }
  }, [])

  return {
    ...state,
    isSending: state.status === 'sending',
    isDone: state.status === 'done',
    run,
  }
}
