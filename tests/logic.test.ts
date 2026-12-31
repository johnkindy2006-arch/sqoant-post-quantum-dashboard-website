import { base58, base64 } from '@scure/base';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkAddress, findProgramAddress } from '../src/lib/address.ts';
import { getCountdown, TARGET_END, TARGET_START } from '../src/lib/countdown.ts';
import { fetchSchemeSample, pickMinutes, schemeOf, tally, toBuckets, type Scheme } from '../src/lib/edgenet.ts';
import { formatPeriod, formatShare } from '../src/lib/format.ts';
import { createLive } from '../src/lib/live.ts';
import { lookupBackupKey, parseRegistry, readProgramIdStatus, registryAddress, registryEnabled } from '../src/lib/registry.ts';
import { getTokenState } from '../src/lib/token.ts';

const WALLET = 'vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg';
const PROGRAM = 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL';
// Computed separately with @solana/web3.js findProgramAddressSync(["registry", WALLET], PROGRAM).
const PDA = '7Bjnj3qtnF2v4XZ8aDbFPJd81g1Suffx392sWVeNkP3o';

afterEach(() => vi.unstubAllGlobals());

describe('countdown', () => {
  it('breaks the time left into units', () => {
    const now = TARGET_START - ((3 * 86_400 + 4 * 3600 + 5 * 60 + 6) * 1000);
    expect(getCountdown(now)).toEqual({ phase: 'before', days: 3, hours: 4, minutes: 5, seconds: 6 });
  });
  it('shows 31 days, 1 hour left at 23:00 UTC on 31 December', () => {
    expect(getCountdown(Date.UTC(2026, 11, 31, 23))).toMatchObject({ days: 31, hours: 1, minutes: 0, seconds: 0 });
  });
  it('never reads zero before the month starts', () => {
    expect(getCountdown(TARGET_START - 1)).toMatchObject({ phase: 'before', seconds: 1 });
  });
  it('switches phase at each edge of February and never goes negative', () => {
    expect(getCountdown(TARGET_START)).toEqual({ phase: 'during', days: 0, hours: 0, minutes: 0, seconds: 0 });
    expect(getCountdown(TARGET_END - 1).phase).toBe('during');
    expect(getCountdown(TARGET_END)).toMatchObject({ phase: 'after', days: 0 });
  });
});

describe('address validation', () => {
  it('accepts a wallet address and trims spaces', () => {
    expect(checkAddress(`  ${WALLET}\n`)).toMatchObject({ ok: true, address: WALLET, onCurve: true });
  });
  it('accepts a program-derived address and marks it off-curve', () => {
    expect(checkAddress(PDA)).toMatchObject({ ok: true, onCurve: false });
  });
  it('accepts a short all-zero address', () => {
    expect(checkAddress('11111111111111111111111111111111').ok).toBe(true);
  });
  it.each([
    ['', 'empty'],
    ['   ', 'empty'],
    ['0x52908400098527886E0F7030069857D2E4169EE7', 'characters'],
    ['hello world', 'characters'],
    [WALLET.slice(0, -4), 'length'],
    [`${WALLET}abc`, 'length'],
    ['z'.repeat(5000), 'length'],
  ])('rejects %j as %s', (input, reason) => {
    expect(checkAddress(input)).toMatchObject({ ok: false, reason });
  });
  it.each([
    ['a seed phrase', 'legal winner thank year wave sausage worth useful legal winner thank yellow'],
    ['a base58 secret key', base58.encode(new Uint8Array(64).fill(7))],
    ['a keypair file', JSON.stringify(Array(64).fill(12))],
  ])('flags %s as a secret without repeating it', (_, input) => {
    const check = checkAddress(input);
    expect(check).toMatchObject({ ok: false, reason: 'secret' });
    expect(JSON.stringify(check)).not.toContain(input);
  });
});

