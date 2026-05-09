import type { Context, Config } from '@netlify/functions'
import { getStore } from '@netlify/blobs'

const DEFAULT_PASSWORD = 'andmore2024'

function isAuthorized(req: Request): boolean {
  const key = req.headers.get('x-admin-key') || ''
  const expected = process.env.ADMIN_PASSWORD || DEFAULT_PASSWORD
  return key === expected
}

const MAX_BYTES = 5 * 1024 * 1024
const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'])

export default async (req: Request, context: Context) => {
  const store = getStore('product-images')
  const id = context.params?.id

  if (req.method === 'GET') {
    if (!id) return new Response('Not found', { status: 404 })
    const result = await store.getWithMetadata(id, { type: 'arrayBuffer' })
    if (!result) return new Response('Not found', { status: 404 })
    const contentType = (result.metadata?.contentType as string) ?? 'application/octet-stream'
    return new Response(result.data as ArrayBuffer, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    })
  }

  if (req.method === 'POST') {
    if (id) return new Response('POST to /api/product-image (no id)', { status: 400 })
    if (!isAuthorized(req)) return new Response('Unauthorized', { status: 401 })

    const contentType = (req.headers.get('content-type') ?? '').toLowerCase()
    if (!ALLOWED_TYPES.has(contentType)) {
      return new Response('Unsupported image type', { status: 415 })
    }
    const buffer = await req.arrayBuffer()
    if (buffer.byteLength === 0) return new Response('Empty upload', { status: 400 })
    if (buffer.byteLength > MAX_BYTES) return new Response('Image too large (max 5MB)', { status: 413 })

    const newId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    await store.set(newId, buffer, { metadata: { contentType } })

    return Response.json({ id: newId, url: `/api/product-image/${newId}` })
  }

  return new Response('Method not allowed', { status: 405 })
}

export const config: Config = {
  path: ['/api/product-image', '/api/product-image/:id'],
}
