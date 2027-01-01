import { checkAddress } from './address.ts';

export type PadId = 'stackup' | 'glowpad';

export interface Coin {
  pad: PadId;
  mint: string;
  name: string;
  symbol: string;
  creator: string;
  /** The launch transaction. */
  tx: string;
  launchedAt: number;
  mcapSol: number | null;
  volumeSol: number;
}

export const STACKUP_API = 'https://api.stackup.fun';
export const GLOWPAD_API = 'https://glowpad.app/api';
const LAMPORTS = 1e9;

/** Coin creators write these, so drop invisible and text-reversing characters and keep them short. */
export const cleanText = (value: unknown, max: number) => {
  const text = [...String(value ?? '').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').trim()];
  return text.length > max ? `${text.slice(0, max).join('')}…` : text.join('');
};

const num = (v: unknown) => (v !== null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);
const isAddress = (v: unknown): v is string => typeof v === 'string' && checkAddress(v).ok;

export async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`${new URL(url).host} answered with HTTP ${res.status}`);
  return res.json();
}

type Row = Record<string, unknown>;

/** Turns rows into coins. A malformed row is dropped; a list with nothing usable in it is an error. */
function parse(body: unknown, pad: PadId, read: (row: Row) => { tx: unknown; seconds: number | null; mcapSol: number | null; volumeSol: number | null }): Coin[] {
  if (!Array.isArray(body)) throw new Error('The launchpad did not send a list');
  const coins = (body as Row[]).flatMap((row): Coin[] => {
    if (!row || !isAddress(row.mint) || !isAddress(row.creator)) return [];
    const { tx, seconds, mcapSol, volumeSol } = read(row);
    if (!seconds) return [];
    return [{
      pad, mint: row.mint, creator: row.creator, name: cleanText(row.name, 40) || 'No name', symbol: cleanText(row.symbol, 14) || '?',
      tx: String(tx ?? ''), launchedAt: seconds * 1000, mcapSol, volumeSol: volumeSol ?? 0,
    }];
  });
  if (body.length && !coins.length) throw new Error('The launchpad changed its format');
  return coins;
}

export const parseStackUp = (body: unknown) =>
  parse(body, 'stackup', (r) => {
    const price = num(r.price);
    return {
      tx: r.signature,
      seconds: num(r.launched_at),
      // From StackUp's docs: price is SOL per million coins, and market cap = price x (1000 - burned / 1e12).
      mcapSol: price === null ? null : price * (1000 - (num(r.tokens_burned) ?? 0) / 1e12),
      volumeSol: (num(r.volume_24h) ?? 0) / LAMPORTS,
    };
  });

export const parseGlowpad = (body: unknown) =>
  parse(body, 'glowpad', (r) => ({ tx: r.createdSig, seconds: num(r.createdAt), mcapSol: num(r.mcapSol), volumeSol: num(r.volumeSol24h) }));

export const fetchStackUp = async () => parseStackUp(await getJson(`${STACKUP_API}/tokens?sort=new&limit=200`));
export const fetchGlowpad = async () => parseGlowpad(await getJson(`${GLOWPAD_API}/coins?sort=new&limit=100`));

export type Sort = 'new' | 'volume' | 'mcap';

export function selectCoins(coins: Coin[], { query, pad, sort }: { query: string; pad: PadId | 'all'; sort: Sort }): Coin[] {
  const q = query.trim().replace(/^\$/, '');
  const lower = q.toLowerCase();
  const value = { new: (c: Coin) => c.launchedAt, volume: (c: Coin) => c.volumeSol, mcap: (c: Coin) => c.mcapSol ?? -1 }[sort];
  return coins
    .filter((c) => (pad === 'all' || c.pad === pad) && (!q || c.mint === q || c.name.toLowerCase().includes(lower) || c.symbol.toLowerCase().includes(lower)))
    .sort((a, b) => value(b) - value(a));
}

/** How many coins share each ticker, ignoring case. */
export function countTickers(coins: Coin[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const c of coins) counts.set(c.symbol.toLowerCase(), (counts.get(c.symbol.toLowerCase()) ?? 0) + 1);
  return counts;
}

export function formatSol(value: number): string {
  if (value > 0 && value < 0.01) return '<0.01 SOL';
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: value < 10 ? 2 : value < 1000 ? 1 : 0 }).format(value)} SOL`;
}
