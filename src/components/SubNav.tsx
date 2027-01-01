import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { prefersReducedMotion } from '../lib/motion.ts';
import type { Section } from '../lib/pages.ts';

/** The sub-sections of the current page. Follows the scroll and jumps to a section on click. */
export function SubNav({ sections }: { sections: Section[] }) {
  const nav = useRef<HTMLElement>(null);
  const thumb = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  /** A section near the end may never reach the top, so a clicked one stays marked until the reader scrolls on. */
  const pinned = useRef(false);

  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      if (pinned.current) return;
      const line = (nav.current?.getBoundingClientRect().bottom ?? 0) + 90;
      let now = 0;
      sections.forEach(({ id }, i) => {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) now = i;
      });
      const { scrollHeight, clientHeight } = document.documentElement;
      if (scrollY > 0 && scrollY + clientHeight >= scrollHeight - 2) now = sections.length - 1;
      setActive(now);
    };
    const queue = () => void (frame ||= requestAnimationFrame(read));
    const unpin = () => void (pinned.current = false);
    read();
    const byHand = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const;
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    byHand.forEach((e) => addEventListener(e, unpin, { passive: true }));
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('scroll', queue);
      removeEventListener('resize', queue);
      byHand.forEach((e) => removeEventListener(e, unpin));
    };
  }, [sections]);

  useLayoutEffect(() => {
    const bar = nav.current;
    const place = () => {
      const link = bar?.querySelectorAll<HTMLElement>('a')[active];
      if (!bar || !link || !thumb.current) return;
      thumb.current.style.width = `${link.offsetWidth}px`;
      thumb.current.style.transform = `translateX(${link.offsetLeft}px)`;
      const left = link.offsetLeft - (bar.clientWidth - link.offsetWidth) / 2;
      bar.scrollTo?.({ left, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    };
    place();
    if (!bar) return;
    const ro = new ResizeObserver(place);
    ro.observe(bar);
    return () => ro.disconnect();
  }, [active, sections]);

  return (
    <nav className="subnav" aria-label="On this page" ref={nav}>
      <div className="subnav-row">
        <i className="subnav-thumb" ref={thumb} aria-hidden="true" />
        {sections.map((x, i) => (
          <Link key={x.id} to={{ hash: x.id }} replace aria-current={i === active ? 'location' : undefined} onClick={() => { pinned.current = true; setActive(i); }}>{x.name}</Link>
        ))}
      </div>
    </nav>
  );
}
