import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';

const query = '(prefers-reduced-motion: reduce)';
const media = () => (typeof matchMedia === 'function' ? matchMedia(query) : null);

export const prefersReducedMotion = () => media()?.matches ?? true;

export function useReducedMotion(): boolean {
  return useSyncExternalStore((fn) => {
    const m = media();
    m?.addEventListener('change', fn);
    return () => m?.removeEventListener('change', fn);
  }, prefersReducedMotion);
}

const easeOut = (t: number) => 1 - (1 - t) ** 4;

/** Eases from `start` toward `target`. Returns it at once under reduced motion. */
export function useTween(target: number, ms = 900, start = 0): number {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(reduced ? target : start);
  const current = useRef(value);
  useEffect(() => {
    const from = current.current;
    if (reduced || from === target) {
      current.current = target;
      setValue(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / ms));
      current.current = t === 1 ? target : from + (target - from) * easeOut(t);
      setValue(current.current);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, ms, reduced]);
  return value;
}

interface SwipeHandlers {
  onMove: (dx: number) => void;
  /** velocity in px/ms, signed like dx */
  onEnd: (dx: number, velocity: number) => void;
  onCancel: () => void;
  ignore?: string;
}

const SLOP = 8;

/**
 * Horizontal touch swipes. Vertical scrolling stays with the browser through
 * `touch-action: pan-y`, and taps pass through because nothing is captured
 * until the finger has clearly moved sideways.
 */
export function useSwipe(ref: RefObject<HTMLElement | null>, handlers: SwipeHandlers) {
  const latest = useRef(handlers);
  latest.current = handlers;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let id: number | null = null;
    let active = false;
    let x0 = 0, y0 = 0, lastX = 0, lastT = 0, velocity = 0;

    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' || !e.isPrimary) return;
      const { ignore } = latest.current;
      if (ignore && (e.target as Element).closest(ignore)) return;
      id = e.pointerId;
      active = false;
      x0 = lastX = e.clientX;
      y0 = e.clientY;
      lastT = e.timeStamp;
      velocity = 0;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - x0;
      if (!active) {
        const dy = Math.abs(e.clientY - y0);
        if (dy > SLOP && dy > Math.abs(dx)) id = null;
        if (id === null || Math.abs(dx) < SLOP) return;
        active = true;
        el.setPointerCapture(e.pointerId);
      }
      const dt = e.timeStamp - lastT;
      if (dt > 0) velocity = 0.6 * ((e.clientX - lastX) / dt) + 0.4 * velocity;
      lastX = e.clientX;
      lastT = e.timeStamp;
      latest.current.onMove(dx);
    };
    const finish = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = null;
      if (!active) return;
      active = false;
      if (e.type === 'pointercancel') return latest.current.onCancel();
      // A finger that stopped before lifting is not a flick.
      if (e.timeStamp - lastT > 90) velocity = 0;
      // The browser may still fire a click where the swipe ended. Swallow that one only.
      const swallow = (c: Event) => {
        c.preventDefault();
        c.stopPropagation();
      };
      el.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => el.removeEventListener('click', swallow, { capture: true }), 0);
      latest.current.onEnd(e.clientX - x0, velocity);
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', finish);
    el.addEventListener('pointercancel', finish);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', finish);
      el.removeEventListener('pointercancel', finish);
    };
  }, [ref]);
}

export const isFlick = (dx: number, velocity: number, width: number, distance = 0.28, speed = 0.4) =>
  Math.abs(dx) > width * distance || (Math.abs(velocity) > speed && Math.sign(velocity) === Math.sign(dx));
