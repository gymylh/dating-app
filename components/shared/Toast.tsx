import Link from 'next/link'
import type { LucideIcon } from 'lucide-react'

export function Toast({
  icon: Icon,
  title,
  description,
  href,
}: {
  icon: LucideIcon
  title: string
  description?: string
  href?: string
}) {
  const content = (
    <div className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-soft dark:border-gray-800 dark:bg-gray-900">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
      <div className="min-w-0 flex-1 text-left">
        <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{title}</p>
        {description && <p className="truncate text-sm text-gray-500 dark:text-gray-400">{description}</p>}
      </div>
    </div>
  )

  if (href) {
    return (
      <Link href={href} className="block w-full max-w-sm">
        {content}
      </Link>
    )
  }

  return content
}
