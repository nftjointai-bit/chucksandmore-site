import type { Context, Config } from '@netlify/functions'
import { getStore } from '@netlify/blobs'
import { getUser } from '@netlify/identity'

type Track = {
  id: string
  title: string
  artist: string
  url: string
  duration: number
  order: number
}

function sanitize(input: unknown): Track | null {
  if (!input || typeof input !== 'object') return null
  const t = input as Record<string, unknown>
  const id = typeof t.id === 'string' && t.id.trim() ? t.id.trim() : null
  const title = typeof t.title === 'string' ? t.title.trim() : ''
  const artist = typeof t.artist === 'string' ? t.artist.trim() : ''
  const url = typeof t.url === 'string' ? t.url.trim() : ''
  const duration = typeof t.duration === 'number' ? t.duration : 0
  const order = typeof t.order === 'number' ? t.order : 0
  if (!id || !title || !url) return null
  return { id, title, artist, url, duration, order }
}

export default async (req: Request, _context: Context) => {
  const store = getStore('site-content')

  if (req.method === 'GET') {
    const data = await store.get('music-tracks', { type: 'json' }) as { tracks?: Track[] } | null
    const tracks = data?.tracks ?? []
    return Response.json({ tracks })
  }

  if (req.method === 'PUT') {
    const user = await getUser()
    if (!user) return new Response('Unauthorized', { status: 401 })

    let body: unknown
    try {
      body = await req.json()
    } catch {
      return new Response('Invalid JSON', { status: 400 })
    }

    const raw = (body as { tracks?: unknown[] })?.tracks
    if (!Array.isArray(raw)) {
      return new Response('Expected { tracks: [...] }', { status: 400 })
    }
    if (raw.length > 50) {
      return new Response('Too many tracks (max 50)', { status: 400 })
    }

    const tracks: Track[] = []
    const seenIds = new Set<string>()
    for (const item of raw) {
      const clean = sanitize(item)
      if (!clean) return new Response('Invalid track entry', { status: 400 })
      if (seenIds.has(clean.id)) return new Response('Duplicate track id', { status: 400 })
      seenIds.add(clean.id)
      tracks.push(clean)
    }

    await store.setJSON('music-tracks', {
      tracks,
      updatedAt: new Date().toISOString(),
      updatedBy: user.email,
    })
    return Response.json({ ok: true, count: tracks.length })
  }

  return new Response('Method not allowed', { status: 405 })
}

export const config: Config = {
  path: '/api/music',
}
