'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'

export type EditProfileState = { error: string | null }

export async function updateProfile(_prevState: EditProfileState, formData: FormData): Promise<EditProfileState> {
  const token = getAuthCookie()

  if (!token) {
    redirect('/login')
  }

  const result = await apiFetch('/profiles/me', {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  })

  if (!result.ok) {
    return { error: result.error }
  }

  revalidatePath('/profile')
  redirect('/profile')
}
