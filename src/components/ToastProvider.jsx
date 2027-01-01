import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { motionTransition } from '../utils/motionTokens'

import { ToastContext } from './ToastContext'

function ToastItem({ toast, onDismiss }) {
  const reducedMotion = useReducedMotion() === true
  const [paused, setPaused] = useState(false)
  const Icon = toast.type === 'error'
    ? AlertCircle
    : toast.type === 'success' ? CheckCircle2 : Info

  useEffect(() => {
    if (paused) return undefined
    const timeout = window.setTimeout(() => onDismiss(toast.id), toast.duration)
    return () => window.clearTimeout(timeout)
  }, [onDismiss, paused, toast.duration, toast.id])

  return (
    <motion.div
      className={`toast-item toast-${toast.type}`}
      role={toast.type === 'error' ? 'alert' : 'status'}
      aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
      initial={reducedMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reducedMotion ? undefined : { opacity: 0, y: 6 }}
      transition={motionTransition(reducedMotion, 'enter', 'enter')}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false)
      }}
    >
      <Icon aria-hidden="true" />
      <p className="prose-copy-sm">{toast.message}</p>
      <button type="button" className="toast-dismiss" onClick={() => onDismiss(toast.id)} aria-label="Dismiss notification">
        <X aria-hidden="true" />
      </button>
    </motion.div>
  )
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismissToast = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const showToast = useCallback((message, type = 'info', duration) => {
    if (typeof message !== 'string' || !message.trim()) return
    const safeType = ['success', 'error', 'info'].includes(type) ? type : 'info'
    const toast = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      message: message.trim(),
      type: safeType,
      duration: duration ?? (safeType === 'error' ? 8000 : safeType === 'success' ? 3000 : 4500),
    }

    setToasts((current) => {
      if (current.some((item) => item.type === toast.type && item.message === toast.message)) return current
      return [...current, toast].slice(-3)
    })
  }, [])

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="toast-viewport" role="region" aria-label="Notifications">
        <AnimatePresence initial={false}>
          {toasts.map((toast) => (
            <ToastItem key={toast.id} toast={toast} onDismiss={dismissToast} />
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}
