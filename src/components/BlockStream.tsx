import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { sources } from '../data/facts.ts';
import { blocksLive } from '../data/live.ts';
import type { BlockTile } from '../lib/blocks.ts';
import { formatNumber } from '../lib/format.ts';
import { useLive } from '../lib/live.ts';
import { prefersReducedMotion } from '../lib/motion.ts';
import { Cube } from './icons.tsx';
import { Panel, type Freshness } from './Panel.tsx';

const plural = (n: number, word: string) => `${formatNumber(n)} ${word}${n === 1 ? '' : 's'}`;

/** New blocks glide in from the right for as long as it takes the next reading to arrive. */
function Belt({ tiles, paused }: { tiles: BlockTile[]; paused: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  const newest = useRef<number | null>(null);
  const glide = useRef<Animation | null>(null);

  useLayoutEffect(() => {
    const el = track.current;
    const last = tiles.at(-1)?.slot ?? null;
    const before = newest.current;
    newest.current = last;
    if (!el || last === null || last === before || prefersReducedMotion() || typeof el.animate !== 'function') return;
    const [a, b] = el.children as unknown as HTMLElement[];
    const step = a && b ? b.offsetLeft - a.offsetLeft : 0;
    const added = before === null ? 8 : tiles.filter((t) => t.slot > before).length;
    const offset = new DOMMatrix(getComputedStyle(el).transform).m41 + added * step;
    glide.current?.cancel();
    glide.current = el.animate([{ transform: `translateX(${offset}px)` }, { transform: 'none' }], {
      duration: before === null ? 900 : blocksLive.intervalMs, easing: before === null ? 'cubic-bezier(.2,.8,.2,1)' : 'linear',
    });
  }, [tiles]);

  useEffect(() => {
    if (paused) glide.current?.pause();
    else if (glide.current?.playState === 'paused') glide.current.play();
  }, [paused]);

  return (
    <div className="belt" aria-hidden="true">
      <div className="belt-track" ref={track}>
        {tiles.map((t) => (
          <div key={t.slot} className={`block ${t.withMlDsa ? 'has-pq' : t.transactions ? 'has-tx' : ''}`} title={`Block ${formatNumber(t.slot)}: ${plural(t.transactions, 'transaction')}, ${t.withMlDsa} with ML-DSA-44`}>
            {t.transactions > 0 ? <b>{t.transactions}</b> : <Cube />}
          </div>
        ))}
      </div>
    </div>
  );
}

export function BlockStream() {
  const box = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [paused, setPaused] = useState(false);
  // Reads only while someone can see it, to go easy on the public RPC.
  const live = useLive(blocksLive, inView && !paused);
  const freshness: Freshness = live.updatedAt
    ? { kind: 'live', at: live.updatedAt, stale: live.failed }
    : { kind: 'none', loading: !live.failed };
  const tiles = live.data ?? [];
  const last = tiles.at(-1);
  const total = tiles.reduce((n, t) => n + t.transactions, 0);
  const pq = tiles.reduce((n, t) => n + t.withMlDsa, 0);

  useEffect(() => {
    const io = new IntersectionObserver(([entry]) => setInView(entry!.isIntersecting), { rootMargin: '80px' });
    if (box.current) io.observe(box.current);
    return () => io.disconnect();
  }, []);

  return (
    <Panel id="blocks" title="Blocks arriving now" source={sources.edgenet} freshness={freshness} onRetry={() => void blocksLive.retry()} label={paused ? 'Paused' : undefined}>
      <div ref={box} className="stream">
        <Belt tiles={tiles} paused={paused} />
        <ul className="legend">
          <li><i className="has-pq" /> Uses ML-DSA-44</li>
          <li><i className="has-tx" /> Ed25519 only</li>
          <li><Cube /> No transactions</li>
        </ul>
        <div className="stream-foot">
          <p>{last
            ? <>Newest block <strong>{formatNumber(last.slot)}</strong>. The last {tiles.length} held <strong>{plural(total, 'transaction')}</strong>, {formatNumber(pq)} with ML-DSA-44.</>
            : live.failed ? 'No blocks to show.' : 'Reading the newest blocks.'}</p>
          <button type="button" className="button" aria-pressed={paused} onClick={() => setPaused(!paused)}>{paused ? 'Resume' : 'Pause'}</button>
        </div>
        <p className="hint">The number is how many transactions a block holds. Most blocks on a test cluster are empty, and that’s normal.</p>
      </div>
    </Panel>
  );
}
