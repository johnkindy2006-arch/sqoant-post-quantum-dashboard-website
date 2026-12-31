import { checkAddress } from './address.ts';

export type TokenState = { live: false } | { live: true; mint: string };

/** Live only with a well-formed mint. A malformed one counts as not live, so a typo is never shown as official. */
export function getTokenState(mint: string | null): TokenState {
  if (!mint) return { live: false };
  const check = checkAddress(mint);
  return check.ok ? { live: true, mint: check.address } : { live: false };
}
