import type { Context, Config } from '@netlify/functions'
import { getStore } from '@netlify/blobs'
import { getUser } from '@netlify/identity'

const MAX_BYTES = 15 * 1024 * 1024
const ALLOWED_TYPES = new Set([
  'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/wave',
  'audio/ogg', 'audio/aac', 'audio/mp4', 'audio/webm',
  'audio/flac', 'audio/x-wav',
])

export default async (req: Request, context: Context) => {
  const store = getStore('music-files')
  const id = context.params?.id

  if (req.method === 'GET') {
    if (!id) return new Response('Not found', { status: 404 })
    const result = await store.getWithMetadata(id, { type: 'arrayBuffer' })
    if (!result) return new Response('Not found', { status: 404 })
    const contentType = (result.metadata?.contentType as string) ?? 'audio/mpeg'
    return new Response(result.data as ArrayBuffer, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    })
  }

  if (req.method === 'POST') {
    if (id) return new Response('POST to /api/music-file (no id)', { status: 400 })
    const user = await getUser()
    if (!user) return new Response('Unauthorized', { status: 401 })

    const contentType = (req.headers.get('content-type') ?? '').toLowerCase()
    if (!ALLOWED_TYPES.has(contentType)) {
      return new Response('Unsupported audio type. Accepted: MP3, WAV, OGG, AAC, FLAC, WebM', { status: 415 })
    }
    const buffer = await req.arrayBuffer()
    if (buffer.byteLength === 0) return new Response('Empty upload', { status: 400 })
    if (buffer.byteLength > MAX_BYTES) return new Response('File too large (max 15MB)', { status: 413 })

    const newId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    await store.set(newId, buffer, { metadata: { contentType } })

    return Response.json({ id: newId, url: `/api/music-file/${newId}` })
  }

  return new Response('Method not allowed', { status: 405 })
}

export const config: Config = {
  path: ['/api/music-file', '/api/music-file/:id'],
}
