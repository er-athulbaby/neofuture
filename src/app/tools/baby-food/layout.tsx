import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Baby Food Chart — Age-wise Indian Weaning Guide (6 months–2 years)',
  description: 'Age-appropriate Indian foods for your baby from 6 months to 2 years. Includes allergen warnings, foods to avoid, and stage-by-stage weaning guidance.',
  alternates: { canonical: 'https://neofuture.in/tools/baby-food' },
  openGraph: {
    url: 'https://neofuture.in/tools/baby-food',
    title: 'Baby Food Chart India — NeoFuture',
    description: 'Free Indian baby food guide. Age-wise weaning chart from 6 months to 2 years with allergen warnings.',
    images: [{ url: 'https://neofuture.in/opengraph-image', width: 1200, height: 630 }],
  },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
