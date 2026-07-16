'use client'

import { useState } from 'react'
import { User } from 'lucide-react'
import { cn } from '@/lib/utils'

export function ProfilePhoto({
  src,
  alt,
  className,
}: {
  src: string | null
  alt: string
  className?: string
}) {
  const [failed, setFailed] = useState(false)

  if (!src || failed) {
    return (
      <div className={cn('flex items-center justify-center bg-gray-100 text-gray-300 dark:bg-gray-800 dark:text-gray-600', className)}>
        <User className="h-1/3 w-1/3" strokeWidth={1.5} />
      </div>
    )
  }

  return <img src={src} alt={alt} onError={() => setFailed(true)} className={cn('object-cover', className)} />
}
