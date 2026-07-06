"use client"

import { useEffect, useState, useCallback } from "react"
import { useWallet } from "@solana/wallet-adapter-react"
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui"
import { Connection, LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js"
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddress } from "@solana/spl-token"

// ============================================================
// Types
// ============================================================

interface TokenBalance {
  mint: string
  symbol: string
  amount: number
  decimals: number
  usdValue: number | null
}

interface Transaction {
  signature: string
  blockTime: number | null
  type: string
  amount: number
  status: "Success" | "Failed"
}

interface BountyListing {
  title: string
  reward: number
  token: string
  deadline: string
  submissions: number
  sponsor: string
  url: string
}

// ============================================================
// Constants
// ============================================================

const SOLANA_RPC = "https://api.mainnet-beta.solana.com"

// Known SPL token mints -> symbol mapping
const KNOWN_TOKENS: Record<string, { symbol: string; decimals: number }> = {
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: { symbol: "USDC", decimals: 6 },
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: { symbol: "USDT", decimals: 6 },
  So11111111111111111111111111111111111111112: { symbol: "SOL", decimals: 9 },
  De2ymxpUocCnxQzGjzUjKyB6eN2LyLWq1GmR2WrL5q9r: { symbol: "USDG", decimals: 6 },
  mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So: { symbol: "mSOL", decimals: 9 },
  jupSoLaHXQiZZTSfEWMTRRgpnyFm8f6sZdosWBjx93v: { symbol: "JupSOL", decimals: 9 },
  J1toso1uCk3RLmjorhTtrVwz9j7X8Ncr4cHCqzqN8CJr: { symbol: "jitoSOL", decimals: 9 },
}

// ============================================================
// Main Component
// ============================================================

