import { useEffect, useMemo, useState } from 'react';
import saved from '../data/coins.json';
import { sources } from '../data/facts.ts';
import { coinsLive } from '../data/live.ts';
import { checkAddress, shorten } from '../lib/address.ts';
import { countTickers, formatSol, selectCoins, type Coin, type PadId, type Sort } from '../lib/coins.ts';
import { formatDay } from '../lib/format.ts';
import { useLive } from '../lib/live.ts';
import type { Seal } from '../lib/seals.ts';
import { Badge, updatedText, withFallback } from './Panel.tsx';

const snapshot = saved as unknown as { takenAt: number; coins: Coin[]; seals: Record<string, Seal> };
const PADS: Record<PadId, string> = { stackup: 'StackUp', glowpad: 'Glowpad' };
const SORTS: [Sort, string][] = [['new', 'Newest first'], ['volume', 'Most traded, 24 h'], ['mcap', 'Largest market cap']];
const FIRST = 12;

// Seals never change once signed, so each is fetched and checked once per visit. Failures and pending ones are asked again.
const done = new Map<string, Seal>();

type SealState = Seal | 'checking' | 'failed';

/** Fetches and checks a few seals at a time, so the page stays smooth. */
function useSeals(coins: Coin[], attempt: number): (mint: string) => SealState {
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());
  const [pending, setPending] = useState<ReadonlyMap<string, Seal>>(new Map());
  const [, redraw] = useState(0);
  const key = coins.map((c) => c.mint).join();
  useEffect(() => {
    let live = true;
    const queue = coins.filter((c) => !done.has(c.mint));
    setFailed(new Set());
    const work = async () => {
      for (let coin = queue.shift(); coin && live; coin = queue.shift()) {
        const { mint } = coin;
        try {
          const { fetchSeal } = await import('../lib/seals.ts');
          const seal = await fetchSeal(coin);
          if (seal.verdict !== 'pending') done.set(mint, seal);
          if (live && seal.verdict === 'pending') setPending((old) => new Map(old).set(mint, seal));
          if (live) redraw((n) => n + 1);
        } catch {
          if (live) setFailed((old) => new Set(old).add(mint));
        }
      }
    };
    for (let i = 0; i < 4; i++) void work();
    return () => void (live = false);
    // The list object changes on every refresh. Only a change of coins needs new checks.
  }, [key, attempt]);
  return (mint) => done.get(mint) ?? pending.get(mint) ?? (failed.has(mint) ? 'failed' : 'checking');
}

const CELLS = [[0, 0], [1, 0], [0.5, 0.87], [-0.5, 0.87], [-1, 0], [-0.5, -0.87], [0.5, -0.87]] as const;

/** A picture made from the mint address, so two coins with one name never look the same. */
function CoinArt({ mint }: { mint: string }) {
  const seed = [...mint].slice(0, 18).map((c) => c.charCodeAt(0));
  const hue = 218 + (seed[3]! * 7 + seed[7]!) % 62;
  const hex = (x: number, y: number, r: number) => [0, 1, 2, 3, 4, 5].map((i) => `${(x + r * Math.sin((i * Math.PI) / 3)).toFixed(1)},${(y - r * Math.cos((i * Math.PI) / 3)).toFixed(1)}`).join(' ');
  return (
    <div className="mint-art" aria-hidden="true" style={{ '--h': hue, '--h2': 218 + (seed[5]! * 11 + seed[9]!) % 62 } as React.CSSProperties}>
      <svg viewBox="-50 -50 100 100">
        {CELLS.map(([x, y], i) => <polygon key={i} points={hex(x * 20, y * 20, 11)} fill="#fff" opacity={0.1 + (seed[i + 10]! % 5) * 0.21} />)}
      </svg>
    </div>
  );
}

const VERDICTS: Record<Seal['verdict'], [string, string]> = {
  valid: ['Seal checks out', 'seal-ok'],
  differs: ['Signed, but details differ', 'seal-warn'],
  invalid: ['Signature doesn’t match', 'seal-bad'],
  pending: ['Not signed yet', 'seal-warn'],
};
const STATE = { pass: 'Passed', fail: 'Failed', skip: 'Not checked' } as const;

