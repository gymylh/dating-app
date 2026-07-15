'use client'

import { useFormState, useFormStatus } from 'react-dom'
import { signup, type SignupState } from './actions'

const initialState: SignupState = { error: null }

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending}>
      {pending ? 'Creating account…' : 'Sign up'}
    </button>
  )
}

export default function SignupPage() {
  const [state, formAction] = useFormState(signup, initialState)

  return (
    <main className="auth-page">
      <h1>Create your Bambi account</h1>
      <form action={formAction}>
        <label>
          Email
          <input type="email" name="email" required />
        </label>
        <label>
          Password
          <input type="password" name="password" required minLength={8} />
        </label>
        <label>
          Name
          <input type="text" name="name" required />
        </label>
        <label>
          Age
          <input type="number" name="age" required min={1} />
        </label>
        <label>
          Bio
          <textarea name="bio" />
        </label>
        <label>
          Profile photo
          <input type="file" name="photo" accept="image/jpeg,image/png" required />
        </label>
        {state.error && <p className="form-error">{state.error}</p>}
        <SubmitButton />
      </form>
    </main>
  )
}
