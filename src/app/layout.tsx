"use client"

import { ReactNode, useMemo } from "react"
import {
  ConnectionProvider,
  WalletProvider,
} from "@solana/wallet-adapter-react"
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui"
import { PhantomWalletAdapter } from "@solana/wallet-adapter-wallets"
import { clusterApiUrl } from "@solana/web3.js"

import "./globals.css"

// Import wallet adapter UI styles
import "@solana/wallet-adapter-react-ui/styles.css"

export default function RootLayout({ children }: { children: ReactNode }) {
  const endpoint = useMemo(
    () => clusterApiUrl("mainnet-beta"),
    []
  )

  const wallets = useMemo(
    () => [new PhantomWalletAdapter()],
    []
  )

  return (
    <html lang="en">
      <body>
        <ConnectionProvider endpoint={endpoint}>
          <WalletProvider wallets={wallets} autoConnect>
            <WalletModalProvider>{children}</WalletModalProvider>
          </WalletProvider>
        </ConnectionProvider>
      </body>
    </html>
  )
}
