import type { Context, Config } from '@netlify/functions'

const DEFAULT_PASSWORD = 'andmore2024'

export default async (req: Request, _context: Context) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return new Response('Invalid JSON', { status: 400 })
  }

  const password = (body as { password?: string })?.password
  if (!password) {
    return new Response('Password required', { status: 400 })
  }

  const expected = process.env.ADMIN_PASSWORD || DEFAULT_PASSWORD
  if (password !== expected) {
    return new Response('Invalid password', { status: 401 })
  }

  return Response.json({ ok: true })
}

export const config: Config = {
  path: '/api/auth',
}
