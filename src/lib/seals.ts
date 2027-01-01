import { falcon512padded } from '@noble/post-quantum/falcon.js';
import { ml_dsa44 } from '@noble/post-quantum/ml-dsa.js';
import { base58, base64, base64urlnopad, hex } from '@scure/base';
import { GLOWPAD_KEY, STACKUP_KEY, STACKUP_KEY_ID } from '../data/launchpad-keys.ts';
import { cleanText, getJson, GLOWPAD_API, STACKUP_API, type Coin } from './coins.ts';

export interface SealCheck {
  label: string;
  /** `skip` means nobody checked it. It never counts as a pass. */
  state: 'pass' | 'fail' | 'skip';
}
export interface Seal {
  verdict: 'valid' | 'differs' | 'invalid' | 'pending';
  scheme: 'ML-DSA-44' | 'Falcon-512';
  signedAt: number | null;
  /** The launchpad says it signed after the launch, not as part of it. */
  late: boolean;
  checks: SealCheck[];
}

const MAINNET = '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d';
const text = new TextEncoder();
const check = (label: string, ok: boolean): SealCheck => ({ label, state: ok ? 'pass' : 'fail' });
const skip = (label: string): SealCheck => ({ label, state: 'skip' });
const attempt = (fn: () => boolean) => {
  try {
    return fn();
  } catch {
    return false;
  }
};
const judge = (signed: boolean, checks: SealCheck[]): Seal['verdict'] => (!signed ? 'invalid' : checks.some((c) => c.state === 'fail') ? 'differs' : 'valid');
const ONCHAIN = skip('Launch transaction on Solana');

/** A receipt is a compact JWS. StackUp signs `header.record` exactly as written. */
export function checkStackUp(reply: unknown, coin: Coin): Seal {
  const { status, receipt } = (reply ?? {}) as { status?: string; receipt?: string };
  const scheme = 'ML-DSA-44';
  if (status === 'pending') return { verdict: 'pending', scheme, signedAt: null, late: false, checks: [] };
  if (typeof receipt !== 'string') throw new Error('StackUp sent no receipt');
  const [head = '', body = '', signature = ''] = receipt.split('.');
  const read = (part: string) => JSON.parse(new TextDecoder().decode(base64urlnopad.decode(part))) as Record<string, never>;
  const key = attempt(() => read(head).alg === scheme && read(head).kid === STACKUP_KEY_ID);
  const signed = attempt(() => ml_dsa44.verify(base64urlnopad.decode(signature), text.encode(`${head}.${body}`), base64urlnopad.decode(STACKUP_KEY)));
  if (!signed) return { verdict: 'invalid', scheme, signedAt: null, late: false, checks: [check('Signature', false), check('Signed with StackUp’s known key', key)] };
  const record = read(body) as unknown as { mint?: string; issued?: { time?: number; retrospective?: boolean }; launch?: { creator?: string; name?: string; symbol?: string; transaction?: string } };
  const launch = record.launch ?? {};
  const checks = [
    check('Signature', true),
    check('Signed with StackUp’s known key', key),
    check('Mint address', record.mint === coin.mint),
    check('Creator', launch.creator === coin.creator),
    check('Name and ticker', (cleanText(launch.name, 40) || 'No name') === coin.name && (cleanText(launch.symbol, 14) || '?') === coin.symbol),
    check('Launch transaction ID', launch.transaction === coin.tx),
    ONCHAIN,
  ];
  return { verdict: judge(true, checks), scheme, signedAt: record.issued?.time ? record.issued.time * 1000 : null, late: record.issued?.retrospective === true, checks };
}

/** 14 bytes of label, genesis hash, slot u64le, mint, creator, then a hash of the terms. */
export function checkGlowpad(reply: unknown, coin: Coin): Seal {
  const { message, signature } = (reply ?? {}) as { message?: string; signature?: string };
  if (typeof message !== 'string' || typeof signature !== 'string') throw new Error('Glowpad sent no seal');
  const scheme = 'Falcon-512';
  const known = 'Signed with Glowpad’s known key';
  const signed = attempt(() => falcon512padded.verify(base64.decode(signature), hex.decode(message), base64.decode(GLOWPAD_KEY)));
  if (!signed) return { verdict: 'invalid', scheme, signedAt: null, late: false, checks: [check('Signature', false), skip(known)] };
  const bytes = hex.decode(message);
  const at = (from: number) => base58.encode(bytes.slice(from, from + 32));
  const checks = [
    check('Signature', true),
    check(known, true),
    check('Made for Solana mainnet', bytes.length === 150 && new TextDecoder().decode(bytes.slice(0, 14)) === 'glowpad-seal-1' && at(14) === MAINNET),
    check('Mint address', at(54) === coin.mint),
    check('Creator', at(86) === coin.creator),
    skip('Name, ticker and fees: Glowpad doesn’t say how it encodes them'),
    ONCHAIN,
  ];
  return { verdict: judge(true, checks), scheme, signedAt: null, late: false, checks };
}

export async function fetchSeal(coin: Coin): Promise<Seal> {
  return coin.pad === 'stackup'
    ? checkStackUp(await getJson(`${STACKUP_API}/tokens/${coin.mint}/receipt`), coin)
    : checkGlowpad(await getJson(`${GLOWPAD_API}/quantum/${coin.mint}`), coin);
}
