import { redirect } from 'next/navigation'
import Link from 'next/link'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { Profile } from '@/types/profile'
import { logout } from './actions'
import { AppShell } from '@/components/shared/AppShell'
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar'
import { Card } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export default async function ProfilePage() {
  const token = getAuthCookie()

  if (!token) {
    redirect('/login')
  }

  const result = await apiFetch<Profile>('/profiles/me', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  })

  if (!result.ok) {
    redirect('/login')
  }

  const profile = result.data
  const photoUrl = `${process.env.NEXT_PUBLIC_API_URL}/photos/${profile.id}`

  return (
    <AppShell>
      <Card className="flex flex-col items-center gap-2 p-8 text-center">
        <Avatar className="h-28 w-28">
          <AvatarImage src={photoUrl} alt={`${profile.name}'s profile photo`} />
          <AvatarFallback>{profile.name.charAt(0)}</AvatarFallback>
        </Avatar>
        <h1 className="mt-2 text-xl font-semibold text-gray-900 dark:text-gray-100">{profile.name}</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">Age {profile.age}</p>
        {profile.bio && <p className="text-sm text-gray-600 dark:text-gray-400">{profile.bio}</p>}
        {profile.city && <p className="text-sm text-gray-500 dark:text-gray-400">{profile.city}</p>}
        <div className="mt-6 flex w-full flex-col gap-2">
          <Link href="/profile/edit" className={cn(buttonVariants({ variant: 'outline' }), 'w-full')}>
            Edit profile
          </Link>
          <form action={logout}>
            <Button type="submit" variant="ghost" className="w-full">
              Log out
            </Button>
          </form>
        </div>
      </Card>
    </AppShell>
  )
}
