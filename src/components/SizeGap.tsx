import { useEffect, useRef } from 'react';
import { FACTS_CHECKED, schemes, sources } from '../data/facts.ts';
import { formatDay, formatNumber } from '../lib/format.ts';
import { useReducedMotion } from '../lib/motion.ts';

const TODAY = schemes[0]!.signature;
const NEXT = schemes[1]!.signature;
// 55 x 44 is exactly 2,420 tiles. The 8 x 8 block near the middle is today's 64.
const COLS = 55;
const ROWS = 44;
const SIDE = 8;
const LEFT = 23;
const TOP = 18;

const ease = (t: number) => t * t * (3 - 2 * t);

/** Scrolling zooms out from one signature today to one quantum-safe signature, a tile per byte. */
export function SizeGap() {
  const box = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const section = box.current;
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!section || !el || !ctx) return;
    let frame = 0;
    const draw = () => {
      frame = 0;
      const w = el.clientWidth, h = el.clientHeight;
      const area = section.getBoundingClientRect();
      const sticky = el.parentElement!.getBoundingClientRect();
      const travel = area.height - sticky.height;
      const raw = reduced || travel <= 0 ? 1 : (sticky.top - area.top) / travel;
      const p = ease(Math.max(0, Math.min(1, (raw - 0.08) / 0.78)));
      const dpr = Math.min(2, devicePixelRatio || 1);
      if (el.width !== Math.round(w * dpr)) el.width = Math.round(w * dpr);
      if (el.height !== Math.round(h * dpr)) el.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      // Zoom at a constant rate for the eye: multiply, don't add.
      const close = Math.min(w, h) / (SIDE + 1.5);
      const wide = Math.min(w / (COLS + 2), h / (ROWS + 2));
      const cell = close * (wide / close) ** p;
      const cx = LEFT + SIDE / 2 + (COLS / 2 - LEFT - SIDE / 2) * p;
      const cy = TOP + SIDE / 2 + (ROWS / 2 - TOP - SIDE / 2) * p;
      const gap = Math.max(0.7, cell * 0.14);
      for (let r = 0; r < ROWS; r++) {
        const y = h / 2 + (r - cy) * cell;
        if (y > h || y + cell < 0) continue;
        for (let c = 0; c < COLS; c++) {
          const x = w / 2 + (c - cx) * cell;
          if (x > w || x + cell < 0) continue;
          const today = c >= LEFT && c < LEFT + SIDE && r >= TOP && r < TOP + SIDE;
          const shade = ((c * 73 + r * 151) % 17) / 17;
          ctx.fillStyle = today ? '#fff' : `rgba(190,196,255,${0.2 + shade * 0.34})`;
          ctx.fillRect(x, y, cell - gap, cell - gap);
        }
      }
      if (count.current) count.current.textContent = formatNumber(Math.round(TODAY * (NEXT / TODAY) ** p));
      section.style.setProperty('--p', p.toFixed(3));
    };
    const queue = () => void (frame ||= requestAnimationFrame(draw));
    const ro = new ResizeObserver(queue);
    ro.observe(el);
    addEventListener('scroll', queue, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      removeEventListener('scroll', queue);
    };
  }, [reduced]);

  return (
    <section className="gap" id="scale" aria-labelledby="scale-title" ref={box}>
      <div className="gap-view">
        <div className="gap-copy">
          <h2 id="scale-title">Safer signatures are much bigger.</h2>
          <p className="gap-count" aria-hidden="true"><span ref={count}>{formatNumber(NEXT)}</span> bytes</p>
          <p>A signature today is {TODAY} bytes, the white tiles. One ML-DSA-44 signature is {formatNumber(NEXT)}, about {Math.round(NEXT / TODAY)} times more. That’s why Solana is making room for larger transactions.</p>
          <p className="gap-source">Source: <a href={sources.plan.url} target="_blank" rel="noreferrer">{sources.plan.label}</a>. Checked {formatDay(FACTS_CHECKED)}.</p>
        </div>
        <canvas ref={canvas} aria-hidden="true" />
      </div>
    </section>
  );
}
