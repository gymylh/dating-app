'use client'

import Link from 'next/link'
import { useFormState, useFormStatus } from 'react-dom'
import { login, type LoginState } from './actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { ThemeToggle } from '@/components/shared/ThemeToggle'

const initialState: LoginState = { error: null }

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" disabled={pending} className="w-full">
      {pending ? 'Logging in…' : 'Log in'}
    </Button>
  )
}

export default function LoginPage() {
  const [state, formAction] = useFormState(login, initialState)

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-from/10 to-brand-to/10 px-4 dark:from-brand-from/5 dark:to-brand-to/5">
      <div className="fixed right-4 top-4 z-50 rounded-full bg-white/90 shadow-soft dark:bg-gray-900/90">
        <ThemeToggle />
      </div>
      <Card className="w-full max-w-sm p-8">
        <h1 className="text-center text-2xl font-semibold text-gray-900 dark:text-gray-100">Log in to Bambi</h1>
        <form action={formAction} className="mt-6 flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700 dark:text-gray-300">
            Email
            <Input type="email" name="email" required />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700 dark:text-gray-300">
            Password
            <Input type="password" name="password" required />
          </label>
          {state.error && <p className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-600 dark:bg-red-950/40 dark:text-red-400">{state.error}</p>}
          <SubmitButton />
        </form>
        <p className="mt-6 text-center text-sm text-gray-500 dark:text-gray-400">
          No account?{' '}
          <Link href="/signup" className="font-medium text-brand">
            Sign up
          </Link>
        </p>
      </Card>
    </main>
  )
}
