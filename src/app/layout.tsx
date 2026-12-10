import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Priority Support Agent',
  description: 'Troubleshooting assistant for Priority ERP support',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="he" dir="rtl">
      <body>{children}</body>
    </html>
  )
}
