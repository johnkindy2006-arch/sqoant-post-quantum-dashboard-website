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
  fromSlot: number;
  toSlot: number;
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

/** Newest active minutes, as slot ranges, until about `target` transactions are covered. */
export function pickRanges(samples: PerfSample[], target: number, maxRanges = 4): { from: number; to: number }[] {
  const ranges: { from: number; to: number }[] = [];
  let left = target;
  for (const s of samples) {
    if (left <= 0 || ranges.length === maxRanges) break;
    if (!s.numTransactions || !s.numSlots) continue;
    // In a very busy minute read only its newest slots, so one visit never downloads a flood of blocks.
    const share = Math.min(1, (left * 2) / s.numTransactions);
    ranges.push({ from: s.slot - Math.ceil(s.numSlots * share) + 1, to: s.slot });
    left -= s.numTransactions * share;
  }
  return ranges;
}

export function tally(blocks: { slot: number; block: Block }[]): SchemeSample {
  const txs: SampledTx[] = [];
  for (const { slot, block } of blocks) {
    for (const { transaction } of block.transactions) {
      txs.push({ slot, time: (block.blockTime ?? 0) * 1000, schemes: transaction.signatures.map(schemeOf) });
    }
  }
  txs.sort((a, b) => b.slot - a.slot);
  const withMlDsa = txs.filter((t) => t.schemes.includes('ml-dsa-44')).length;
  const ed25519Only = txs.filter((t) => t.schemes.length > 0 && t.schemes.every((s) => s === 'ed25519')).length;
  const times = txs.map((t) => t.time).filter(Boolean);
  return {
    transactions: txs.length,
    withMlDsa,
    ed25519Only,
    other: txs.length - withMlDsa - ed25519Only,
    fromSlot: txs.at(-1)?.slot ?? 0,
    toSlot: txs[0]?.slot ?? 0,
    fromTime: times.length ? Math.min(...times) : 0,
    toTime: times.length ? Math.max(...times) : 0,
    recent: txs.slice(0, 5),
  };
}

const BLOCKS_PER_BATCH = 60;
const PARALLEL = 3;

/** Reads the newest non-empty blocks in full and counts which signature scheme each transaction used. */
export async function fetchSchemeSample(target = 120, maxRanges?: number): Promise<SchemeSample> {
  const [samples] = await rpcBatch(EDGENET_RPC, [{ method: 'getRecentPerformanceSamples', params: [MAX_SAMPLES] }]);
  if (samples instanceof Error) throw samples;
  const ranges = pickRanges(samples as PerfSample[], target, maxRanges);
  if (!ranges.length) return tally([]);

  const slotLists = await rpcBatch(EDGENET_RPC, ranges.map((r) => ({ method: 'getBlocks', params: [r.from, r.to] })));
  const slots = slotLists.flatMap((l) => {
    if (l instanceof Error) throw l;
    return l as number[];
  });
  const batches: number[][] = [];
  for (let i = 0; i < slots.length; i += BLOCKS_PER_BATCH) batches.push(slots.slice(i, i + BLOCKS_PER_BATCH));

  const blocks: { slot: number; block: Block }[] = [];
  const options = { encoding: 'json', transactionDetails: 'full', maxSupportedTransactionVersion: 2, rewards: false };
  const worker = async () => {
    for (let batch = batches.shift(); batch; batch = batches.shift()) {
      const results = await rpcBatch(EDGENET_RPC, batch.map((slot) => ({ method: 'getBlock', params: [slot, options] })));
      results.forEach((block, i) => {
        // Failing on a missing block keeps a partial read from posing as a full count.
        if (block instanceof Error) throw block;
        if (block) blocks.push({ slot: batch[i]!, block: block as Block });
      });
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  return tally(blocks);
}
