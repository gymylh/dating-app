'use client'

import { useFormState, useFormStatus } from 'react-dom'
import { CITY_NAMES } from '@/lib/cities'
import type { Profile } from '@/types/profile'
import { updateProfile, type EditProfileState } from './actions'

const initialState: EditProfileState = { error: null }

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending}>
      {pending ? 'Saving…' : 'Save changes'}
    </button>
  )
}

export function EditProfileForm({ profile }: { profile: Profile }) {
  const [state, formAction] = useFormState(updateProfile, initialState)

  return (
    <main className="auth-page">
      <h1>Edit your profile</h1>
      <form action={formAction}>
        <label>
          Name
          <input type="text" name="name" defaultValue={profile.name} required />
        </label>
        <label>
          Bio
          <textarea name="bio" defaultValue={profile.bio ?? ''} />
        </label>
        <label>
          City
          <select name="city" defaultValue={profile.city ?? ''}>
            <option value="">Not set</option>
            {CITY_NAMES.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
        </label>
        <label>
          Replace profile photo
          <input type="file" name="photo" accept="image/jpeg,image/png" />
        </label>
        {state.error && <p className="form-error">{state.error}</p>}
        <SubmitButton />
      </form>
    </main>
  )
}
