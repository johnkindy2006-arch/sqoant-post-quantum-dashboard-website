import { Children, useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { isFlick, useSwipe } from '../lib/motion.ts';
import { Arrow } from './icons.tsx';

/** A row of cards that follows the finger and settles on a card. Arrow buttons and arrow keys do the same. */
export function Deck({ label, children, start = 0 }: { label: string; children: ReactNode; start?: number }) {
  const cards = Children.toArray(children);
  const view = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(start);
  const [last, setLast] = useState(cards.length - 1);
  const [ready, setReady] = useState(false);
  const shown = Math.min(index, last);

  const geometry = useCallback(() => {
    const t = track.current;
    const v = view.current;
    const first = t?.children[0] as HTMLElement | undefined;
    const second = t?.children[1] as HTMLElement | undefined;
    if (!t || !v || !first) return { step: 0, max: 0, width: 0 };
    const step = second ? second.offsetLeft - first.offsetLeft : first.offsetWidth;
    return { step, max: Math.max(0, t.scrollWidth - v.clientWidth), width: first.offsetWidth };
  }, []);
  const offsetFor = useCallback((i: number) => {
    const { step, max } = geometry();
    return -Math.min(i * step, max);
  }, [geometry]);
  const place = useCallback((x: number, animate: boolean) => {
    const t = track.current;
    if (!t) return;
    t.style.transition = animate ? '' : 'none';
    t.style.transform = `translate3d(${x}px,0,0)`;
  }, []);

  useLayoutEffect(() => {
    const v = view.current;
    if (!v) return;
    const measure = () => {
      const { step, max } = geometry();
      setLast(step ? Math.min(cards.length - 1, Math.ceil(max / step - 0.02)) : cards.length - 1);
    };
    measure();
    if (typeof ResizeObserver !== 'function') return;
    const ro = new ResizeObserver(() => {
      measure();
      setReady(false);
    });
    ro.observe(v);
    return () => ro.disconnect();
  }, [cards.length, geometry]);

  // The first placement and any resize jump into position. Everything after that glides.
  useLayoutEffect(() => {
    place(offsetFor(shown), ready);
    if (!ready) {
      const frame = requestAnimationFrame(() => setReady(true));
      return () => cancelAnimationFrame(frame);
    }
  }, [shown, ready, offsetFor, place]);

  const go = (i: number) => setIndex(Math.max(0, Math.min(last, i)));

  useSwipe(view, {
    onMove(dx) {
      const base = offsetFor(shown);
      const { max } = geometry();
      const x = base + dx;
      // Past either end the deck resists instead of stopping dead.
      place(x > 0 ? x * 0.3 : x < -max ? -max + (x + max) * 0.3 : x, false);
    },
    onEnd(dx, velocity) {
      const { step, width } = geometry();
      let next = shown;
      if (step && isFlick(dx, velocity, width)) next = shown - Math.sign(dx) * Math.max(1, Math.round(Math.abs(dx) / step));
      next = Math.max(0, Math.min(last, next));
      place(offsetFor(next), true);
      setIndex(next);
    },
    onCancel: () => place(offsetFor(shown), true),
  });

  return (
    <div
      className="deck"
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      data-deck
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(shown + 1);
        else if (e.key === 'ArrowLeft') go(shown - 1);
        else return;
        e.preventDefault();
      }}
    >
      <div className="deck-view" ref={view}>
        <ul className="deck-track" ref={track}>
          {cards.map((card, i) => (
            <li key={i} className="deck-card" onFocus={(e) => e.target.matches(':focus-visible') && go(i)}>{card}</li>
          ))}
        </ul>
      </div>
      {last > 0 && (
        <div className="deck-controls">
          <button type="button" className="round" aria-label="Previous card" aria-disabled={shown === 0} onClick={() => go(shown - 1)}><Arrow back /></button>
          <div className="deck-progress" aria-hidden="true"><i style={{ transform: `scaleX(${(shown + 1) / (last + 1)})` }} /></div>
          <button type="button" className="round" aria-label="Next card" aria-disabled={shown === last} onClick={() => go(shown + 1)}><Arrow /></button>
        </div>
      )}
    </div>
  );
}
