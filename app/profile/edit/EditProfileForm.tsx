'use client'

import { useFormState, useFormStatus } from 'react-dom'
import { CITY_NAMES } from '@/lib/cities'
import type { Profile } from '@/types/profile'
import { updateProfile, type EditProfileState } from './actions'
import { AppShell } from '@/components/shared/AppShell'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'

const initialState: EditProfileState = { error: null }

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" disabled={pending} className="w-full">
      {pending ? 'Saving…' : 'Save changes'}
    </Button>
  )
}

export function EditProfileForm({ profile }: { profile: Profile }) {
  const [state, formAction] = useFormState(updateProfile, initialState)

  return (
    <AppShell>
      <Card className="p-8">
        <h1 className="text-center text-2xl font-semibold text-gray-900 dark:text-gray-100">Edit your profile</h1>
        <form action={formAction} className="mt-6 flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700 dark:text-gray-300">
            Name
            <Input type="text" name="name" defaultValue={profile.name} required />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700 dark:text-gray-300">
            Bio
            <Textarea name="bio" defaultValue={profile.bio ?? ''} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700 dark:text-gray-300">
            City
            <Select name="city" defaultValue={profile.city ?? ''}>
              <option value="">Not set</option>
              {CITY_NAMES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700 dark:text-gray-300">
            Replace profile photo
            <input
              type="file"
              name="photo"
              accept="image/jpeg,image/png"
              className="text-sm text-gray-600 file:mr-4 file:rounded-full file:border-0 file:bg-gray-100 file:px-4 file:py-2 file:text-sm file:font-medium file:text-gray-700 hover:file:bg-gray-200 dark:text-gray-400 dark:file:bg-gray-800 dark:file:text-gray-300 dark:hover:file:bg-gray-700"
            />
          </label>
          {state.error && <p className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-600 dark:bg-red-950/40 dark:text-red-400">{state.error}</p>}
          <SubmitButton />
        </form>
      </Card>
    </AppShell>
  )
}
