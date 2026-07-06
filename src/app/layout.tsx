"use client"

import { ReactNode, useMemo } from "react"

// Dynamic import to avoid SSR + React type conflicts in Next.js 14
import dynamic from "next/dynamic"

// Wallet providers loaded client-only (they need browser APIs)
const WalletProviders = dynamic(
  () => import("./wallet-providers"),
  { ssr: false }
)

import "./globals.css"

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <WalletProviders>{children}</WalletProviders>
      </body>
    </html>
  )
}
