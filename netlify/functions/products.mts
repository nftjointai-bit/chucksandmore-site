import type { Context, Config } from '@netlify/functions'
import { getStore } from '@netlify/blobs'

const DEFAULT_PASSWORD = 'andmore2024'

function isAuthorized(req: Request): boolean {
  const key = req.headers.get('x-admin-key') || ''
  const expected = process.env.ADMIN_PASSWORD || DEFAULT_PASSWORD
  return key === expected
}

type Product = {
  id: string
  name: string
  category: string
  price: string
  image: string
  tag: string
  available: boolean
}

const DEFAULT_PRODUCTS: Product[] = [
  { id: 'seed-1', name: 'Heritage Tee',      category: 'Heavy Cotton · 6 Cols',  price: '$48',  image: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=500&q=80', tag: 'Embroiderable', available: true },
  { id: 'seed-2', name: 'Studio Workpant',   category: 'Selvedge · Indigo',      price: '$184', image: 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=500&q=80', tag: 'New',           available: true },
  { id: 'seed-3', name: 'Atelier 6-Panel',   category: 'Twill · Unstructured',   price: '$36',  image: 'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=500&q=80', tag: 'Embroiderable', available: true },
  { id: 'seed-4', name: 'Heirloom Overcoat', category: 'Wool / Cashmere',        price: '$420', image: 'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=500&q=80', tag: '',              available: true },
  { id: 'seed-5', name: 'Loop-back Crew',    category: 'French Terry',           price: '$96',  image: 'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?w=500&q=80', tag: 'Embroiderable', available: true },
  { id: 'seed-6', name: 'Painter Overshirt', category: 'Hemp Canvas · Bone',     price: '$148', image: 'https://images.unsplash.com/photo-1551488831-00ddcb6c6bd3?w=500&q=80', tag: 'Last Pieces',   available: true },
  { id: 'seed-7', name: 'Studio Tote',       category: 'Waxed Canvas',           price: '$72',  image: 'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=500&q=80', tag: '',              available: true },
  { id: 'seed-8', name: 'Linen Camp Shirt',  category: 'Garment-dyed Sage',      price: '$118', image: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=500&q=80', tag: 'Embroiderable', available: true },
]

const ALLOWED_TAGS = new Set(['', 'Embroiderable', 'New', 'Last Pieces'])

function sanitize(input: unknown): Product | null {
  if (!input || typeof input !== 'object') return null
  const p = input as Record<string, unknown>
  const id       = typeof p.id === 'string' && p.id.trim() ? p.id.trim() : null
  const name     = typeof p.name === 'string' ? p.name.trim() : ''
  const category = typeof p.category === 'string' ? p.category.trim() : ''
  const price    = typeof p.price === 'string' ? p.price.trim() : ''
  const image    = typeof p.image === 'string' ? p.image.trim() : ''
  const rawTag   = typeof p.tag === 'string' ? p.tag.trim() : ''
  const tag      = ALLOWED_TAGS.has(rawTag) ? rawTag : ''
  const available = p.available !== false
  if (!id || !name) return null
  return { id, name, category, price, image, tag, available }
}

export default async (req: Request, _context: Context) => {
  const store = getStore('site-content')

  if (req.method === 'GET') {
    const data = await store.get('products', { type: 'json' }) as { products?: Product[] } | null
    const products = data?.products ?? DEFAULT_PRODUCTS
    return Response.json({ products })
  }

  if (req.method === 'PUT') {
    if (!isAuthorized(req)) return new Response('Unauthorized', { status: 401 })

    let body: unknown
    try {
      body = await req.json()
    } catch {
      return new Response('Invalid JSON', { status: 400 })
    }

    const raw = (body as { products?: unknown[] })?.products
    if (!Array.isArray(raw)) {
      return new Response('Expected { products: [...] }', { status: 400 })
    }
    if (raw.length > 200) {
      return new Response('Too many products (max 200)', { status: 400 })
    }

    const products: Product[] = []
    const seenIds = new Set<string>()
    for (const item of raw) {
      const clean = sanitize(item)
      if (!clean) return new Response('Invalid product entry', { status: 400 })
      if (seenIds.has(clean.id)) return new Response('Duplicate product id', { status: 400 })
      seenIds.add(clean.id)
      products.push(clean)
    }

    await store.setJSON('products', {
      products,
      updatedAt: new Date().toISOString(),
      updatedBy: 'admin',
    })
    return Response.json({ ok: true, count: products.length })
  }

  return new Response('Method not allowed', { status: 405 })
}

export const config: Config = {
  path: '/api/products',
}
