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

  const payload = new FormData()
  payload.set('name', formData.get('name') ?? '')
  payload.set('bio', formData.get('bio') ?? '')

  const city = formData.get('city')
  if (typeof city === 'string' && city.length > 0) {
    payload.set('city', city)
  }

  const photo = formData.get('photo')
  if (photo instanceof File && photo.size > 0) {
    payload.set('photo', photo)
  }

  const result = await apiFetch('/profiles/me', {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
    body: payload,
  })

  if (!result.ok) {
    return { error: result.error }
  }

  revalidatePath('/profile')
  redirect('/profile')
}
