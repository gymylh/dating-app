const API_URL = process.env.API_URL ?? 'http://localhost:3001'

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string; status?: number }

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, init)
  } catch {
    return { ok: false, error: 'Something went wrong. Please try again.' }
  }

  const body = await response.json().catch(() => null)

  if (!response.ok) {
    const message =
      body && typeof body.message === 'string'
        ? body.message
        : Array.isArray(body?.message)
          ? body.message.join(' ')
          : 'Something went wrong. Please try again.'
    return { ok: false, error: message, status: response.status }
  }

  return { ok: true, data: body as T }
}