describe('registry', () => {
  const wallet = base58.decode(WALLET);
  const account = () => {
    const data = new Uint8Array(74);
    data[0] = 1;
    data.set(wallet, 2);
    data.fill(9, 34, 66);
    new DataView(data.buffer).setBigUint64(66, 123456n, true);
    return data;
  };
  const answer = (value: unknown) =>
    vi.stubGlobal('fetch', vi.fn(async () => Response.json([{ id: 0, result: { value } }])));

  it('derives the same address as the Solana SDK', () => {
    expect(registryAddress(wallet, PROGRAM)).toBe(PDA);
    expect(findProgramAddress([new TextEncoder().encode('registry'), wallet], base58.decode(PROGRAM)).bump).toBe(255);
  });
  it('reads a recorded key', async () => {
    answer({ owner: PROGRAM, data: [base64.encode(account()), 'base64'] });
    expect(await lookupBackupKey(wallet, PROGRAM, 'https://rpc.test')).toEqual({
      account: PDA, root: base64.encode(new Uint8Array(32).fill(9)), updatedSlot: 123456n,
    });
  });
  it('returns null for no account, or one the registry does not own', async () => {
    answer(null);
    expect(await lookupBackupKey(wallet, PROGRAM, 'https://rpc.test')).toBeNull();
    answer({ owner: '11111111111111111111111111111111', data: ['', 'base64'] });
    expect(await lookupBackupKey(wallet, PROGRAM, 'https://rpc.test')).toBeNull();
  });
  it('refuses unknown formats and records for another wallet', () => {
    expect(() => parseRegistry(new Uint8Array(74), wallet)).toThrow();
    expect(() => parseRegistry(account(), new Uint8Array(32))).toThrow();
  });
  it('stays off without a valid program and RPC', () => {
    expect(registryEnabled(null, null)).toBe(false);
    expect(registryEnabled('nope', 'https://rpc.test')).toBe(false);
    expect(registryEnabled(PROGRAM, null)).toBe(false);
    expect(registryEnabled(PROGRAM, 'https://rpc.test')).toBe(true);
  });
  it('recognises the placeholder program ID in the official source', () => {
    expect(readProgramIdStatus('pub const PROGRAM_ID: [u8; 32] = [0u8; 32];')).toBe('placeholder');
    expect(readProgramIdStatus('pub const PROGRAM_ID: [u8; 32] = [6, 12, 9];')).toBe('changed');
  });
});

