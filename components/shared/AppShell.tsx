import { cn } from '@/lib/utils'
import { BottomNav } from './BottomNav'

export function AppShell({
  children,
  withNav = true,
}: {
  children: React.ReactNode
  withNav?: boolean
}) {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <div className={cn('mx-auto flex w-full max-w-md flex-1 flex-col px-4 pt-6', withNav ? 'pb-28' : 'pb-6')}>
        {children}
      </div>
      {withNav && <BottomNav />}
    </div>
  )
}
