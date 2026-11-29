import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Pregnancy Weight Gain Calculator — Track by BMI & Week',
  description: 'Check if your pregnancy weight gain is on track. Enter your pre-pregnancy BMI and current week to see the recommended range based on ACOG guidelines.',
  alternates: { canonical: 'https://neofuture.in/tools/weight-gain' },
  openGraph: {
    url: 'https://neofuture.in/tools/weight-gain',
    title: 'Pregnancy Weight Gain Calculator — NeoFuture',
    description: 'Free pregnancy weight gain tracker. See if your weight gain is healthy based on your pre-pregnancy BMI and gestational week.',
    images: [{ url: 'https://neofuture.in/opengraph-image', width: 1200, height: 630 }],
  },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
