export interface PayTokenMeta {
  symbol: string;
  name: string;
  mint: string | null; // null = native SOL in Solana Pay URI
  splMintForRpc: string;
  coingeckoId: string;
  decimals: number;
  displayDecimals: number;
  tagline: string;
}

export const SUPPORTED_PAY_TOKENS: PayTokenMeta[] = [
  {
    symbol: 'USDC',
    name: 'USD Coin',
    mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    splMintForRpc: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    coingeckoId: 'usd-coin',
    decimals: 6,
    displayDecimals: 2,
    tagline: 'Digital dollar (1:1 USD)',
  },
  {
    symbol: 'SOL',
    name: 'Solana',
    mint: null,
    splMintForRpc: 'So11111111111111111111111111111111111111112',
    coingeckoId: 'solana',
    decimals: 9,
    displayDecimals: 4,
    tagline: 'Native Solana coin',
  },
  {
    symbol: 'JUP',
    name: 'Jupiter',
    mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    splMintForRpc: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    coingeckoId: 'jupiter-exchange-solana',
    decimals: 6,
    displayDecimals: 2,
    tagline: 'Solana swap token',
  },
  {
    symbol: 'BONK',
    name: 'Bonk',
    mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    splMintForRpc: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    coingeckoId: 'bonk',
    decimals: 5,
    displayDecimals: 0,
    tagline: 'Community meme coin',
  },
  {
    symbol: 'WIF',
    name: 'dogwifhat',
    mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
    splMintForRpc: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
    coingeckoId: 'dogwifcoin',
    decimals: 6,
    displayDecimals: 2,
    tagline: 'Solana meme coin',
  },
  {
    symbol: 'RAY',
    name: 'Raydium',
    mint: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
    splMintForRpc: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
    coingeckoId: 'raydium',
    decimals: 6,
    displayDecimals: 3,
    tagline: 'Solana DEX token',
  },
  {
    symbol: 'PYTH',
    name: 'Pyth Network',
    mint: 'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3',
    splMintForRpc: 'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3',
    coingeckoId: 'pyth-network',
    decimals: 6,
    displayDecimals: 2,
    tagline: 'Oracle network token',
  },
];

export function convertUsdToTokenAmount(
  usdAmount: number,
  tokenPriceUsd: number,
  displayDecimals: number,
): number {
  if (usdAmount <= 0 || tokenPriceUsd <= 0) return 0;
  const raw = usdAmount / tokenPriceUsd;
  const factor = 10 ** Math.max(0, Math.min(6, displayDecimals));
  return Math.round(raw * factor) / factor;
}

/**
 * Builds a strict Solana Pay Transfer Request URL:
 * solana:<recipient>?amount=<amount>&spl-token=<mint>&label=<label>&message=<message>
 */
export function buildSolanaPayUri(params: {
  recipient: string;
  tokenAmount: number;
  splTokenMint: string | null;
  label: string;
  message: string;
}): string {
  const q = new URLSearchParams();
  q.set('amount', String(params.tokenAmount));
  if (params.splTokenMint) {
    q.set('spl-token', params.splTokenMint);
  }
  if (params.label.trim()) q.set('label', params.label.trim());
  if (params.message.trim()) q.set('message', params.message.trim());
  return `solana:${params.recipient.trim()}?${q.toString()}`;
}

/**
 * Builds a Dialect / Solana Actions (Blink) compliant GET metadata payload.
 */
export function buildSolanaActionBlinkMetadata(params: {
  baseUrl: string;
  recipient: string;
  usdAmount: number;
  tokenSymbol: string;
  tokenAmount: number;
  tokenPriceUsd: number;
  label: string;
}) {
  const { baseUrl, recipient, usdAmount, tokenSymbol, tokenAmount, tokenPriceUsd, label } = params;
  return {
    type: 'action',
    icon: `${baseUrl}/blink-icon.svg`,
    title: `${label} — Pay $${usdAmount.toFixed(2)} in ${tokenSymbol}`,
    description: `Live CoinGecko rate: 1 ${tokenSymbol} = $${tokenPriceUsd >= 1 ? tokenPriceUsd.toFixed(2) : tokenPriceUsd.toPrecision(4)}. Pay ${tokenAmount.toLocaleString()} ${tokenSymbol} directly to ${recipient.slice(0, 6)}…${recipient.slice(-4)} on Solana.`,
    label: `Pay ${tokenAmount.toLocaleString()} ${tokenSymbol}`,
    links: {
      actions: [
        {
          label: `Pay $${usdAmount.toFixed(2)} (${tokenAmount.toLocaleString()} ${tokenSymbol})`,
          href: `${baseUrl}/api/actions/pay?recipient=${encodeURIComponent(recipient)}&usd=${usdAmount}&token=${encodeURIComponent(tokenSymbol)}&label=${encodeURIComponent(label)}`,
        },
        {
          label: 'Pay Custom USD Amount',
          href: `${baseUrl}/api/actions/pay?recipient=${encodeURIComponent(recipient)}&usd={amount}&token=${encodeURIComponent(tokenSymbol)}&label=${encodeURIComponent(label)}`,
          parameters: [
            {
              name: 'amount',
              label: 'Enter USD amount (e.g. 25)',
              required: true,
            },
          ],
        },
      ],
    },
  };
}

