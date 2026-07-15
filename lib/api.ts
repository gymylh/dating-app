const API_URL = process.env.API_URL ?? 'http://localhost:3001'

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string }

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  const response = await fetch(`${API_URL}${path}`, init)
  const body = await response.json().catch(() => null)

  if (!response.ok) {
    const message =
      body && typeof body.message === 'string'
        ? body.message
        : Array.isArray(body?.message)
          ? body.message.join(' ')
          : 'Something went wrong. Please try again.'
    return { ok: false, error: message }
  }

  return { ok: true, data: body as T }
}
