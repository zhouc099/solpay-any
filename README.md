# SolPay Any — Pay-With-Any-Token Solana Pay Checkout, Blink Endpoint & Plain-English Safety Check

> Built for the **Long Tail Solana / CoinGecko Hackathon** — **Track 3: Consumer Apps with CoinGecko Data**.
> *"Could someone new to crypto use it without help?"*

**SolPay Any** makes paying and checking Solana tokens effortless for everyday users and small merchants—zero crypto jargon, live **CoinGecko** exchange rates, real **Solana Pay** scannable QR codes, a spec-compliant **Solana Actions (Blink)** endpoint, and a 3-traffic-light **"Before You Buy"** safety checker verified live against **Solana Mainnet RPC**.

---

## Screenshots

### Live Checkout, Scannable Solana Pay QR, Shareable Blink & Plain-English Safety Card
![SolPay Any Consumer App](docs/screenshots/01-solpay-checkout-and-safety.png)

---

## Key Consumer Features

1. **Pay Any USD Bill With Any Solana Coin**: Enter a bill in USD (e.g. `$18.50`) and pick from `USDC`, `SOL`, `JUP`, `BONK`, `WIF`, `RAY`, or `PYTH`. Live CoinGecko rates compute the exact token amount and generate a spec-compliant **Solana Pay URI** (`solana:<recipient>?amount=...&spl-token=...`) + scannable SVG QR code for Phantom and Solflare mobile wallets.
2. **Real Solana Actions / Blinks API (`/actions.json` + `/api/actions/pay`)**: Exposes Dialect/Solana Actions v2.1.3 compliant JSON metadata with `X-Action-Version` and `X-Blockchain-Ids` headers so any checkout link works natively as a Solana Blink.
3. **Plain-English 3-Traffic-Light Token Safety Check**: Translates raw Solana RPC Mint/Freeze authority flags and CoinGecko Onchain liquidity into 3 beginner questions (*"Can the creator print more coins?"*, *"Can someone freeze your wallet?"*, *"Is it easy to cash out later?"*).

---

## Quick Start (Runs Out of the Box — No API Key Required)

```bash
git clone <your-repo-url>
cd solpay-any
npm install
cp .env.example .env
npm test      # Runs Vitest unit tests (Solana Pay URI, Blink spec, safety grading)
npm run dev   # Launches web app & Blink server at http://127.0.0.1:8792
```

---

## How CoinGecko API Is Used
- **`/simple/price`**: Fetches real-time USD exchange rates and 24h changes for all 7 supported Solana checkout tokens.
- **`/onchain/networks/solana/tokens/{mint}/pools`**: Measures real Solana DEX liquidity depth to power the plain-English *"Is it easy to cash out later?"* traffic light.
- *Attribution:* Properly attributed as **Powered by CoinGecko** in both the navigation header and footer.

## How Solana Is Used
- **Solana Pay Protocol**: Generates standard `solana:<recipient>?amount=...&spl-token=...` transfer request URIs and scannable QR codes compatible with Phantom and Solflare.
- **Solana Actions (Blinks)**: Serves `/actions.json` and `/api/actions/pay` with `solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp` mainnet chain headers.
- **Solana Mainnet RPC (`getSlot`, `getAccountInfo` `jsonParsed`)**: Verifies live on-chain SPL Mint Authority and Freeze Authority status in real time.

## License
MIT
