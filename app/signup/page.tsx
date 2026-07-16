'use client'

import { useFormState, useFormStatus } from 'react-dom'
import { signup, type SignupState } from './actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card } from '@/components/ui/card'

const initialState: SignupState = { error: null }

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" disabled={pending} className="w-full">
      {pending ? 'Creating account…' : 'Sign up'}
    </Button>
  )
}

export default function SignupPage() {
  const [state, formAction] = useFormState(signup, initialState)

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-from/10 to-brand-to/10 px-4 py-12">
      <Card className="w-full max-w-sm p-8">
        <h1 className="text-center text-2xl font-semibold text-gray-900">Create your Bambi account</h1>
        <form action={formAction} className="mt-6 flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Email
            <Input type="email" name="email" required />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Password
            <Input type="password" name="password" required minLength={8} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Name
            <Input type="text" name="name" required />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Age
            <Input type="number" name="age" required min={1} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Bio
            <Textarea name="bio" />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Profile photo
            <input
              type="file"
              name="photo"
              accept="image/jpeg,image/png"
              required
              className="text-sm text-gray-600 file:mr-4 file:rounded-full file:border-0 file:bg-gray-100 file:px-4 file:py-2 file:text-sm file:font-medium file:text-gray-700 hover:file:bg-gray-200"
            />
          </label>
          {state.error && <p className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-600">{state.error}</p>}
          <SubmitButton />
        </form>
      </Card>
    </main>
  )
}
