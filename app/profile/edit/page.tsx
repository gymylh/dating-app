import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { Profile } from '@/types/profile'
import { EditProfileForm } from './EditProfileForm'

export default async function EditProfilePage() {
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

  return <EditProfileForm profile={result.data} />
}