export default function Home() {
  const { publicKey, connected } = useWallet()
  const connection = new Connection(SOLANA_RPC, "confirmed")

  const [solBalance, setSolBalance] = useState<number | null>(null)
  const [tokens, setTokens] = useState<TokenBalance[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [bounties, setBounties] = useState<BountyListing[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  // ----------------------------------------------------------
  // Fetch on-chain data
  // ----------------------------------------------------------

  const fetchData = useCallback(async () => {
    if (!publicKey) return

    setLoading(true)
    setError("")

    try {
      // --- SOL balance ---
      const bal = await connection.getBalance(publicKey)
      setSolBalance(bal / LAMPORTS_PER_SOL)

      // --- Recent transactions ---
      const sigs = await connection.getSignaturesForAddress(publicKey, {
        limit: 10,
      })
      const txList: Transaction[] = []
      for (const sig of sigs.slice(0, 5)) {
        try {
          const tx = await connection.getParsedTransaction(sig.signature, {
            maxSupportedTransactionVersion: 0,
          })
          const meta = tx?.meta
          const status = meta?.err ? "Failed" : "Success"
          const postBal =
            (meta?.postBalances?.[0] ?? 0) / LAMPORTS_PER_SOL
          const preBal =
            (meta?.preBalances?.[0] ?? 0) / LAMPORTS_PER_SOL
          const diff = Math.abs(postBal - preBal)
          const type =
            postBal > preBal ? "Receive" : postBal < preBal ? "Send" : "Other"

          txList.push({
            signature: sig.signature,
            blockTime: sig.blockTime,
            type,
            amount: diff,
            status: status as "Success" | "Failed",
          })
        } catch {
          // skip unparseable txs
        }
      }
      setTransactions(txList)

      // --- SPL token balances ---
      const tokenAccounts = await connection.getParsedTokenAccountsByOwner(
        publicKey,
        { programId: TOKEN_PROGRAM_ID }
      )
      const tokenList: TokenBalance[] = []
      for (const { account } of tokenAccounts.value) {
        const info = account.data.parsed.info
        const mint: string = info.mint
        const rawAmount = Number(info.tokenAmount.amount)
        const decimals = info.tokenAmount.decimals
        const amount = rawAmount / 10 ** decimals

        if (amount > 0) {
          const known = KNOWN_TOKENS[mint]
          tokenList.push({
            mint,
            symbol: known?.symbol ?? `${mint.slice(0, 4)}...${mint.slice(-4)}`,
            amount,
            decimals,
            usdValue: null, // would need price oracle
          })
        }
      }
      setTokens(tokenList)
    } catch (e: any) {
      setError(e?.message ?? "Failed to fetch on-chain data")
    } finally {
      setLoading(false)
    }
  }, [publicKey, connection])

  // ----------------------------------------------------------
  // Fetch Superteam Earn bounties
  // ----------------------------------------------------------

  const fetchBounties = useCallback(async () => {
    try {
      const resp = await fetch(
        "https://earn.superteam.fun/api/listings?take=20&status=open"
      )
      const data = await resp.json()
      if (Array.isArray(data)) {
        const mapped: BountyListing[] = data
          .filter((b: any) => b.status === "OPEN" && b.agentAccess !== "AGENT_ONLY")
          .slice(0, 8)
          .map((b: any) => ({
            title: b.title ?? "",
            reward: b.rewardAmount ?? 0,
            token: b.token ?? "USDC",
            deadline: b.deadline?.slice(0, 10) ?? "",
            submissions: b._count?.Submission ?? 0,
            sponsor: b.sponsor?.name ?? "",
            url: `https://earn.superteam.fun/listing/${b.slug ?? ""}`,
          }))
        setBounties(mapped)
      }
    } catch {
      // silent - bounties are a nice-to-have
    }
  }, [])

  useEffect(() => {
    if (connected) fetchData()
  }, [connected, fetchData])

  useEffect(() => {
    fetchBounties()
  }, [fetchBounties])

  // ----------------------------------------------------------
  // Render helpers
  // ----------------------------------------------------------

  const shortenAddr = (addr: string) =>
    `${addr.slice(0, 4)}...${addr.slice(-4)}`

  const timeAgo = (blockTime: number | null) => {
    if (!blockTime) return ""
    const diff = Date.now() / 1000 - blockTime
    if (diff < 60) return `${Math.floor(diff)}s ago`
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
    return `${Math.floor(diff / 86400)}d ago`
  }

  const daysLeft = (deadline: string) => {
    if (!deadline) return ""
    const diff =
      (new Date(deadline).getTime() - Date.now()) / (1000 * 3600 * 24)
    return diff <= 0 ? "Closed" : `${Math.ceil(diff)}d left`
  }

  // ----------------------------------------------------------
  // UI
  // ----------------------------------------------------------

  return (
    <main style={styles.container}>
      {/* ---- Header ---- */}
      <header style={styles.header}>
        <div style={styles.logo}>
          <span style={styles.logoIcon}>⚡</span>
          <h1 style={styles.title}>Solana Bounty Board</h1>
        </div>
        <WalletMultiButton style={styles.walletBtn} />
      </header>

      {!connected && (
        <section style={styles.hero}>
          <h2 style={styles.heroTitle}>
            Connect your wallet to view your Solana portfolio
          </h2>
          <p style={styles.heroSub}>
            Track SOL, SPL tokens, and discover crypto bounties — all from one
            dashboard.
          </p>
          <div style={styles.featureRow}>
            <div style={styles.featureCard}>
              <div style={styles.featureIcon}>🔍</div>
              <h3>Portfolio View</h3>
              <p>See your SOL, USDC, USDT and all SPL tokens in real-time</p>
            </div>
            <div style={styles.featureCard}>
              <div style={styles.featureIcon}>📋</div>
              <h3>Bounty Board</h3>
              <p>Browse live Superteam Earn bounties paid in USDC/SOL</p>
            </div>
            <div style={styles.featureCard}>
              <div style={styles.featureIcon}>📜</div>
              <h3>Tx History</h3>
              <p>Recent on-chain transactions at a glance</p>
            </div>
          </div>
        </section>
      )}

      {/* ---- Dashboard (visible when connected) ---- */}
      {connected && publicKey && (
        <section style={styles.dashboard}>
          {/* Wallet Info Card */}
          <div style={styles.card}>
            <div style={styles.cardHeader}>
              <h2>👛 Wallet</h2>
              <span style={styles.badge}>{shortenAddr(publicKey.toBase58())}</span>
            </div>
            {loading ? (
              <p style={styles.loading}>Loading on-chain data...</p>
            ) : error ? (
              <p style={styles.errorText}>{error}</p>
            ) : (
              <>
                <div style={styles.balanceRow}>
                  <span style={styles.balanceLabel}>SOL Balance</span>
                  <span style={styles.balanceValue}>
                    ◎ {solBalance?.toFixed(4) ?? "—"}
                  </span>
                </div>
                {tokens.length > 0 && (
                  <div style={styles.tokenSection}>
                    <h3 style={styles.sectionTitle}>SPL Tokens</h3>
                    {tokens.map((t) => (
                      <div key={t.mint} style={styles.tokenRow}>
                        <span>{t.symbol}</span>
                        <span style={styles.tokenAmt}>
                          {t.amount.toLocaleString(undefined, {
                            maximumFractionDigits: 4,
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
            <button onClick={fetchData} style={styles.refreshBtn} disabled={loading}>
              {loading ? "⏳ Loading..." : "🔄 Refresh"}
            </button>
          </div>

          {/* Transactions Card */}
          <div style={styles.card}>
            <div style={styles.cardHeader}>
              <h2>📜 Recent Transactions</h2>
            </div>
            {transactions.length === 0 && !loading && (
              <p style={styles.emptyText}>No recent transactions found.</p>
            )}
            {transactions.map((tx) => (
              <div key={tx.signature} style={styles.txRow}>
                <div>
                  <span
                    style={{
                      ...styles.txType,
                      color: tx.type === "Receive" ? "#10b981" : tx.type === "Send" ? "#f43f5e" : "#94a3b8",
                    }}
                  >
                    {tx.type === "Receive" ? "↓" : tx.type === "Send" ? "↑" : "•"}{" "}
                    {tx.type}
                  </span>
                  <span style={styles.txTime}>{timeAgo(tx.blockTime)}</span>
                </div>
                <div style={styles.txRight}>
                  <span style={styles.txAmount}>
                    {tx.amount > 0 ? `◎ ${tx.amount.toFixed(4)}` : ""}
                  </span>
                  <a
                    href={`https://solscan.io/tx/${tx.signature}`}
                    target="_blank"
                    rel="noreferrer"
                    style={styles.txLink}
                  >
                    {shortenAddr(tx.signature)}
                  </a>
                </div>
              </div>
            ))}
          </div>

          {/* Bounties Card */}
          <div style={styles.card}>
            <div style={styles.cardHeader}>
              <h2>💰 Open Bounties</h2>
              <span style={styles.badge}>Superteam Earn</span>
            </div>
            {bounties.length === 0 && (
              <p style={styles.emptyText}>No bounties loaded.</p>
            )}
            {bounties.map((b, i) => (
              <a
                key={i}
                href={b.url}
                target="_blank"
                rel="noreferrer"
                style={styles.bountyRow}
              >
                <div style={styles.bountyLeft}>
                  <span style={styles.bountyTitle}>{b.title}</span>
                  <span style={styles.bountySponsor}>{b.sponsor}</span>
                </div>
                <div style={styles.bountyRight}>
                  <span style={styles.bountyReward}>
                    {b.reward.toLocaleString()} {b.token}
                  </span>
                  <span style={styles.bountyMeta}>
                    {b.submissions} subs · {daysLeft(b.deadline)}
                  </span>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* ---- Footer ---- */}
      <footer style={styles.footer}>
        <p>
          Built on Solana · Data from the Solana blockchain &amp; Superteam Earn
        </p>
        <p>
          <a
            href="https://github.com/qilu13/solana-bounty-board"
            style={styles.footerLink}
          >
            View on GitHub
          </a>
        </p>
      </footer>
    </main>
  )
}

// ============================================================
// Inline Styles (no CSS framework needed)
// ============================================================

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: "100vh",
    background: "linear-gradient(135deg, #0a0a1a 0%, #1a0a2e 50%, #0a1628 100%)",
    color: "#e2e8f0",
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "20px 40px",
    borderBottom: "1px solid rgba(153, 69, 255, 0.2)",
    background: "rgba(10, 10, 26, 0.8)",
    backdropFilter: "blur(10px)",
  },
  logo: { display: "flex", alignItems: "center", gap: "10px" },
  logoIcon: { fontSize: "28px" },
  title: { fontSize: "20px", fontWeight: 700, margin: 0, color: "#c084fc" },
  walletBtn: {
    background: "linear-gradient(135deg, #9945FF, #14F195)",
    border: "none",
    borderRadius: "8px",
    color: "#fff",
    fontWeight: 600,
    cursor: "pointer",
  },
  hero: {
    maxWidth: "800px",
    margin: "60px auto",
    textAlign: "center",
    padding: "0 20px",
  },
  heroTitle: {
    fontSize: "32px",
    fontWeight: 700,
    color: "#f8fafc",
    marginBottom: "12px",
  },
  heroSub: {
    fontSize: "18px",
    color: "#94a3b8",
    marginBottom: "40px",
  },
  featureRow: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "20px",
  },
  featureCard: {
    background: "rgba(153, 69, 255, 0.08)",
    border: "1px solid rgba(153, 69, 255, 0.15)",
    borderRadius: "12px",
    padding: "24px",
    textAlign: "center",
  },
  featureIcon: { fontSize: "32px", marginBottom: "8px" },
  dashboard: {
    maxWidth: "1000px",
    margin: "30px auto",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
    gap: "20px",
    padding: "0 20px",
  },
  card: {
    background: "rgba(15, 15, 35, 0.7)",
    border: "1px solid rgba(153, 69, 255, 0.15)",
    borderRadius: "14px",
    padding: "24px",
    backdropFilter: "blur(10px)",
  },
  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "16px",
  },
  badge: {
    background: "rgba(20, 241, 149, 0.15)",
    color: "#14F195",
    padding: "4px 10px",
    borderRadius: "20px",
    fontSize: "12px",
    fontFamily: "monospace",
  },
  loading: { color: "#94a3b8", textAlign: "center", padding: "20px" },
  errorText: { color: "#f87171", textAlign: "center", padding: "10px" },
  emptyText: { color: "#64748b", textAlign: "center", padding: "20px", fontSize: "14px" },
  balanceRow: {
    display: "flex",
    justifyContent: "space-between",
    padding: "12px 0",
    borderBottom: "1px solid rgba(255,255,255,0.05)",
  },
  balanceLabel: { color: "#94a3b8" },
  balanceValue: { fontWeight: 700, fontSize: "18px", color: "#14F195" },
  tokenSection: { marginTop: "16px" },
  sectionTitle: {
    fontSize: "14px",
    color: "#94a3b8",
    marginBottom: "8px",
    textTransform: "uppercase",
    letterSpacing: "1px",
  },
  tokenRow: {
    display: "flex",
    justifyContent: "space-between",
    padding: "6px 0",
    fontSize: "14px",
  },
  tokenAmt: { fontWeight: 600, color: "#c084fc" },
  refreshBtn: {
    marginTop: "16px",
    width: "100%",
    padding: "10px",
    background: "rgba(153, 69, 255, 0.2)",
    border: "1px solid rgba(153, 69, 255, 0.3)",
    borderRadius: "8px",
    color: "#c084fc",
    fontWeight: 600,
    cursor: "pointer",
    fontSize: "14px",
  },
  txRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "8px 0",
    borderBottom: "1px solid rgba(255,255,255,0.04)",
    fontSize: "13px",
  },
  txType: { fontWeight: 600, marginRight: "8px" },
  txTime: { color: "#64748b", fontSize: "11px" },
  txRight: { textAlign: "right" },
  txAmount: { fontWeight: 600, display: "block" },
  txLink: {
    color: "#64748b",
    fontFamily: "monospace",
    fontSize: "11px",
    textDecoration: "none",
  },
  bountyRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "10px 0",
    borderBottom: "1px solid rgba(255,255,255,0.04)",
    textDecoration: "none",
    color: "inherit",
  },
  bountyLeft: { flex: 1 },
  bountyTitle: { fontWeight: 600, fontSize: "14px", display: "block" },
  bountySponsor: { color: "#64748b", fontSize: "12px" },
  bountyRight: { textAlign: "right", marginLeft: "12px" },
  bountyReward: {
    fontWeight: 700,
    color: "#14F195",
    fontSize: "15px",
    display: "block",
  },
  bountyMeta: { color: "#64748b", fontSize: "11px" },
  footer: {
    textAlign: "center",
    padding: "30px",
    color: "#475569",
    fontSize: "13px",
    borderTop: "1px solid rgba(153, 69, 255, 0.1)",
    marginTop: "40px",
  },
  footerLink: { color: "#c084fc", textDecoration: "none" },
}
