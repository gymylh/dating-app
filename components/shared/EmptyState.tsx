import type { LucideIcon } from 'lucide-react'

export function EmptyState({
  icon: Icon,
  message,
  action,
}: {
  icon: LucideIcon
  message: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center text-gray-500 dark:text-gray-400">
      <Icon className="h-10 w-10 text-gray-300 dark:text-gray-700" />
      <p className="max-w-xs text-sm">{message}</p>
      {action}
    </div>
  )
}
