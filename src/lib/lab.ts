/** Throwaway signatures for the demo on the About page. Keys are random, stay in memory, and are never stored or sent. */
import { ed25519 } from '@noble/curves/ed25519.js';
import { ml_dsa44 } from '@noble/post-quantum/ml-dsa.js';

export interface Signed {
  id: 'ed25519' | 'ml-dsa-44';
  name: string;
  signature: Uint8Array;
  publicKeyBytes: number;
  /** True while `message` is exactly what was signed. */
  matches: (message: string) => boolean;
}

const bytes = (text: string) => new TextEncoder().encode(text);

export function signBoth(message: string): Signed[] {
  const msg = bytes(message);
  const ed = ed25519.keygen();
  const edSig = ed25519.sign(msg, ed.secretKey);
  const pq = ml_dsa44.keygen();
  const pqSig = ml_dsa44.sign(msg, pq.secretKey);
  return [
    { id: 'ed25519', name: 'Ed25519', signature: edSig, publicKeyBytes: ed.publicKey.length, matches: (m) => ed25519.verify(edSig, bytes(m), ed.publicKey) },
    { id: 'ml-dsa-44', name: 'ML-DSA-44', signature: pqSig, publicKeyBytes: pq.publicKey.length, matches: (m) => ml_dsa44.verify(pqSig, bytes(m), pq.publicKey) },
  ];
}
