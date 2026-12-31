import { ed25519 } from '@noble/curves/ed25519.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { base58 } from '@scure/base';

export type AddressCheck =
  | { ok: true; address: string; bytes: Uint8Array; onCurve: boolean }
  | { ok: false; reason: 'empty' | 'secret' | 'characters' | 'length'; message: string };

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]+$/;

/** True when the 32 bytes are a point on the Ed25519 curve, so an Ed25519 key could sign for them. */
export function isOnCurve(bytes: Uint8Array): boolean {
  try {
    ed25519.Point.fromBytes(bytes, true);
    return true;
  } catch {
    return false;
  }
}

export function checkAddress(input: string): AddressCheck {
  const text = input.trim();
  if (!text) return { ok: false, reason: 'empty', message: 'Paste a Solana address first.' };

  // Seed phrases and exported keypair files should never be here. Say so, and let the form wipe them.
  const words = text.split(/[\s,]+/);
  const looksLikePhrase = words.length >= 8 && words.every((w) => /^[a-z]+$/i.test(w));
  const looksLikeKeyFile = /^\[?\s*\d{1,3}(\s*,\s*\d{1,3}){31,}\s*\]?$/.test(text);
  if (looksLikePhrase || looksLikeKeyFile) {
    return {
      ok: false,
      reason: 'secret',
      message: `That looks like a ${looksLikePhrase ? 'seed phrase' : 'private key'}, so we cleared it. Nothing was sent. Only paste a public address.`,
    };
  }
  if (!BASE58.test(text)) {
    return {
      ok: false,
      reason: 'characters',
      message: 'That is not a Solana address. Addresses use letters and numbers only, without 0, O, I or l.',
    };
  }
  // Decoding is quadratic, so bound the length first. 64 bytes is at most 88 characters.
  const bytes = text.length <= 90 ? base58.decode(text) : null;
  if (bytes?.length === 64) {
    return {
      ok: false,
      reason: 'secret',
      message: 'That is 64 bytes, the size of a private key or a transaction signature, so we cleared it. Nothing was sent. Only paste a public address.',
    };
  }
  if (bytes?.length !== 32) {
    return {
      ok: false,
      reason: 'length',
      message: 'That is not a full Solana address. An address is 32 bytes, usually 43 or 44 characters. Check that you copied all of it.',
    };
  }
  return { ok: true, address: text, bytes, onCurve: isOnCurve(bytes) };
}

const PDA_MARKER = new TextEncoder().encode('ProgramDerivedAddress');

export function findProgramAddress(seeds: Uint8Array[], programId: Uint8Array): { address: string; bump: number } {
  for (let bump = 255; bump >= 0; bump--) {
    const h = sha256.create();
    for (const seed of seeds) h.update(seed);
    const hash = h.update(Uint8Array.of(bump)).update(programId).update(PDA_MARKER).digest();
    if (!isOnCurve(hash)) return { address: base58.encode(hash), bump };
  }
  throw new Error('No off-curve address found');
}

export const shorten = (s: string, n = 4) => (s.length > n * 2 + 1 ? `${s.slice(0, n)}…${s.slice(-n)}` : s);
