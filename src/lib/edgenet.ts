import { rpcBatch } from './rpc.ts';

/** Solana's public post-quantum test cluster. Its SOL has no value and the cluster can be reset at any time. */
export const EDGENET_RPC = 'https://edgenet.solana.com';

export interface Stats {
  genesisHash: string;
  version: string;
  slot: number;
  totalTransactions: number;
}
export interface Bucket {
  /** Start of the bucket, ms since epoch. Derived from sample length, so accurate to about a minute. */
  start: number;
  transactions: number;
}
export interface Overview {
  stats: Stats;
  buckets: Bucket[];
  /** Minutes covered by the buckets. */
  minutes: number;
}
export type Scheme = 'ml-dsa-44' | 'ed25519' | 'other';
export interface SampledTx {
  slot: number;
  time: number;
  schemes: Scheme[];
}
export interface SchemeSample {
  transactions: number;
  withMlDsa: number;
  ed25519Only: number;
  other: number;
  fromTime: number;
  toTime: number;
  recent: SampledTx[];
}

interface PerfSample {
  slot: number;
  numSlots: number;
  numTransactions: number;
  samplePeriodSecs: number;
}
interface Block {
  blockTime: number | null;
  transactions: { transaction: { signatures: string[] } }[];
}

/**
 * Edgenet returns each v2 signature as base58 of the whole typed signature.
 * For ML-DSA-44 that is 1 scheme byte (0x01) + 1 bump + 1,312 key + 2,420
 * signature = 3,734 bytes, which is always 5,099 base58 characters.
 * Ed25519 is 64 bytes, or 65 with its scheme byte: at most 89 characters.
 */
export function schemeOf(signature: string): Scheme {
  if (signature.length === 5099) return 'ml-dsa-44';
  if (signature.length >= 64 && signature.length <= 89) return 'ed25519';
  return 'other';
}

/** Samples arrive newest first, one per minute. Returns buckets oldest first. */
export function toBuckets(samples: PerfSample[], now: number, perBucket: number): Bucket[] {
  const buckets: Bucket[] = [];
  let end = now;
  for (let i = 0; i + perBucket <= samples.length; i += perBucket) {
    const group = samples.slice(i, i + perBucket);
    end -= group.reduce((ms, s) => ms + s.samplePeriodSecs * 1000, 0);
    buckets.push({ start: end, transactions: group.reduce((n, s) => n + s.numTransactions, 0) });
  }
  return buckets.reverse();
}

const MAX_SAMPLES = 720;
const MINUTES_PER_BUCKET = 30;

export async function fetchOverview(now = Date.now()): Promise<Overview> {
  const results = await rpcBatch(EDGENET_RPC, [
    { method: 'getGenesisHash' },
    { method: 'getVersion' },
    { method: 'getEpochInfo' },
    { method: 'getRecentPerformanceSamples', params: [MAX_SAMPLES] },
  ]);
  for (const r of results) if (r instanceof Error) throw r;
  const [genesisHash, version, epoch, samples] = results as [
    string,
    { 'solana-core': string },
    { absoluteSlot: number; transactionCount: number },
    PerfSample[],
  ];
  const buckets = toBuckets(samples, now, MINUTES_PER_BUCKET);
  return {
    stats: {
      genesisHash,
      version: version['solana-core'],
      slot: epoch.absoluteSlot,
      totalTransactions: epoch.transactionCount,
    },
    buckets,
    minutes: buckets.length * MINUTES_PER_BUCKET,
  };
}

export interface Pick {
  from: number;
  to: number;
  /** How many transactions to read from this minute. */
  take: number;
}

/**
 * Picks minutes at even steps through the period's transactions, not through its
 * time. A minute is picked in proportion to how busy it was, and each pick reads
 * the same number of transactions, so a burst weighs only as much as its real share.
 */
