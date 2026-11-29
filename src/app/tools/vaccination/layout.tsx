import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Baby Vaccination Schedule India — NIP Immunisation Tracker',
  description: "Track your baby's vaccination schedule as per India's National Immunisation Programme (NIP). Enter your baby's birth date to get due dates for every vaccine.",
  alternates: { canonical: 'https://neofuture.in/tools/vaccination' },
  openGraph: {
    url: 'https://neofuture.in/tools/vaccination',
    title: 'Baby Vaccination Schedule India — NeoFuture',
    description: "Free NIP vaccination tracker. Enter your baby's birth date and get the full immunisation schedule with due dates.",
    images: [{ url: 'https://neofuture.in/opengraph-image', width: 1200, height: 630 }],
  },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
