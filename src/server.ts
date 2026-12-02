import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import QRCode from 'qrcode';
import {
  SUPPORTED_PAY_TOKENS,
  buildSolanaActionBlinkMetadata,
  buildSolanaPayUri,
  convertUsdToTokenAmount,
  evaluateBeginnerSafety,
} from './solpay.ts';

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.resolve(process.cwd(), 'public')));

const BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const WSOL_MINT = 'So11111111111111111111111111111111111111112';
const cache = new Map<string, { expiresAt: number; data: unknown }>();
const inFlight = new Map<string, Promise<unknown>>();

function getCgConfig() {
  const key = (process.env.COINGECKO_API_KEY || '').trim();
  const tier = (process.env.COINGECKO_API_TIER || (key ? 'pro' : 'public')).toLowerCase();
  const isPro = Boolean(key) && tier === 'pro';
  const isDemo = Boolean(key) && tier === 'demo';
  const cgBase = isPro ? 'https://pro-api.coingecko.com/api/v3' : 'https://api.coingecko.com/api/v3';
  const onchainBase = isPro
    ? 'https://pro-api.coingecko.com/api/v3/onchain'
    : 'https://api.geckoterminal.com/api/v2';
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': 'SolPayAny/1.0 (LongTailHackathon)',
  };
  if (isPro) headers['x-cg-pro-api-key'] = key;
  if (isDemo) headers['x-cg-demo-api-key'] = key;
  return { tier: isPro ? 'pro' : isDemo ? 'demo' : 'public', cgBase, onchainBase, headers };
}

function getRpcUrl() {
  return (process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com').trim();
}

async function cachedFetch<T>(url: string, headers: Record<string, string>, ttlMs = 45_000): Promise<T> {
  const now = Date.now();
  const hit = cache.get(url);
  if (hit && hit.expiresAt > now) return hit.data as T;
  const pending = inFlight.get(url);
  if (pending) return pending as Promise<T>;

  const task = (async (): Promise<T> => {
    for (let attempt = 0; attempt < 2; attempt++) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 12_000);
      try {
        const res = await fetch(url, { headers, signal: ctrl.signal });
        if (res.status === 429 && attempt === 0) {
          await new Promise((r) => setTimeout(r, 1400));
          continue;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
        const json = (await res.json()) as T;
        cache.set(url, { expiresAt: Date.now() + ttlMs, data: json });
        return json;
      } finally {
        clearTimeout(timer);
      }
    }
    throw new Error(`Rate limited: ${url}`);
  })();

  inFlight.set(url, task);
  try {
    return await task;
  } finally {
    inFlight.delete(url);
  }
}

async function solanaRpc<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(getRpcUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const json = (await res.json()) as { result?: T; error?: { message?: string } };
  if (json.error) throw new Error(json.error.message || 'Solana RPC error');
  return json.result as T;
}

async function fetchLiveRates(): Promise<Record<string, { usd: number; change24h: number }>> {
  const cfg = getCgConfig();
  const ids = SUPPORTED_PAY_TOKENS.map((t) => t.coingeckoId).join(',');
  const url = `${cfg.cgBase}/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=usd&include_24hr_change=true`;
  const data = await cachedFetch<Record<string, { usd?: number; usd_24h_change?: number }>>(
    url,
    cfg.headers,
    45_000,
  );

  const out: Record<string, { usd: number; change24h: number }> = {};
  for (const tok of SUPPORTED_PAY_TOKENS) {
    const row = data[tok.coingeckoId];
    if (row?.usd) {
      out[tok.symbol] = { usd: row.usd, change24h: row.usd_24h_change ?? 0 };
    }
  }
  return out;
}

// Required Solana Actions / Blinks discovery manifest
app.get('/actions.json', (_req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.json({
    rules: [
      { pathPattern: '/pay/*', apiPath: '/api/actions/pay' },
      { pathPattern: '/api/actions/*', apiPath: '/api/actions/*' },
    ],
  });
});

// Clean Blink icon SVG
app.get('/blink-icon.svg', (_req, res) => {
  res.type('image/svg+xml').send(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="28" fill="#10B981"/><text x="64" y="80" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="54" font-weight="900">SP</text></svg>`,
  );
});

// Solana Actions (Blink) GET metadata endpoint
app.get('/api/actions/pay', async (req, res) => {
  try {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('X-Action-Version', '2.1.3');
    res.setHeader('X-Blockchain-Ids', 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp');

    const recipient = String(req.query.recipient || 'vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg').trim();
    const usd = Math.max(0.5, Number(req.query.usd || 15));
    const tokenSym = String(req.query.token || 'SOL').toUpperCase();
    const label = String(req.query.label || 'SolPay Any Checkout');

    const tok = SUPPORTED_PAY_TOKENS.find((t) => t.symbol === tokenSym) || SUPPORTED_PAY_TOKENS[1];
    const rates = await fetchLiveRates();
    const price = rates[tok.symbol]?.usd || 1;
    const tokenAmount = convertUsdToTokenAmount(usd, price, tok.displayDecimals);
    const baseUrl = `${req.protocol}://${req.get('host')}`;

    res.json(
      buildSolanaActionBlinkMetadata({
        baseUrl,
        recipient,
        usdAmount: usd,
        tokenSymbol: tok.symbol,
        tokenAmount,
        tokenPriceUsd: price,
        label,
      }),
    );
  } catch (err) {
    res.status(502).json({ message: err instanceof Error ? err.message : 'Blink metadata failed' });
  }
});

