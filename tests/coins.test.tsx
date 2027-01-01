import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CoinList } from '../src/components/CoinList.tsx';
import saved from '../src/data/coins.json';
import { coinsLive } from '../src/data/live.ts';
import { cleanText, countTickers, parseGlowpad, parseStackUp, selectCoins } from '../src/lib/coins.ts';
import { checkGlowpad, checkStackUp } from '../src/lib/seals.ts';
import real from './fixtures/seals.json';

const stack = parseStackUp([real.stackupCoin])[0]!;
const glow = parseGlowpad([real.glowpadCoin])[0]!;
const flip = (s: string, i: number) => s.slice(0, i) + (s[i] === 'a' ? 'b' : 'a') + s.slice(i + 1);

afterEach(() => {
  vi.unstubAllGlobals();
  Object.values(coinsLive).forEach((l) => l.reset());
});

describe('launch seals, using real public records', () => {
  it('accepts a StackUp receipt and says it was signed late', () => {
    const seal = checkStackUp(real.stackupReceipt, stack);
    expect(seal).toMatchObject({ verdict: 'valid', scheme: 'ML-DSA-44', late: true });
    expect(seal.checks.filter((c) => c.state === 'skip')).toHaveLength(1);
  });
  it('rejects a StackUp receipt whose record or signature changed', () => {
    const [h, b, s] = real.stackupReceipt.receipt.split('.') as [string, string, string];
    for (const receipt of [`${h}.${flip(b, 40)}.${s}`, `${h}.${b}.${flip(s, 90)}`, `${h}.${b}`, 'nonsense']) {
      expect(checkStackUp({ status: 'signed', receipt }, stack).verdict).toBe('invalid');
    }
  });
  it('accepts a Glowpad seal and rejects a changed one', () => {
    expect(checkGlowpad(real.glowpadSeal, glow)).toMatchObject({ verdict: 'valid', scheme: 'Falcon-512' });
    expect(checkGlowpad({ ...real.glowpadSeal, message: flip(real.glowpadSeal.message, 120) }, glow).verdict).toBe('invalid');
    expect(checkGlowpad({ ...real.glowpadSeal, message: 'zz' }, glow).verdict).toBe('invalid');
  });
  it('does not pass a good signature that belongs to another coin', () => {
    expect(checkStackUp(real.stackupReceipt, { ...stack, mint: glow.mint }).verdict).toBe('differs');
    expect(checkStackUp(real.stackupReceipt, { ...stack, name: 'Something else' }).verdict).toBe('differs');
    expect(checkGlowpad(real.glowpadSeal, { ...glow, mint: stack.mint }).verdict).toBe('differs');
  });
  it('never calls a missing record a failed one', () => {
    expect(checkStackUp({ status: 'pending' }, stack).verdict).toBe('pending');
    expect(() => checkStackUp({}, stack)).toThrow();
    expect(() => checkGlowpad(null, glow)).toThrow();
  });
});

describe('coin lists', () => {
  it('reads units, drops broken rows and refuses an unknown format', () => {
    expect(stack.launchedAt).toBe(1798153024000);
    expect(stack.mcapSol).toBeCloseTo(0.4079474454712491 * (1000 - 73.752296822935));
    expect(stack.volumeSol).toBeCloseTo(94.08, 1);
    expect(parseStackUp([real.stackupCoin, { mint: 'x' }, null])).toHaveLength(1);
    expect(() => parseStackUp([{ mint: 'x' }])).toThrow();
    expect(() => parseGlowpad({ error: 1 })).toThrow();
    expect(parseGlowpad([])).toEqual([]);
  });
  it('cleans creator text', () => {
    expect(cleanText('\u202eSOL\u200b\n', 10)).toBe('SOL');
    expect(cleanText('x'.repeat(50), 5)).toBe('xxxxx…');
  });
  it('searches, sorts and counts shared tickers', () => {
    const all = [stack, glow, { ...glow, mint: 'other', symbol: 'pqc', launchedAt: 1 }];
    expect(selectCoins(all, { query: '$stack', pad: 'all', sort: 'new' })).toEqual([stack]);
    expect(selectCoins(all, { query: glow.mint, pad: 'all', sort: 'new' })).toEqual([glow]);
    expect(selectCoins(all, { query: '', pad: 'glowpad', sort: 'new' })[1]!.mint).toBe('other');
    expect(selectCoins(all, { query: '', pad: 'all', sort: 'mcap' })[0]).toBe(stack);
    expect(countTickers(all).get('pqc')).toBe(2);
  });
});

describe('coin page', () => {
  it('shows the dated snapshot when neither launchpad answers', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    render(<CoinList />);
    expect(await screen.findAllByText('Snapshot')).toHaveLength(2);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(`of ${saved.coins.length} seals check out`);
    expect(screen.getAllByText(/Checked \d+ \w+ 20\d\d/).length).toBeGreaterThan(0);
  });
  it('checks live seals, and keeps one launchpad working when the other is down', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('glowpad')) return new Response('blocked', { status: 403 });
      return Response.json(url.includes('/receipt') ? real.stackupReceipt : [real.stackupCoin]);
    }));
    render(<CoinList />);
    await waitFor(() => expect(screen.getByText('Live')).toBeInTheDocument());
    const card = screen.getByRole('heading', { level: 3, name: 'STACK' }).closest('li')!;
    await waitFor(() => expect(within(card).getByText('Seal checks out')).toBeInTheDocument());
    expect(within(card).getByText(/Signed after the launch/)).toBeInTheDocument();
    expect(screen.getByText('Snapshot')).toBeInTheDocument();
    const user = userEvent.setup();
    const box = screen.getByRole('searchbox');
    await user.type(box, 'zzzz');
    expect(screen.getByText(/No coin here matches/)).toBeInTheDocument();
    await user.clear(box);
    await user.click(box);
    await user.paste('apple river stone cloud table light green house apple river stone cloud');
    expect(screen.getByRole('alert')).toHaveTextContent('seed phrase');
    expect(box).toHaveValue('');
  });
});
