import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'NeoPulse Rewards — Earn & Redeem Wellness Points',
  description: 'Earn NeoPulse points on every purchase and consultation at NeoFuture. Redeem points for discounts on products and telemedicine. 10 pts = ₹1.',
  alternates: { canonical: 'https://neofuture.in/neopulse' },
  openGraph: {
    url: 'https://neofuture.in/neopulse',
    title: 'NeoPulse Rewards — NeoFuture',
    description: 'Earn wellness points on every order and consultation. Redeem for instant discounts.',
    images: [{ url: 'https://neofuture.in/opengraph-image', width: 1200, height: 630 }],
  },
}

export default function NeopulseLayout({ children }: { children: React.ReactNode }) {
  return children
}
