import { SIGNER_BYTES } from '../data/facts.ts';

export type SignerScheme = keyof typeof SIGNER_BYTES;

export function fit(scheme: SignerScheme, signers: number, limit: number) {
  const used = SIGNER_BYTES[scheme] * signers;
  return { used, left: limit - used, fits: used < limit, share: Math.min(1, used / limit) };
}
