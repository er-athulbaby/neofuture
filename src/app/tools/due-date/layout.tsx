import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Pregnancy Due Date Calculator — LMP, Conception & IVF',
  description: 'Calculate your estimated due date using last menstrual period (LMP), conception date, or IVF transfer date. Get gestational age and trimester information instantly.',
  alternates: { canonical: 'https://neofuture.in/tools/due-date' },
  openGraph: {
    url: 'https://neofuture.in/tools/due-date',
    title: 'Pregnancy Due Date Calculator — NeoFuture',
    description: 'Free online due date calculator. Enter LMP, conception date or IVF transfer date to get your estimated due date, gestational age and trimester.',
    images: [{ url: 'https://neofuture.in/opengraph-image', width: 1200, height: 630 }],
  },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