function CoinCard({ coin, seal, twins, offline }: { coin: Coin; seal: SealState; twins: number; offline: boolean }) {
  const [copied, setCopied] = useState<'' | 'yes' | 'failed'>('');
  const known = typeof seal === 'object' ? seal : null;
  const [label, tone] = known ? VERDICTS[known.verdict] : seal === 'checking' ? ['Checking the seal', 'seal-wait'] : ['Seal couldn’t be fetched', 'seal-warn'];
  async function copy() {
    try {
      await navigator.clipboard.writeText(coin.mint);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
    setTimeout(() => setCopied(''), 2000);
  }
  return (
    <li className="mint-card glow">
      <div className="mint-top">
        <CoinArt mint={coin.mint} />
        <div><h3>{coin.symbol}</h3><p>{coin.name}</p></div>
      </div>
      <p className={`seal ${tone}`}>{label}</p>
      <p className="hint">{PADS[coin.pad]}{known && `, ${known.scheme}`}{offline && known ? `. Checked ${formatDay(new Date(snapshot.takenAt).toISOString())}` : ''}{known?.late ? '. Signed after the launch' : ''}</p>
      <dl>
        <div><dt>Market cap</dt><dd>{coin.mcapSol === null ? 'Unknown' : formatSol(coin.mcapSol)}</dd></div>
        <div><dt>Traded, 24 h</dt><dd>{formatSol(coin.volumeSol)}</dd></div>
        <div><dt>Launched</dt><dd>{formatDay(new Date(coin.launchedAt).toISOString())}</dd></div>
      </dl>
      {twins > 0 && <p className="twins">{twins === 1 ? '1 other coin here uses' : `${twins} other coins here use`} this ticker. Compare the address.</p>}
      {known && known.checks.length > 0 && (
        <details>
          <summary>What was checked</summary>
          <ul className="checks">{known.checks.map((c) => <li key={c.label} className={`is-${c.state}`}><span>{c.label}</span> <b>{STATE[c.state]}</b></li>)}</ul>
        </details>
      )}
      <div className="mint-foot">
        <a className="mono" href={`https://explorer.solana.com/address/${coin.mint}`} target="_blank" rel="noreferrer" >{shorten(coin.mint)}<span className="sr-only">, {coin.symbol} on Solana Explorer</span></a>
        <button type="button" className="link" onClick={() => void copy()}>{copied === 'yes' ? 'Copied' : copied === 'failed' ? 'Couldn’t copy' : 'Copy address'}<span className="sr-only"> of {coin.symbol}, {shorten(coin.mint)}</span></button>
      </div>
    </li>
  );
}

export function CoinList() {
  const stack = useLive(coinsLive.stackup);
  const glow = useLive(coinsLive.glowpad);
  const [query, setQuery] = useState('');
  const [pad, setPad] = useState<PadId | 'all'>('all');
  const [sort, setSort] = useState<Sort>('new');
  const [all, setAll] = useState(false);
  const [warning, setWarning] = useState('');
  const [attempt, setAttempt] = useState(0);

  const from = (id: PadId) => ({ data: snapshot.coins.filter((c) => c.pad === id), at: snapshot.takenAt });
  const lists = { stackup: withFallback(stack, from('stackup')), glowpad: withFallback(glow, from('glowpad')) };
  const coins = [...lists.stackup.data, ...lists.glowpad.data];
  const sealOf = useSeals([...(stack.data ?? []), ...(glow.data ?? [])], attempt);
  const isLive = (c: Coin) => lists[c.pad].freshness.kind === 'live';
  const stateOf = (c: Coin): SealState => (isLive(c) ? sealOf(c.mint) : snapshot.seals[c.mint] ?? 'failed');
  const tickers = useMemo(() => countTickers(coins), [stack.data, glow.data]);

  const found = selectCoins(coins, { query, pad, sort });
  const shown = all ? found : found.slice(0, FIRST);
  const states = coins.map(stateOf);
  const good = states.filter((s) => typeof s === 'object' && s.verdict === 'valid').length;
  const failed = states.filter((s) => s === 'failed').length;
  const waiting = states.includes('checking');

  function search(value: string) {
    const check = checkAddress(value);
    const secret = !check.ok && check.reason === 'secret';
    setWarning(secret ? check.message : '');
    setQuery(secret ? '' : value);
  }

  return (
    <section className="section" id="list" aria-labelledby="list-title">
      <div className="section-head">
        <h2 id="list-title">{good} of {coins.length} seals check out.</h2>
        <p>{waiting ? 'Your browser is checking the signatures now.' : 'These are signature checks, not ratings. Most new coins lose their value.'}</p>
      </div>
      <ul className="coin-sources">
        {(['stackup', 'glowpad'] as const).map((id) => (
          <li key={id}>
            <span>Source: <a href={sources[id].url} target="_blank" rel="noreferrer">{sources[id].label}</a></span>
            <Badge freshness={lists[id].freshness} />
            <span>{updatedText(lists[id].freshness)}</span>
            {(id === 'stackup' ? stack : glow).failed && <button type="button" className="link" onClick={() => void coinsLive[id].retry()} aria-label={`Try ${PADS[id]} again`}>Try again</button>}
          </li>
        ))}
      </ul>
      <div className="coin-tools">
        <label>Name, ticker or address<input type="search" value={query} onChange={(e) => search(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} /></label>
        <label>Launchpad<select value={pad} onChange={(e) => setPad(e.target.value as PadId | 'all')}><option value="all">All</option><option value="stackup">StackUp</option><option value="glowpad">Glowpad</option></select></label>
        <label>Order<select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>{SORTS.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      </div>
      {warning && <p className="error" role="alert">{warning}</p>}
      <p className="sr-only" role="status">{query || pad !== 'all' ? `${found.length} coins match` : ''}</p>
      {failed > 0 && <p className="notice">{failed === 1 ? 'One seal' : `${failed} seals`} couldn’t be fetched, which says nothing about the coin. <button type="button" className="link" onClick={() => setAttempt((n) => n + 1)}>Check again</button></p>}
      {found.length === 0
        ? <p className="empty">{coins.length ? 'No coin here matches. It may come from a launchpad this page doesn’t read.' : 'These launchpads list no coins right now.'}</p>
        : <ul className="mint-grid">{shown.map((c) => <CoinCard key={c.mint} coin={c} seal={stateOf(c)} offline={!isLive(c)} twins={(tickers.get(c.symbol.toLowerCase()) ?? 1) - 1} />)}</ul>}
      {found.length > shown.length && <button type="button" className="button" onClick={() => setAll(true)}>Show all {found.length}</button>}
    </section>
  );
}