describe('edgenet', () => {
  // The library refuses long inputs, so encode these by hand.
  const encodeLong = (bytes: Uint8Array) => {
    const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    let n = BigInt(`0x${Buffer.from(bytes).toString('hex')}`);
    let out = '';
    for (; n > 0n; n /= 58n) out = alphabet[Number(n % 58n)] + out;
    return out;
  };
  const mlDsa = encodeLong(new Uint8Array(3734).fill(255).fill(1, 0, 1));
  const ed = base58.encode(new Uint8Array(64).fill(200));

  it('tells schemes apart by typed-signature size', () => {
    const smallest = encodeLong(new Uint8Array(3734).fill(1, 0, 1));
    expect([schemeOf(mlDsa), schemeOf(smallest)]).toEqual(['ml-dsa-44', 'ml-dsa-44']);
    expect(schemeOf(ed)).toBe('ed25519');
    expect(schemeOf(base58.encode(new Uint8Array(65).fill(200, 1)))).toBe('ed25519');
    expect(schemeOf(base58.encode(new Uint8Array(700).fill(2)))).toBe('other');
  });
  it('counts a mixed transaction once, as ML-DSA-44', () => {
    const tx = (time: number, ...schemes: Scheme[]) => ({ slot: time, time, schemes });
    expect(tally([tx(10, 'ed25519', 'ml-dsa-44'), tx(12, 'ed25519'), tx(14, 'ml-dsa-44')]))
      .toMatchObject({ transactions: 3, withMlDsa: 2, ed25519Only: 1, other: 0, fromTime: 10, toTime: 14 });
  });
  it('handles an empty cluster', () => {
    expect(tally([])).toMatchObject({ transactions: 0, withMlDsa: 0, recent: [] });
    expect(pickMinutes([{ slot: 9, numSlots: 5, numTransactions: 0, samplePeriodSecs: 60 }], 20, 8)).toEqual([]);
    expect(toBuckets([], 0, 30)).toEqual([]);
  });
  it('gives a burst only its real share of the sample', () => {
    const minute = (slot: number, n: number) => ({ slot, numSlots: 100, numTransactions: n, samplePeriodSecs: 60 });
    // 100 of 1,000 transactions fall in the newest minute.
    const picks = pickMinutes([minute(1000, 100), ...Array.from({ length: 90 }, (_, i) => minute(900 - i, 10))], 20, 8);
    expect(picks.reduce((n, p) => n + p.take, 0)).toBe(160);
    expect(picks[0]).toEqual({ from: 901, to: 1000, take: 16 });
    expect(picks.at(-1)!.to).toBeLessThan(820);
  });
  it('samples evenly but still lists the newest transactions first', async () => {
    vi.stubGlobal('fetch', vi.fn(async (_: string, init: RequestInit) => Response.json(
      JSON.parse(String(init.body)).map(({ id, method, params }: { id: number; method: string; params: number[] }) => ({
        id,
        result: method === 'getRecentPerformanceSamples'
          ? [20, 10].map((slot) => ({ slot, numSlots: 10, numTransactions: 10, samplePeriodSecs: 60 }))
          : method === 'getBlocks'
            ? Array.from({ length: 10 }, (_, i) => params[0]! + i)
            : { blockTime: params[0], transactions: [{ transaction: { signatures: [params[0]! > 10 ? ed : mlDsa] } }] },
      })),
    )));
    const s = await fetchSchemeSample(2, 4);
    expect(s).toMatchObject({ transactions: 8, withMlDsa: 4, ed25519Only: 4 });
    expect(s.recent.map((t) => t.slot)).toEqual([20, 19, 18, 17, 16]);
  });
  it('builds buckets oldest first and drops a partial one', () => {
    const s = [5, 4, 3, 2, 1].map((n) => ({ slot: n, numSlots: 1, numTransactions: n, samplePeriodSecs: 60 }));
    expect(toBuckets(s, 600_000, 2)).toEqual([{ start: 360_000, transactions: 5 }, { start: 480_000, transactions: 9 }]);
  });
  it('fails rather than undercount when a block cannot be read', async () => {
    vi.stubGlobal('fetch', vi.fn(async (_: string, init: RequestInit) => {
      const [first] = JSON.parse(String(init.body));
      if (first.method === 'getRecentPerformanceSamples') return Response.json([{ id: 0, result: [{ slot: 2, numSlots: 1, numTransactions: 1, samplePeriodSecs: 60 }] }]);
      if (first.method === 'getBlocks') return Response.json([{ id: 0, result: [2] }, { id: 1, result: [2] }]);
      return Response.json([{ id: 0, error: { code: -32001, message: 'Block cleaned up' } }]);
    }));
    await expect(fetchSchemeSample()).rejects.toThrow('cleaned up');
  });
});

describe('small rules', () => {
  it('names both days when a period crosses midnight', () => {
    expect(formatPeriod(Date.UTC(2026, 11, 31, 10, 41), Date.UTC(2026, 11, 31, 22, 39))).toBe('31 Dec, 10:41 to 22:39 UTC');
    expect(formatPeriod(Date.UTC(2026, 11, 31, 22), Date.UTC(2027, 0, 1, 9, 5))).toBe('31 Dec, 22:00 to 1 Jan, 09:05 UTC');
  });
  it('has no token without a well-formed mint', () => {
    expect(getTokenState(null)).toEqual({ live: false });
    expect(getTokenState('coming-soon')).toEqual({ live: false });
    expect(getTokenState(WALLET)).toEqual({ live: true, mint: WALLET });
  });
  it('never rounds a share to a false 100% or 0%', () => {
    expect(formatShare(99_999, 100_000)).toBe('99.9%');
    expect(formatShare(1, 100_000)).toBe('0.1%');
    expect(formatShare(5, 5)).toBe('100%');
    expect(formatShare(0, 0)).toBe('n/a');
  });
  it('keeps the last good reading when a refresh fails', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(1).mockRejectedValueOnce(new Error('down'));
    const live = createLive(fetcher, 1000);
    await live.refresh();
    const { updatedAt } = live.get();
    await live.refresh();
    expect(live.get()).toEqual({ data: 1, updatedAt, failed: true, loading: false });
  });
});
