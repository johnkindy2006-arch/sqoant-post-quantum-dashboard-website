import raw from './snapshot.json';
import type { Overview, SchemeSample } from '../lib/edgenet.ts';

/**
 * If the target date moves, also change src/lib/countdown.ts, index.html,
 * scripts/social-card.html and public/solana-post-quantum-target.ics.
 */
/** Everything here was read from the named source on this date. */
export const FACTS_CHECKED = '2026-12-31';

export interface Source {
  label: string;
  url: string;
}

const SIMD = 'https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals';

export const sources = {
  roadmap: {
    label: 'Solana Foundation, 17 Dec 2026',
    url: 'https://solana.com/news/solana-accelerates-post-quantum-roadmap-to-february-including-consensus',
  },
  plan: { label: 'Solana Foundation, 3 Dec 2026', url: 'https://solana.com/news/solana-is-going-post-quantum' },
  update: { label: 'Solana Foundation, 14 Dec 2026', url: 'https://solana.com/news/post-quantum-update-december-14' },
  signing: { label: 'Solana upgrades page', url: 'https://solana.com/upgrades/post-quantum-transaction-signing' },
  simd759: { label: 'SIMD-0759', url: `${SIMD}/0759-typed-transaction-signers.md` },
  simd742: { label: 'SIMD-0742', url: `${SIMD}/0742-increase-txv1-size-limit.md` },
  simd772: { label: 'SIMD-0772', url: `${SIMD}/0772-post-quantum-consensus-safety.md` },
  registry: { label: 'solana-program/pq-key-registry', url: 'https://github.com/solana-program/pq-key-registry' },
  edgenet: { label: 'Edgenet public RPC', url: 'https://edgenet.solana.com' },
  anza: { label: 'Anza, 3 Dec 2026', url: 'https://www.anza.xyz/blog/solanas-post-quantum-path-in-the-ai-era' },
  stackup: { label: 'StackUp read API', url: 'https://stackup.fun/docs' },
  glowpad: { label: 'Glowpad', url: 'https://glowpad.app/coins' },
  pokos: { label: 'Pokos Labs', url: 'https://pokoslabs.pro/' },
  oathpad: { label: 'Oathpad docs', url: 'https://www.oathpad.space/docs' },
  fips204: { label: 'NIST FIPS 204', url: 'https://csrc.nist.gov/pubs/fips/204/final' },
} satisfies Record<string, Source>;

export const snapshot = raw as { takenAt: number; overview: Overview; sample: SchemeSample };

/** The genesis we know started on 23 Dec 2026. A different hash means the cluster was reset again. */
export const KNOWN_GENESIS = { hash: 'AE5oKD8UMTERYvmqBFaUepp6YFXUHzaeZfsxm4swKqFC', started: '2026-12-23T15:30:47Z' };

export interface SignatureScheme {
  id: string;
  name: string;
  aka: string;
  family: string;
  publicKey: number;
  signature: number;
  quantumSafe: boolean;
  /** One sentence for the card back. */
  role: string;
  tradeoff: string;
}

export const schemes: SignatureScheme[] = [
  {
    id: 'ed25519', name: 'Ed25519', aka: 'What Solana uses today', family: 'Elliptic curve',
    publicKey: 32, signature: 64, quantumSafe: false,
    role: 'Signs every ordinary Solana transaction today.',
    tradeoff: 'Tiny and fast, but a large enough quantum computer could forge it.',
  },
  {
    id: 'ml-dsa-44', name: 'ML-DSA-44', aka: 'Also called Dilithium2', family: 'Lattice',
    publicKey: 1312, signature: 2420, quantumSafe: true,
    role: 'First in line for mainnet transaction signing.',
    tradeoff: 'A finished NIST standard that still leaves room for a transaction in 8 KB.',
  },
  {
    id: 'falcon-512', name: 'Falcon-512', aka: 'Also called FN-DSA', family: 'Lattice',
    publicKey: 897, signature: 666, quantumSafe: true,
    role: 'Planned as a backup-key option.',
    tradeoff: 'The smallest of the three, but its NIST standard, FIPS 206, is not final.',
  },
  {
    id: 'slh-dsa-128s', name: 'SLH-DSA-128s', aka: 'FIPS 205', family: 'Hash-based',
    publicKey: 32, signature: 7856, quantumSafe: true,
    role: 'Planned as a backup-key option.',
    tradeoff: 'Relies only on hash functions, but one signature nearly fills an 8 KB transaction.',
  },
];

/** Bytes one signer adds to a typed (v2) transaction, from SIMD-0759: signature, key and type bytes together. */
export const SIGNER_BYTES = { 'ml-dsa-44': 3734, ed25519: 65 } as const;

/** Transaction size limits. Update `when` as each one ships. */
export const LIMITS = [
  { name: '4 KB', bytes: 4096, when: 'Today' },
  { name: '8 KB', bytes: 8192, when: 'Planned, Jan 2027' },
  { name: '12 KB', bytes: 12_288, when: 'Planned, Feb 2027' },
] as const;

export type MilestoneState = 'done' | 'partial' | 'planned';
export interface Milestone {
  when: string;
  title: string;
  body: string;
  state: MilestoneState;
  source: Source;
}

export const milestones: Milestone[] = [
  {
    when: 'Sep 2026', title: 'Transactions grow to 4 KB', state: 'done', source: sources.plan,
    body: 'Transaction v1 raised the limit from 1,232 to 4,096 bytes, making room for bigger signatures.',
  },
  {
    when: 'Oct 2026', title: 'First prototype cluster', state: 'done', source: sources.plan,
    body: 'A private Solana cluster ran with post-quantum signatures at 18.5k transactions per second.',
  },
  {
    when: 'Dec 2026', title: 'Post-quantum multisig on mainnet', state: 'done', source: sources.roadmap,
    body: 'Squads checks ML-DSA-44 and Falcon-512 inside its own program. The transactions carrying them are still signed with Ed25519.',
  },
  {
    when: 'Dec 2026', title: 'Public test cluster opens', state: 'done', source: sources.edgenet,
    body: 'Edgenet lets anyone sign transactions with ML-DSA-44, using test SOL that has no value.',
  },
  {
    when: 'Dec 2026', title: 'Backup-key registry', state: 'partial', source: sources.registry,
    body: 'Planned for December. The code is public, but it is marked as a demo, is unaudited, and has no program ID.',
  },
  {
    when: 'Jan 2027', title: 'Transactions grow to 8 KB', state: 'planned', source: sources.roadmap,
    body: 'SIMD-0742 doubles the limit so an ML-DSA-44 signature fits with room to spare.',
  },
  {
    when: 'Feb 2027', title: 'Transactions grow to 12 KB', state: 'planned', source: sources.roadmap,
    body: 'A second increase on the roadmap, a month after the first.',
  },
  {
    when: 'Feb 2027', title: 'Post-quantum signing on mainnet', state: 'planned', source: sources.roadmap,
    body: 'SIMD-0759 lets an ML-DSA-44 key approve a transaction and pay its fee, with no Ed25519 involved.',
  },
  {
    when: 'Feb 2027', title: 'Consensus safety', state: 'planned', source: sources.roadmap,
    body: 'SIMD-0772 adds ML-DSA-44 votes, so a finalized block stays final even if today’s cryptography breaks.',
  },
  {
    when: 'End of 2027', title: 'Quantumglow', state: 'planned', source: sources.roadmap,
    body: 'Replaces the signatures inside consensus with hash-based ones, so the network can also keep running.',
  },
];
