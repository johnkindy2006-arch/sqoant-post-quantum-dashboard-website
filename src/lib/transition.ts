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
}
let leaving: Leaving | null = null;

const EASE = 'cubic-bezier(.2,.8,.2,1)';

export function captureLeavingPage(offset = 0, swiped = false) {
  leaving?.layer.remove();
  leaving = null;
  const page = document.querySelector<HTMLElement>('.page');
  if (!page || prefersReducedMotion() || typeof page.animate !== 'function') return;
  const rect = page.getBoundingClientRect();
  const copy = page.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  copy.removeAttribute('id');
  copy.classList.add('page-copy');
  Object.assign(copy.style, {
    position: 'absolute', transform: 'none', margin: '0',
    top: `${rect.top}px`, left: `${rect.left}px`, width: `${rect.width}px`,
  });
  // Canvas pixels are not cloned with the element.
  const originals = page.querySelectorAll('canvas');
  copy.querySelectorAll('canvas').forEach((c, i) => {
    const from = originals[i];
    if (from?.width && from.height) c.getContext('2d')?.drawImage(from, 0, 0);
  });
  const layer = document.createElement('div');
  layer.className = 'leaving';
  layer.setAttribute('aria-hidden', 'true');
  layer.inert = true;
  layer.append(copy);
  leaving = { layer, copy, offset, swiped };
}

export function playEnter(page: HTMLElement, direction: number) {
  const from = leaving;
  leaving = null;
  if (prefersReducedMotion() || direction === 0 || typeof page.animate !== 'function') return;
  if (from?.swiped) {
    const width = window.innerWidth;
    document.body.append(from.layer);
    const timing = { duration: 340, easing: EASE };
    from.copy
      .animate([{ transform: 'none' }, { transform: `translateX(${-direction * width - from.offset}px)` }], timing)
      .finished.finally(() => from.layer.remove());
    page.animate([{ transform: `translateX(${direction * width + from.offset}px)` }, { transform: 'none' }], timing);
    return;
  }
  if (from) {
    document.body.append(from.layer);
    from.copy
      .animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-direction * 36}px)` }], {
        duration: 160, easing: 'ease-out', fill: 'forwards',
      })
      .finished.finally(() => from.layer.remove());
  }
  page.animate([{ opacity: 0.25, transform: `translateX(${direction * 56}px)` }, { opacity: 1, transform: 'none' }], {
    duration: 320, easing: EASE,
  });
}