export function pickMinutes(samples: PerfSample[], picks: number, perPick: number): Pick[] {
  const busy = samples.filter((s) => s.numTransactions > 0 && s.numSlots > 0);
  const total = busy.reduce((n, s) => n + s.numTransactions, 0);
  const chosen = new Map<number, Pick>();
  let i = 0;
  let passed = 0;
  for (let k = 0; k < picks && total > 0; k++) {
    const point = ((k + 0.5) / picks) * total;
    while (passed + busy[i]!.numTransactions <= point) passed += busy[i++]!.numTransactions;
    const s = busy[i]!;
    const pick = chosen.get(s.slot) ?? { from: s.slot - s.numSlots + 1, to: s.slot, take: 0 };
    pick.take += perPick;
    chosen.set(s.slot, pick);
  }
  return [...chosen.values()];
}

export function tally(txs: SampledTx[], newest: SampledTx[] = []): SchemeSample {
  const withMlDsa = txs.filter((t) => t.schemes.includes('ml-dsa-44')).length;
  const ed25519Only = txs.filter((t) => t.schemes.length > 0 && t.schemes.every((s) => s === 'ed25519')).length;
  const times = txs.map((t) => t.time).filter(Boolean);
  return {
    transactions: txs.length,
    withMlDsa,
    ed25519Only,
    other: txs.length - withMlDsa - ed25519Only,
    fromTime: times.length ? Math.min(...times) : 0,
    toTime: times.length ? Math.max(...times) : 0,
    recent: newest,
  };
}

const BLOCKS_PER_BATCH = 45;
const PARALLEL = 6;
const NEWEST = 5;

/** Reads blocks in the given order until it has `take` transactions or runs out of blocks. */
async function readTransactions(slots: number[], take: number): Promise<SampledTx[]> {
  const options = { encoding: 'json', transactionDetails: 'full', maxSupportedTransactionVersion: 2, rewards: false };
  const txs: SampledTx[] = [];
  for (let i = 0; i < slots.length && txs.length < take; i += BLOCKS_PER_BATCH) {
    const batch = slots.slice(i, i + BLOCKS_PER_BATCH);
    const blocks = await rpcBatch(EDGENET_RPC, batch.map((slot) => ({ method: 'getBlock', params: [slot, options] })));
    blocks.forEach((result, k) => {
      // Failing on a missing block keeps a partial read from posing as a full sample.
      if (result instanceof Error) throw result;
      const block = result as Block | null;
      for (const { transaction } of block?.transactions ?? []) {
        txs.push({ slot: batch[k]!, time: (block!.blockTime ?? 0) * 1000, schemes: transaction.signatures.map(schemeOf) });
      }
    });
  }
  return txs.slice(0, take);
}

/** Samples transactions from across the last 12 hours and counts which signature scheme each one used. */
export async function fetchSchemeSample(picks = 20, perPick = 8): Promise<SchemeSample> {
  const [result] = await rpcBatch(EDGENET_RPC, [{ method: 'getRecentPerformanceSamples', params: [MAX_SAMPLES] }]);
  if (result instanceof Error) throw result;
  const samples = result as PerfSample[];
  const minutes = pickMinutes(samples, picks, perPick);
  if (!minutes.length) return tally([]);

  // The newest transactions are listed separately and never join the count.
  const latest: Pick[] = [];
  let found = 0;
  for (const s of samples) {
    if (found >= NEWEST) break;
    if (!s.numTransactions) continue;
    latest.push({ from: s.slot - s.numSlots + 1, to: s.slot, take: NEWEST });
    found += s.numTransactions;
  }

  const all = [...minutes, ...latest];
  const slotLists: unknown[] = await rpcBatch(EDGENET_RPC, all.map((p) => ({ method: 'getBlocks', params: [p.from, p.to] })));
  const reads: SampledTx[][] = [];
  const queue = all.map((_, i) => i);
  const worker = async () => {
    for (let i = queue.shift(); i !== undefined; i = queue.shift()) {
      const slots = slotLists[i];
      if (slots instanceof Error) throw slots;
      const order = i < minutes.length ? (slots as number[]) : [...(slots as number[])].reverse();
      reads[i] = await readTransactions(order, all[i]!.take);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  return tally(reads.slice(0, minutes.length).flat(), reads.slice(minutes.length).flat().slice(0, NEWEST));
}
