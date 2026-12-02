import { describe, expect, it } from 'vitest';
import {
  buildSolanaActionBlinkMetadata,
  buildSolanaPayUri,
  convertUsdToTokenAmount,
  evaluateBeginnerSafety,
} from './solpay.ts';

describe('SolPay Any — Conversion & Solana Pay Spec', () => {
  it('converts USD to exact token amounts with consumer rounding', () => {
    expect(convertUsdToTokenAmount(25, 100, 4)).toBe(0.25);
    expect(convertUsdToTokenAmount(18.5, 1.0, 2)).toBe(18.5);
    expect(convertUsdToTokenAmount(10, 0.00002, 0)).toBe(500000);
  });

  it('builds valid Solana Pay URIs for native SOL (no spl-token) and SPL tokens (with spl-token)', () => {
    const solUri = buildSolanaPayUri({
      recipient: 'vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg',
      tokenAmount: 0.25,
      splTokenMint: null,
      label: 'Coffee Bar',
      message: 'Latte',
    });
    expect(solUri.startsWith('solana:vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg?')).toBe(true);
    expect(solUri).toContain('amount=0.25');
    expect(solUri).not.toContain('spl-token=');

    const usdcUri = buildSolanaPayUri({
      recipient: 'vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg',
      tokenAmount: 18.5,
      splTokenMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      label: 'Coffee Bar',
      message: 'Latte',
    });
    expect(usdcUri).toContain('spl-token=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v');
  });

  it('produces valid Solana Actions / Blink metadata JSON', () => {
    const blink = buildSolanaActionBlinkMetadata({
      baseUrl: 'https://solpay.example',
      recipient: 'vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg',
      usdAmount: 20,
      tokenSymbol: 'SOL',
      tokenAmount: 0.2,
      tokenPriceUsd: 100,
      label: 'Coffee Bar',
    });
    expect(blink.type).toBe('action');
    expect(blink.links.actions).toHaveLength(2);
    expect(blink.title).toContain('$20.00');
  });
});

describe('SolPay Any — Beginner Traffic-Light Safety Grading', () => {
  it('gives GREEN when authorities are revoked and liquidity is deep', () => {
    const card = evaluateBeginnerSafety({
      symbol: 'JUP',
      name: 'Jupiter',
      mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
      priceUsd: 0.25,
      change24hPct: 2.1,
      totalLiquidityUsd: 3_500_000,
      mintAuthorityActive: false,
      freezeAuthorityActive: false,
    });
    expect(card.overallGrade).toBe('GREEN');
    expect(card.lights.every((l) => l.status === 'GREEN')).toBe(true);
  });

  it('gives RED when mint/freeze authority is active or liquidity is thin', () => {
    const card = evaluateBeginnerSafety({
      symbol: 'SCAM',
      name: 'Risky Coin',
      mint: 'ScamMint11111111111111111111111111111111111',
      priceUsd: 0.01,
      change24hPct: -40,
      totalLiquidityUsd: 12_000,
      mintAuthorityActive: true,
      freezeAuthorityActive: true,
    });
    expect(card.overallGrade).toBe('RED');
    expect(card.lights.filter((l) => l.status === 'RED')).toHaveLength(3);
  });
});
