import { prefersReducedMotion } from './motion.ts';

/**
 * Page transitions. Navigation itself is immediate: the new page mounts at once
 * and is interactive while it slides in. The page being left lives on for a
 * moment as an inert picture that cannot be clicked, focused, or read aloud.
 */
interface Leaving {
  layer: HTMLElement;
  copy: HTMLElement;
  offset: number;
  swiped: boolean;
  /** px/ms at release, so a fast flick finishes fast. */
  velocity: number;
}
let leaving: Leaving | null = null;
let entering: Animation[] = [];

/** True while pages slide. Decorative drawing waits, so the slide gets every frame. */
export const isSliding = () => entering.some((a) => a.playState === 'running');

/** Jumps to the end of a running slide, so a new swipe takes hold at once. */
export function finishSlide() {
  entering.forEach((a) => a.finish());
  entering = [];
}

const EASE = 'cubic-bezier(.2,.8,.2,1)';

export function captureLeavingPage(offset = 0, swiped = false, velocity = 0) {
  finishSlide();
  leaving?.layer.remove();
  leaving = null;
  const page = document.querySelector<HTMLElement>('.page');
  if (!page || prefersReducedMotion() || typeof page.animate !== 'function') return;
  const rect = page.getBoundingClientRect();
  // Only what is on screen gets copied. Rows above it become blanks of the same height.
  const copy = page.cloneNode(false) as HTMLElement;
  const originals: HTMLCanvasElement[] = [];
  for (const child of page.children) {
    const box = child.getBoundingClientRect();
    if (box.top > window.innerHeight) break;
    if (box.bottom < 0) {
      const blank = document.createElement('div');
      blank.style.height = `${box.height}px`;
      copy.append(blank);
      continue;
    }
    copy.append(child.cloneNode(true));
    originals.push(...child.querySelectorAll('canvas'));
  }
  copy.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  copy.removeAttribute('id');
  copy.classList.add('page-copy');
  Object.assign(copy.style, {
    position: 'absolute', transform: 'none', margin: '0',
    top: `${rect.top}px`, left: `${rect.left}px`, width: `${rect.width}px`,
  });
  // Canvas pixels are not cloned with the element.
  copy.querySelectorAll('canvas').forEach((c, i) => {
    const from = originals[i];
    if (from?.width && from.height) c.getContext('2d')?.drawImage(from, 0, 0);
  });
  const layer = document.createElement('div');
  layer.className = 'leaving';
  layer.setAttribute('aria-hidden', 'true');
  layer.inert = true;
  layer.append(copy);
  leaving = { layer, copy, offset, swiped, velocity };
}

export function playEnter(page: HTMLElement, direction: number) {
  const from = leaving;
  leaving = null;
  if (prefersReducedMotion() || direction === 0 || typeof page.animate !== 'function') return;
  if (from?.swiped) {
    const width = window.innerWidth;
    const left = width - Math.abs(from.offset);
    const timing = { duration: Math.max(150, Math.min(230, (left / Math.max(Math.abs(from.velocity), 0.1)) * 1.4)), easing: EASE };
    page.classList.add('is-swiped');
    document.body.append(from.layer);
    const out = from.copy.animate([{ transform: 'none' }, { transform: `translateX(${-direction * width - from.offset}px)` }], { ...timing, fill: 'forwards' });
    void out.finished.finally(() => from.layer.remove());
    entering = [out, page.animate([{ transform: `translateX(${direction * width + from.offset}px)` }, { transform: 'none' }], timing)];
    return;
  }
  if (from) {
    document.body.append(from.layer);
    from.copy
      .animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-direction * 36}px)` }], {
        duration: 120, easing: 'ease-out', fill: 'forwards',
      })
      .finished.finally(() => from.layer.remove());
  }
  entering = [page.animate([{ opacity: 0.25, transform: `translateX(${direction * 56}px)` }, { opacity: 1, transform: 'none' }], {
    duration: 220, easing: EASE,
  })];
}
