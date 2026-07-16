'use server'

import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { setAuthCookie } from '@/lib/auth-cookie'

export type SignupState = { error: string | null }

export async function signup(_prevState: SignupState, formData: FormData): Promise<SignupState> {
  const payload = new FormData()
  payload.set('email', formData.get('email') ?? '')
  payload.set('password', formData.get('password') ?? '')
  payload.set('name', formData.get('name') ?? '')
  payload.set('age', formData.get('age') ?? '')
  payload.set('bio', formData.get('bio') ?? '')
  const photo = formData.get('photo')
  if (photo instanceof File && photo.size > 0) payload.set('photo', photo)

  const result = await apiFetch<{ accessToken: string }>('/auth/signup', {
    method: 'POST',
    body: payload,
  })

  if (!result.ok) {
    return { error: result.error }
  }

  setAuthCookie(result.data.accessToken)
  redirect('/profile')
}
