'use server'

import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { setAuthCookie } from '@/lib/auth-cookie'

export type SignupState = { error: string | null }

export async function signup(_prevState: SignupState, formData: FormData): Promise<SignupState> {
  const result = await apiFetch<{ accessToken: string }>('/auth/signup', {
    method: 'POST',
    body: formData,
  })

  if (!result.ok) {
    return { error: result.error }
  }

  setAuthCookie(result.data.accessToken)
  redirect('/profile')
}
