import { jwtVerify } from 'jose'
import { NextResponse, type NextRequest } from 'next/server'

const PROTECTED_PREFIXES = ['/profile', '/discover', '/matches', '/messages']
const AUTH_COOKIE_NAME = 'bambi_token' // must match lib/auth-cookie.ts

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is not set — refusing to start with an unverifiable auth boundary.')
}
const secret = new TextEncoder().encode(process.env.JWT_SECRET)

export async function middleware(request: NextRequest) {
  const isProtected = PROTECTED_PREFIXES.some((prefix) => request.nextUrl.pathname.startsWith(prefix))

  if (!isProtected) {
    return NextResponse.next()
  }

  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value

  if (!token) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  try {
    await jwtVerify(token, secret)
    return NextResponse.next()
  } catch {
    return NextResponse.redirect(new URL('/login', request.url))
  }
}

export const config = {
  matcher: ['/profile/:path*', '/discover/:path*', '/matches/:path*', '/messages/:path*'],
}
