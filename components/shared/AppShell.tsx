import { cn } from '@/lib/utils'
import { BottomNav } from './BottomNav'
import { NotificationWatcher } from './NotificationWatcher'
import { ThemeToggle } from './ThemeToggle'

export function AppShell({
  children,
  withNav = true,
  withHeader = true,
}: {
  children: React.ReactNode
  withNav?: boolean
  withHeader?: boolean
}) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-white dark:bg-gray-950">
      <NotificationWatcher />
      <div className={cn('mx-auto flex w-full max-w-md flex-1 flex-col overflow-y-auto px-4 pt-6', withNav ? 'pb-28' : 'pb-6')}>
        {withHeader && (
          <div className="mb-4 flex items-center justify-between">
            <span className="text-lg font-semibold text-gray-900 dark:text-gray-100">Bambi</span>
            <ThemeToggle />
          </div>
        )}
        {children}
      </div>
      {withNav && <BottomNav />}
    </div>
  )
}
