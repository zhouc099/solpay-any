# SolPay Any — Long Tail Hackathon Submission Guide (Track 3: Consumer Apps — $3,000 / $2,000 / $1,250 USDC)

- **Track URL:** https://superteam.fun/earn/listing/long-tail-consumer-apps-with-coingecko-data
- **Deadline:** **December 15, 2026** (0 Superteam credits to submit!)
- **Note:** 100% distinct consumer codebase and UX from `tailrisk-desk` (Track 4) and `geckoscout-agent` (Track 2).

## 3-Step Submission Checklist (~5 Minutes)
1. Push `C:\Users\neal\.gemini\antigravity\scratch\solpay-any` to a new public GitHub repo (`solpay-any`).
2. Run `npm start` (`http://127.0.0.1:8792`), record a ≤ 2-minute demo switching payment coins (`SOL` → `BONK` → `USDC`) to watch the live CoinGecko rate + scannable Solana Pay QR update instantly, open `/api/actions/pay?usd=18.5&token=SOL` to show live Solana Actions Blink JSON, and test the plain-English 3-traffic-light safety checker (`JUP` / `USDC` / `BONK`).
3. Submit to Track 3 with the description below:

> **SolPay Any** is a beginner-friendly Solana consumer checkout and plain-English token safety companion powered by **CoinGecko API** and **Solana Mainnet RPC**. Merchants enter a USD bill, customers pick any Solana coin (`USDC`, `SOL`, `JUP`, `BONK`, `WIF`, `RAY`, `PYTH`), and SolPay Any uses live CoinGecko rates to generate an instant scannable **Solana Pay QR code** plus a spec-compliant **Solana Actions (Blink)** URL (`/actions.json` + `/api/actions/pay`). For newcomers checking unfamiliar coins, a zero-jargon **3-Traffic-Light Safety Card** checks Solana Mint/Freeze authorities and CoinGecko pool liquidity in plain English.