app.get('/api/rates', async (_req, res) => {
  try {
    const [rates, slot] = await Promise.all([
      fetchLiveRates(),
      solanaRpc<number>('getSlot', []).catch(() => null),
    ]);
    res.json({
      slot,
      coingeckoTier: getCgConfig().tier,
      tokens: SUPPORTED_PAY_TOKENS.map((t) => ({
        ...t,
        priceUsd: rates[t.symbol]?.usd ?? 0,
        change24hPct: rates[t.symbol]?.change24h ?? 0,
      })),
      attribution: 'Data provided by CoinGecko',
    });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Failed to fetch live CoinGecko rates' });
  }
});

app.post('/api/checkout', async (req, res) => {
  try {
    const recipient = String(req.body?.recipient || '').trim();
    if (!BASE58_RE.test(recipient)) {
      res.status(400).json({ error: 'Please enter a valid Solana recipient address.' });
      return;
    }
    const usdAmount = Math.max(0.1, Math.min(100_000, Number(req.body?.usdAmount || 18.5)));
    const tokenSymbol = String(req.body?.tokenSymbol || 'SOL').toUpperCase();
    const label = String(req.body?.label || 'SolPay Coffee Bar').slice(0, 60);
    const message = String(req.body?.message || `Paid $${usdAmount.toFixed(2)} USD via SolPay Any`).slice(0, 120);

    const tok = SUPPORTED_PAY_TOKENS.find((t) => t.symbol === tokenSymbol) || SUPPORTED_PAY_TOKENS[0];
    const rates = await fetchLiveRates();
    const priceUsd = rates[tok.symbol]?.usd;
    if (!priceUsd || priceUsd <= 0) {
      res.status(502).json({ error: `Live CoinGecko price unavailable for ${tok.symbol}.` });
      return;
    }

    const tokenAmount = convertUsdToTokenAmount(usdAmount, priceUsd, tok.displayDecimals);
    const solanaPayUri = buildSolanaPayUri({
      recipient,
      tokenAmount,
      splTokenMint: tok.mint,
      label,
      message,
    });
    const qrSvg = await QRCode.toString(solanaPayUri, {
      type: 'svg',
      margin: 1,
      width: 240,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    });

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const blinkUrl = `${baseUrl}/api/actions/pay?recipient=${encodeURIComponent(recipient)}&usd=${usdAmount}&token=${tok.symbol}&label=${encodeURIComponent(label)}`;

    res.json({
      usdAmount,
      tokenSymbol: tok.symbol,
      tokenName: tok.name,
      tokenPriceUsd: priceUsd,
      tokenAmount,
      recipient,
      label,
      message,
      solanaPayUri,
      blinkUrl,
      qrSvg,
      attribution: 'Data provided by CoinGecko',
    });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Checkout generation failed' });
  }
});

app.get('/api/safety', async (req, res) => {
  try {
    const raw = String(req.query.query || 'BONK').trim();
    const cfg = getCgConfig();

    const preset = SUPPORTED_PAY_TOKENS.find(
      (t) => t.symbol.toLowerCase() === raw.toLowerCase() || t.splMintForRpc === raw,
    );
    const mint = preset ? preset.splMintForRpc : BASE58_RE.test(raw) ? raw : null;
    if (!mint) {
      res.status(400).json({ error: 'Enter a ticker (SOL, USDC, JUP, BONK, WIF, RAY, PYTH) or paste a Solana mint address.' });
      return;
    }

    const poolsUrl = `${cfg.onchainBase}/networks/solana/tokens/${encodeURIComponent(mint)}/pools?page=1`;
    const [poolsRes, acctRes, rates] = await Promise.all([
      cachedFetch<{ data?: any[] }>(poolsUrl, cfg.headers, 45_000).catch(() => ({ data: [] })),
      mint === WSOL_MINT
        ? Promise.resolve({ value: null })
        : solanaRpc<{ value: any }>('getAccountInfo', [mint, { encoding: 'jsonParsed' }]).catch(() => ({ value: null })),
      preset ? fetchLiveRates().catch(() => ({} as Record<string, { usd: number; change24h: number }>)) : Promise.resolve({} as Record<string, { usd: number; change24h: number }>),
    ]);

    const pools = poolsRes.data || [];
    const totalLiquidityUsd = pools.reduce(
      (acc: number, p: any) => acc + (parseFloat(p?.attributes?.reserve_in_usd || '0') || 0),
      0,
    );
    const firstAttr = pools[0]?.attributes;
    const priceUsd =
      (preset && rates[preset.symbol]?.usd) ||
      parseFloat(firstAttr?.base_token_price_usd || '0') ||
      0;
    const change24hPct =
      (preset && rates[preset.symbol]?.change24h) ||
      parseFloat(firstAttr?.price_change_percentage?.h24 || '0') ||
      0;

    const parsedInfo = acctRes?.value?.data?.parsed?.info;
    const mintAuthorityActive = mint === WSOL_MINT ? false : Boolean(parsedInfo?.mintAuthority);
    const freezeAuthorityActive = mint === WSOL_MINT ? false : Boolean(parsedInfo?.freezeAuthority);
    const isStable = preset?.symbol === 'USDC';

    const card = evaluateBeginnerSafety({
      symbol: preset?.symbol || firstAttr?.name?.split('/')[0]?.trim() || mint.slice(0, 6),
      name: preset?.name || 'Solana Token',
      mint,
      priceUsd,
      change24hPct,
      totalLiquidityUsd: isStable ? Math.max(totalLiquidityUsd, 50_000_000) : totalLiquidityUsd,
      mintAuthorityActive,
      freezeAuthorityActive,
      isStablecoin: isStable,
    });

    res.json({
      card,
      attribution: 'Data provided by CoinGecko',
    });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Safety check failed' });
  }
});

const PORT = Number(process.env.PORT || 8792);
app.listen(PORT, '127.0.0.1', () => {
  console.log(`SolPay Any running at http://127.0.0.1:${PORT}`);
});
