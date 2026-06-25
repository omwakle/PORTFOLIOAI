// src/hooks/useCustomerPolling.js

import { useState, useEffect, useRef, useCallback } from 'react'

const DEFAULT_POLL_INTERVAL = 15000 // 15 seconds

export function useCustomerPolling(pollInterval = DEFAULT_POLL_INTERVAL) {
  const [lastHash, setLastHash] = useState(null)
  const [changeDetected, setChangeDetected] = useState(false)
  const [lastSyncTime, setLastSyncTime] = useState(null)
  const [customerCount, setCustomerCount] = useState(null)
  const [isPolling, setIsPolling] = useState(false)

  const hashRef = useRef(null)
  const timerRef = useRef(null)
  const mountedRef = useRef(true)

  const checkForChanges = useCallback(async () => {
    try {
      const res = await fetch('/api/customers/hash')
      if (!res.ok) return

      const data = await res.json()
      const newHash = data.hash
      const newCount = data.count

      if (!mountedRef.current) return

      setCustomerCount(newCount)
      if (data.lastSync) setLastSyncTime(data.lastSync)

      // First poll — just store the hash, don't trigger change
      if (hashRef.current === null) {
        hashRef.current = newHash
        setLastHash(newHash)
        return
      }

      // Subsequent polls — compare
      if (newHash !== hashRef.current) {
        console.log(`[Poll] Customer hash changed: ${hashRef.current} → ${newHash} (count: ${newCount})`)
        hashRef.current = newHash
        setLastHash(newHash)
        setChangeDetected(true)
      }
    } catch (err) {
      // Silent fail — polling shouldn't crash the app
      console.warn('[Poll] Hash check failed:', err.message)
    }
  }, [])

  // Start polling on mount
  useEffect(() => {
    mountedRef.current = true
    setIsPolling(true)

    // Initial check
    checkForChanges()

    // Set up interval
    timerRef.current = setInterval(checkForChanges, pollInterval)

    return () => {
      mountedRef.current = false
      setIsPolling(false)
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
    }
  }, [checkForChanges, pollInterval])

  // Consumer calls this after handling the change (re-fetching customers)
  const acknowledgeChange = useCallback(() => {
    setChangeDetected(false)
  }, [])

  return {
    changeDetected,
    acknowledgeChange,
    lastHash,
    lastSyncTime,
    customerCount,
    isPolling,
  }
}