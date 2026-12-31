import { base58, base64 } from '@scure/base';
import { checkAddress, findProgramAddress } from './address.ts';
import { rpc } from './rpc.ts';

/**
 * Read-only client for github.com/solana-program/pq-key-registry.
 * One 74-byte account per wallet, at the PDA ["registry", wallet]:
 *   0 version (1) | 1 bump | 2 wallet[32] | 34 root[32] | 66 updated_slot u64le
 */
export interface RegistryEntry {
  account: string;
  root: string;
  updatedSlot: bigint;
}

const SEED = new TextEncoder().encode('registry');
const ACCOUNT_LEN = 74;

export function registryAddress(wallet: Uint8Array, programId: string): string {
  return findProgramAddress([SEED, wallet], base58.decode(programId)).address;
}

export function parseRegistry(data: Uint8Array, wallet: Uint8Array): Omit<RegistryEntry, 'account'> {
  if (data.length !== ACCOUNT_LEN || data[0] !== 1 || !wallet.every((b, i) => data[2 + i] === b)) {
    throw new Error('The registry account is not in the format we know');
  }
  return {
    root: base64.encode(data.slice(34, 66)),
    updatedSlot: new DataView(data.buffer, data.byteOffset).getBigUint64(66, true),
  };
}

/** The wallet's recorded backup-key commitment, or null if it has none. */
export async function lookupBackupKey(wallet: Uint8Array, programId: string, rpcUrl: string): Promise<RegistryEntry | null> {
  const account = registryAddress(wallet, programId);
  const { value } = await rpc<{ value: { owner: string; data: [string, string] } | null }>(rpcUrl, 'getAccountInfo', [
    account,
    { encoding: 'base64', commitment: 'confirmed' },
  ]);
  // Anyone can send SOL to the address before it is registered, so check who owns it.
  if (!value || value.owner !== programId) return null;
  return { account, ...parseRegistry(base64.decode(value.data[0]), wallet) };
}

export function registryEnabled(programId: string | null, rpcUrl: string | null): boolean {
  return programId !== null && rpcUrl !== null && checkAddress(programId).ok;
}

export const REGISTRY_SOURCE_RAW = 'https://raw.githubusercontent.com/solana-program/pq-key-registry/main/interface/src/lib.rs';

export type ProgramIdStatus = 'placeholder' | 'changed';

/** The official source holds an all-zero placeholder until a program ID exists. */
export function readProgramIdStatus(source: string): ProgramIdStatus {
  return /pub const PROGRAM_ID:\s*\[u8;\s*32\]\s*=\s*\[0(u8)?;\s*32\]/.test(source) ? 'placeholder' : 'changed';
}

export async function fetchProgramIdStatus(): Promise<ProgramIdStatus> {
  const res = await fetch(REGISTRY_SOURCE_RAW, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`GitHub answered with HTTP ${res.status}`);
  return readProgramIdStatus(await res.text());
}