export interface SafetyTrafficLight {
  question: string;
  status: 'GREEN' | 'YELLOW' | 'RED';
  answer: string;
  detail: string;
}

export interface BeginnerSafetyCard {
  symbol: string;
  name: string;
  mint: string;
  priceUsd: number;
  change24hPct: number;
  overallGrade: 'GREEN' | 'YELLOW' | 'RED';
  headline: string;
  summary: string;
  lights: SafetyTrafficLight[];
}

/**
 * Translates raw Solana RPC authority flags and CoinGecko DEX liquidity
 * into a jargon-free 3-traffic-light safety card for crypto newcomers.
 */
export function evaluateBeginnerSafety(params: {
  symbol: string;
  name: string;
  mint: string;
  priceUsd: number;
  change24hPct: number;
  totalLiquidityUsd: number;
  mintAuthorityActive: boolean;
  freezeAuthorityActive: boolean;
  isStablecoin?: boolean;
}): BeginnerSafetyCard {
  const {
    symbol,
    name,
    mint,
    priceUsd,
    change24hPct,
    totalLiquidityUsd,
    mintAuthorityActive,
    freezeAuthorityActive,
    isStablecoin = false,
  } = params;

  const lights: SafetyTrafficLight[] = [];

  // Light 1: Mint Authority ("Can the creator print more?")
  if (isStablecoin) {
    lights.push({
      question: 'Can the issuer print more coins?',
      status: 'GREEN',
      answer: 'Regulated stablecoin issuer',
      detail: `${symbol} is backed 1:1 with USD reserves, so the issuer mints/burns coins as dollars move in and out.`,
    });
  } else if (mintAuthorityActive) {
    lights.push({
      question: 'Can the creator print more coins?',
      status: 'RED',
      answer: 'Yes — supply is NOT locked',
      detail: 'The creator still has on-chain permission on Solana to mint unlimited new coins, which could dilute your value.',
    });
  } else {
    lights.push({
      question: 'Can the creator print more coins?',
      status: 'GREEN',
      answer: 'No — supply is locked',
      detail: 'Verified live on Solana: the Mint Authority is permanently turned off.',
    });
  }

  // Light 2: Freeze Authority ("Can anyone freeze your coins?")
  if (isStablecoin) {
    lights.push({
      question: 'Can someone freeze your wallet?',
      status: 'YELLOW',
      answer: 'Issuer compliance control',
      detail: 'Regulated stablecoins retain standard compliance freeze controls required by financial regulators.',
    });
  } else if (freezeAuthorityActive) {
    lights.push({
      question: 'Can someone freeze your wallet?',
      status: 'RED',
      answer: 'Yes — Freeze control is ON',
      detail: 'Verified on Solana: the creator can block you from sending or selling this coin.',
    });
  } else {
    lights.push({
      question: 'Can someone freeze your wallet?',
      status: 'GREEN',
      answer: 'No — your coins stay free',
      detail: 'Verified live on Solana: Freeze Authority is turned off. Nobody can lock your balance.',
    });
  }

  // Light 3: Liquidity ("Is it easy to sell later?")
  if (totalLiquidityUsd >= 500_000) {
    lights.push({
      question: 'Is it easy to cash out later?',
      status: 'GREEN',
      answer: 'Yes — very easy to sell',
      detail: `Live CoinGecko data shows $${Math.round(totalLiquidityUsd).toLocaleString()} in active Solana trading pools.`,
    });
  } else if (totalLiquidityUsd >= 75_000) {
    lights.push({
      question: 'Is it easy to cash out later?',
      status: 'YELLOW',
      answer: 'Okay for small amounts',
      detail: `CoinGecko shows $${Math.round(totalLiquidityUsd).toLocaleString()} in Solana pools. Large sells may lose value to slippage.`,
    });
  } else {
    lights.push({
      question: 'Is it easy to cash out later?',
      status: 'RED',
      answer: 'Hard to sell — very thin market',
      detail: `Only $${Math.round(totalLiquidityUsd).toLocaleString()} in Solana pools. You may struggle to cash out without a steep loss.`,
    });
  }

  const redCount = lights.filter((l) => l.status === 'RED').length;
  const yellowCount = lights.filter((l) => l.status === 'YELLOW').length;

  let overallGrade: BeginnerSafetyCard['overallGrade'] = 'GREEN';
  let headline = `${symbol} passes all basic beginner safety checks`;
  let summary = `On-chain Solana permissions are locked and CoinGecko shows strong market depth to buy or sell easily.`;

  if (redCount > 0) {
    overallGrade = 'RED';
    headline = `Be careful with ${symbol} — ${redCount} major warning${redCount > 1 ? 's' : ''}`;
    summary = `We found serious red flags on Solana or very low selling liquidity. Beginners should avoid putting significant money here.`;
  } else if (yellowCount > 0) {
    overallGrade = 'YELLOW';
    headline = `${symbol} looks mostly fine — review the note below`;
    summary = `No major trap detected, though liquidity or issuer controls deserve a quick look before large transfers.`;
  }

  return {
    symbol,
    name,
    mint,
    priceUsd,
    change24hPct,
    overallGrade,
    headline,
    summary,
    lights,
  };
}
