import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Baby Growth Chart — WHO Standards Weight, Height & Head Circumference',
  description: "Plot your baby's weight, height and head circumference against WHO growth standards. See percentile rankings and track development milestones.",
  alternates: { canonical: 'https://neofuture.in/tools/growth-chart' },
  openGraph: {
    url: 'https://neofuture.in/tools/growth-chart',
    title: 'Baby Growth Chart — NeoFuture',
    description: "Free baby growth tracker using WHO standards. Plot weight, height and head circumference percentiles.",
    images: [{ url: 'https://neofuture.in/opengraph-image', width: 1200, height: 630 }],
  },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
