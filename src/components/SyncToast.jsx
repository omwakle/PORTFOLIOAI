// src/components/SyncToast.jsx
// ─── Phase 3: Sync Notification Toast ────────────────────────────────────────
//
// A subtle slide-in notification that appears when new customers are detected.
// Auto-dismisses after a few seconds.

import React, { useState, useEffect } from 'react'

export default function SyncToast({ visible, message, onDismiss, duration = 5000 }) {
  const [show, setShow] = useState(false)
  const [exiting, setExiting] = useState(false)

  useEffect(() => {
    if (visible) {
      setShow(true)
      setExiting(false)

      const timer = setTimeout(() => {
        setExiting(true)
        setTimeout(() => {
          setShow(false)
          setExiting(false)
          if (onDismiss) onDismiss()
        }, 300) // match exit animation
      }, duration)

      return () => clearTimeout(timer)
    }
  }, [visible, duration, onDismiss])

  if (!show) return null

  return (
    <div style={{
      position: 'fixed',
      bottom: '24px',
      right: '24px',
      zIndex: 9999,
      animation: exiting ? 'slideOut 0.3s ease-in forwards' : 'slideIn 0.3s ease-out forwards',
    }}>
      <div style={{
        background: 'linear-gradient(135deg, #0D9488, #0EA5E9)',
        color: 'white',
        padding: '14px 20px',
        borderRadius: '12px',
        boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        fontSize: '14px',
        fontWeight: 500,
        maxWidth: '360px',
        backdropFilter: 'blur(8px)',
      }}>
        <span style={{
          width: '8px',
          height: '8px',
          borderRadius: '50%',
          background: '#4ADE80',
          flexShrink: 0,
          animation: 'pulse 1.5s ease-in-out infinite',
        }} />
        <span>{message || 'New customer synced!'}</span>
        <button
          onClick={() => {
            setExiting(true)
            setTimeout(() => {
              setShow(false)
              if (onDismiss) onDismiss()
            }, 300)
          }}
          style={{
            background: 'none',
            border: 'none',
            color: 'rgba(255,255,255,0.7)',
            cursor: 'pointer',
            fontSize: '16px',
            padding: '0 0 0 8px',
            lineHeight: 1,
          }}
        >
          ✕
        </button>
      </div>

      <style>{`
        @keyframes slideIn {
          from { opacity: 0; transform: translateY(20px) scale(0.95); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes slideOut {
          from { opacity: 1; transform: translateY(0) scale(1); }
          to { opacity: 0; transform: translateY(20px) scale(0.95); }
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
      `}</style>
    </div>
  )
}