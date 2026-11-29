import type { Metadata } from 'next'
import { getSiteConfig } from '@/lib/settings'
import { query } from '@/lib/db'
import type { Product } from '@/types'
import HomepageClient from './HomepageClient'

export const metadata: Metadata = {
  alternates: { canonical: 'https://neofuture.in' },
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ quiz?: string }>
}) {
  const [params, config, featured] = await Promise.all([
    searchParams,
    getSiteConfig(),
    query<Product>(
      `SELECT p.*, c.name as category_name,
        COALESCE(AVG(r.rating),0)::numeric(3,1) as avg_rating,
        COUNT(r.id)::int as review_count
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN product_reviews r ON r.product_id = p.id
       WHERE p.is_featured = true AND p.is_active = true
       GROUP BY p.id, c.name
       ORDER BY p.created_at DESC LIMIT 6`,
      []
    ).catch(() => []),
  ])

  const orgJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'NeoFuture',
    url: 'https://neofuture.in',
    logo: 'https://neofuture.in/logo.png',
    sameAs: [],
    contactPoint: { '@type': 'ContactPoint', contactType: 'customer service', availableLanguage: ['English', 'Hindi'] },
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }} />
      <HomepageClient
        config={config}
        featured={featured}
        autoOpenQuiz={params.quiz === '1'}
      />
    </>
  )
}
