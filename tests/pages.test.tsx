import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App.tsx';
import { ActivityChart } from '../src/components/ActivityChart.tsx';
import { Countdown } from '../src/components/Countdown.tsx';
import { SchemeShare } from '../src/components/SchemeShare.tsx';
import { overviewLive, programIdLive, sampleLive } from '../src/data/live.ts';
import { TARGET_END, TARGET_START } from '../src/lib/countdown.ts';
import { tally } from '../src/lib/edgenet.ts';
import { Token } from '../src/pages/Token.tsx';
import { Wallet } from '../src/pages/Wallet.tsx';

const WALLET = 'vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg';
const PROGRAM = 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL';
const open = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);

beforeEach(() => {
  [overviewLive, sampleLive, programIdLive].forEach((r) => r.reset());
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('every page', () => {
  it.each(['/', '/activity', '/wallet', '/coins', '/token', '/about'])('%s says post-quantum is not live on mainnet, and is not endorsed', (path) => {
    open(path);
    expect(screen.getByText('Post-quantum signatures are not live on Solana mainnet yet.')).toBeVisible();
    expect(screen.getByText(/not affiliated with or endorsed by Solana, the Solana Foundation, or Anza/)).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });
  it('has a page for unknown addresses', () => {
    open('/nope');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('nothing at this address');
  });
  it('falls back to a dated snapshot when live data fails', async () => {
    open('/');
    expect(await screen.findAllByText(/this is a saved snapshot/)).toHaveLength(2);
    expect(screen.getAllByText(/^Saved \d+ \w+ 202\d, \d\d:\d\d UTC$/)).toHaveLength(2);
    expect(screen.queryByText('Live')).toBeNull();
  });
});

describe('countdown display', () => {
  it('ticks, then changes message at each edge', () => {
    vi.useFakeTimers({ now: TARGET_START - 2000 });
    render(<Countdown />);
    expect(screen.getByTestId('countdown')).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(2100));
    expect(screen.getByText('The target month is here.')).toBeInTheDocument();
    act(() => {
      vi.setSystemTime(TARGET_END);
      vi.advanceTimersByTime(1100);
    });
    expect(screen.getByText('The target month has passed.')).toBeInTheDocument();
  });
});

describe('empty states', () => {
  it('explains an empty sample and an empty chart', () => {
    render(<><SchemeShare sample={tally([])} /><ActivityChart buckets={[]} /><ActivityChart buckets={[{ start: 0, transactions: 0 }]} /></>);
    expect(screen.getByText(/nothing to count yet/)).toBeInTheDocument();
    expect(screen.getAllByText(/No transactions in this period/)).toHaveLength(2);
  });
  it('lets the keyboard read the chart', () => {
    render(<ActivityChart buckets={[{ start: 0, transactions: 3 }, { start: 60_000, transactions: 8 }]} />);
    const chart = screen.getByRole('img');
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    expect(screen.getByText('00:01 to 00:02 UTC: 8 transactions')).toBeInTheDocument();
  });
});

describe('token page', () => {
  it('shows no address before one is provided', () => {
    const { container } = render(<Token mint={null} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('The Sqoant token is not live yet.');
    expect(screen.getByText('None yet')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /copy/i })).toBeNull();
    expect(container.textContent).not.toMatch(/[1-9A-HJ-NP-Za-km-z]{32,}/);
  });
  it('ignores a malformed address', () => {
    render(<Token mint="So111" />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('not live yet');
  });
  it('shows the official address once set', () => {
    render(<Token mint={WALLET} />);
    expect(screen.getByText(WALLET)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Explorer/ })).toHaveAttribute('href', `https://explorer.solana.com/address/${WALLET}`);
  });
});

describe('wallet check', () => {
  const submit = async (text: string) => {
    const user = userEvent.setup();
    const input = screen.getByLabelText('Public Solana address');
    await user.click(input);
    await user.paste(text);
    await user.keyboard('{Enter}');
    return input as HTMLInputElement;
  };
  const rpc = (reply: () => Response) =>
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === 'https://rpc.test') return reply();
      throw new Error('offline');
    }));

  it('ties the error to the field and keeps focus there', async () => {
    render(<Wallet />);
    const input = await submit('not an address!');
    expect(screen.getByRole('alert')).toHaveTextContent('not a Solana address');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveFocus();
  });
  it('wipes a pasted secret and sends nothing', async () => {
    render(<Wallet programId={PROGRAM} rpcUrl="https://rpc.test" />);
    const phrase = 'legal winner thank year wave sausage worth useful legal winner thank yellow';
    const input = await submit(phrase);
    expect(input.value).toBe('');
    expect(document.body.textContent).not.toContain('sausage');
    expect(vi.mocked(fetch).mock.calls.filter(([url]) => url === 'https://rpc.test')).toHaveLength(0);
  });
  it('says it cannot check yet, rather than "no key", while the registry is closed', async () => {
    render(<Wallet programId={null} rpcUrl={null} />);
    await submit(WALLET);
    expect(screen.getByText('Valid address. Backup key: can’t be checked yet.')).toBeInTheDocument();
    expect(screen.queryByText(/No backup key recorded/)).toBeNull();
    expect(JSON.stringify(vi.mocked(fetch).mock.calls)).not.toContain(WALLET);
  });
  it('reports an empty lookup', async () => {
    rpc(() => Response.json([{ id: 0, result: { value: null } }]));
    render(<Wallet programId={PROGRAM} rpcUrl="https://rpc.test" />);
    await submit(WALLET);
    expect(await screen.findByText('No backup key recorded for this wallet.')).toBeInTheDocument();
  });
  it('keeps a failed lookup separate from an empty one', async () => {
    rpc(() => new Response('', { status: 500 }));
    render(<Wallet programId={PROGRAM} rpcUrl="https://rpc.test" />);
    await submit(WALLET);
    expect(await screen.findByText(/says nothing about whether a key is recorded/)).toBeInTheDocument();
  });
  it('has no wallet connection anywhere', () => {
    open('/wallet');
    expect(within(document.body).queryByRole('button', { name: /connect/i })).toBeNull();
  });
});
