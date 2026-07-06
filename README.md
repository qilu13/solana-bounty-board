# ⚡ Solana Bounty Board

> **On-chain Solana Portfolio & Bounty Dashboard**
>
> Connect your Phantom wallet, view your SOL & SPL token balances, browse
> recent transactions, and discover live crypto bounties from Superteam Earn —
> all from a single dashboard.

---

## 🎯 What It Does

| Feature | Description |
|---------|-------------|
| 👛 **Wallet Connect** | Connect via Phantom wallet (Solana mainnet) |
| 💰 **Portfolio View** | Real-time SOL balance + all SPL tokens (USDC, USDT, etc.) |
| 📜 **Tx History** | Last 10 on-chain transactions with amounts & status |
| 📋 **Bounty Board** | Live Superteam Earn listings — reward amounts, deadlines, competition count |
| 🔗 **Solscan Links** | One-click to view any transaction on Solscan |

---

## 🛠️ Tech Stack

- **Framework:** Next.js 14 (React 18)
- **Blockchain:** Solana Web3.js + SPL Token
- **Wallet:** Solana Wallet Adapter (Phantom)
- **RPC:** Solana Mainnet-Beta public endpoint
- **Data:** Superteam Earn public API

---

## 🚀 Deploy & Run

### Prerequisites

- Node.js 18+
- Phantom wallet browser extension

### Install

```bash
npm install
```

### Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Build static site

```bash
npm run build
# Output in /out folder — deploy anywhere (Vercel, Netlify, Cloudflare Pages)
```

---

## 📸 Demo

1. Click "Connect Wallet" → Phantom pops up → Connect
2. Dashboard shows your SOL balance, SPL tokens, recent transactions
3. Bounties panel fetches live listings from Superteam Earn
4. Click any bounty to view details and submit

---

## 👤 Author

- GitHub: [@qilu13](https://github.com/qilu13)
- Solana: `6AQ5hLXruF9FAnyDrTvBKwfrtouh52WCGer62U6HT3bL`

---

## 📄 License

MIT — built for the Superteam Nepal Mini Hack 2026.
