'use client'

import { createContext, useCallback, useContext, useRef, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Toast } from './Toast'

const AUTO_DISMISS_MS = 4000

type ToastInput = { icon: LucideIcon; title: string; description?: string; href?: string }
type ToastItem = ToastInput & { id: number }
type ToastContextValue = { push: (toast: ToastInput) => void }

const ToastContext = createContext<ToastContextValue | null>(null)

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const idRef = useRef(0)

  const push = useCallback((toast: ToastInput) => {
    const id = ++idRef.current
    setToasts((current) => [...current, { ...toast, id }])
    setTimeout(() => {
      setToasts((current) => current.filter((t) => t.id !== id))
    }, AUTO_DISMISS_MS)
  }, [])

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-4 z-50 flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <Toast key={t.id} icon={t.icon} title={t.title} description={t.description} href={t.href} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
