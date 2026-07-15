'use server'

import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { setAuthCookie } from '@/lib/auth-cookie'

export type LoginState = { error: string | null }

export async function login(_prevState: LoginState, formData: FormData): Promise<LoginState> {
  const email = formData.get('email') as string
  const password = formData.get('password') as string

  const result = await apiFetch<{ accessToken: string }>('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })

  if (!result.ok) {
    return { error: result.error }
  }

  setAuthCookie(result.data.accessToken)
  redirect('/profile')
}
