// ─── useClaudeAI.js ──────────────────────────────────────────────────────────
import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { SYSTEM_PROMPT, buildLiveCommentary } from '../lib/prompts'

const SERVER_URL      = ''
const MAX_TOKENS      = 512
const LIVE_MAX_TOKENS = 128

async function callBedrock(prompt, maxTokens = MAX_TOKENS, signal = null) {
  const res = await fetch(`${SERVER_URL}/api/claude`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ system: SYSTEM_PROMPT, prompt, maxTokens }),
    signal,
  })

  let body
  try { body = await res.json() }
  catch { throw new Error(`Server error ${res.status}: ${res.statusText}`) }

  if (!res.ok) throw new Error(body?.error || `Server error ${res.status}`)
  if (!body?.text) throw new Error('Empty response from Bedrock')
  return body.text
}

// ─── Main hook ────────────────────────────────────────────────────────────────
export function useClaudeAI({ initialLoading = false } = {}) {
  const [loading,  setLoading]  = useState(initialLoading)
  const [error,    setError]    = useState(null)
  const [response, setResponse] = useState(null)
  const abortRef = useRef(null)

  const clear = useCallback(() => {
    setResponse(null)
    setError(null)
    setLoading(false)
  }, [])

  const ask = useCallback(async (prompt, maxTokens = MAX_TOKENS) => {
    if (abortRef.current) abortRef.current.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setLoading(true)
    setError(null)
    setResponse(null)

    try {
      const text = await callBedrock(prompt, maxTokens, controller.signal)
      // Only update state if THIS controller is still the active one
      if (abortRef.current === controller) {
        setResponse(text)
      }
    } catch (err) {
      if (err.name === 'AbortError') return
      // Only update state if THIS controller is still the active one
      if (abortRef.current === controller) {
        setError(err.message || 'Something went wrong. Please try again.')
      }
    } finally {
      // Only set loading=false if THIS controller is still the active one
      // This prevents an aborted call from killing loading state of the new call
      if (abortRef.current === controller) {
        setLoading(false)
      }
    }
  }, [])

  // On unmount, abort in-flight request but do NOT call clear()
  useEffect(() => () => abortRef.current?.abort(), [])

  return { ask, loading, error, response, clear }
}

// ─── Debounced live commentary ────────────────────────────────────────────────
export function useDebouncedCommentary(customer, alloc, delay = 1800) {
  const [commentary,        setCommentary] = useState(null)
  const [commentaryLoading, setLoading]    = useState(false)
  const timerRef  = useRef(null)
  const abortRef  = useRef(null)

  // Serialize allocation values into a stable string so the effect only
  // re-fires when actual slider numbers change, not on every render.
  const allocKey = useMemo(
    () => alloc.map(a => `${a.class}:${a.proposed}`).join('|'),
    [alloc]
  )

  // Keep fresh references for the async callback without adding them
  // as effect dependencies (which would reset the debounce timer).
  const customerRef = useRef(customer)
  const allocRef    = useRef(alloc)
  useEffect(() => { customerRef.current = customer }, [customer])
  useEffect(() => { allocRef.current = alloc }, [alloc])

  useEffect(() => {
    if (!customerRef.current || !allocRef.current) return
    clearTimeout(timerRef.current)

    timerRef.current = setTimeout(async () => {
      if (abortRef.current) abortRef.current.abort()
      const controller = new AbortController()
      abortRef.current = controller

      setLoading(true)
      try {
        const prompt = buildLiveCommentary(customerRef.current, allocRef.current)
        const text   = await callBedrock(prompt, LIVE_MAX_TOKENS, controller.signal)
        if (abortRef.current === controller) {
          setCommentary(text)
        }
      } catch (err) {
        if (err.name !== 'AbortError' && abortRef.current === controller) {
          setCommentary('Unable to fetch live analysis right now.')
        }
      } finally {
        if (abortRef.current === controller) {
          setLoading(false)
        }
      }
    }, delay)

    return () => { clearTimeout(timerRef.current); abortRef.current?.abort() }
  }, [allocKey, delay]) // ← only re-fires when actual values change

  return { commentary, commentaryLoading }
}