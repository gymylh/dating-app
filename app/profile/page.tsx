import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { Profile } from '@/types/profile'
import { logout } from './actions'

export default async function ProfilePage() {
  const token = getAuthCookie()

  if (!token) {
    redirect('/login')
  }

  const result = await apiFetch<Profile>('/profiles/me', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  })

  if (!result.ok) {
    redirect('/login')
  }

  const profile = result.data
  const photoUrl = `${process.env.NEXT_PUBLIC_API_URL}/photos/${profile.id}`

  return (
    <main className="profile-page">
      <nav className="page-nav">
        <a href="/discover">Discover</a> · <a href="/matches">Matches</a> · <a href="/messages">Messages</a>
      </nav>
      <img src={photoUrl} alt={`${profile.name}'s profile photo`} />
      <h1>{profile.name}</h1>
      <p>Age: {profile.age}</p>
      <p>{profile.bio}</p>
      {profile.city && <p>City: {profile.city}</p>}
      <a href="/profile/edit">Edit profile</a>
      <form action={logout}>
        <button type="submit">Log out</button>
      </form>
    </main>
  )
}
