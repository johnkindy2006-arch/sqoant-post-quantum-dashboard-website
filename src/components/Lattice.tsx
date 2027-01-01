import { useEffect, useRef } from 'react';
import { useReducedMotion } from '../lib/motion.ts';
import { isSliding } from '../lib/transition.ts';

const COLS = 34;
const ROWS = 20;
const RIPPLE_MS = 1800;
const mix = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);

/**
 * A field of lattice points, the structure ML-DSA is built on. It drifts slowly
 * and lifts under the pointer, and a press sends a ring through it. Decorative, so it never takes input itself.
 */
export function Lattice() {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let w = 0, h = 0, frame = 0, visible = true;
    let px = 0.68, py = 0.4, tx = px, ty = py, lift = 0, liftTo = 0;
    let ripples: { x: number; y: number; at: number }[] = [];

    const draw = (time: number) => {
      ctx.clearRect(0, 0, w, h);
      px += (tx - px) * 0.08;
      py += (ty - py) * 0.08;
      lift += (liftTo - lift) * 0.06;
      const t = time / 2600;
      ripples = ripples.filter((r) => time - r.at < RIPPLE_MS);
      const points: [number, number, number][] = [];
      for (let r = 0; r < ROWS; r++) {
        const depth = r / (ROWS - 1);
        const scale = 0.5 + depth * 0.95;
        for (let c = 0; c < COLS; c++) {
          const u = c / (COLS - 1) - 0.5;
          const x = w * (0.5 + u * scale * 1.35);
          const y0 = h * (0.16 + depth * depth * 0.86);
          const wave = Math.sin(c * 0.42 + t + r * 0.3) * Math.cos(r * 0.5 - t * 0.7);
          const near = Math.exp(-(((x - px * w) / (w * 0.13 + 60)) ** 2 + ((y0 - py * h) / (h * 0.24)) ** 2));
          let ring = 0;
          for (const rip of ripples) {
            const age = Math.max(0, time - rip.at) / RIPPLE_MS;
            const far = Math.hypot(x - rip.x, (y0 - rip.y) * 1.7);
            ring += Math.exp(-(((far - age * 1100) / 70) ** 2)) * (1 - age);
          }
          points.push([x, y0 - (wave * 11 + near * (26 + lift * 46) + ring * 34) * scale, Math.min(1, near + ring * 0.8)]);
        }
      }
      for (let r = 0; r < ROWS; r++) {
        const depth = r / (ROWS - 1);
        for (let c = 0; c < COLS; c++) {
          const [x, y, near] = points[r * COLS + c]!;
          const k = c / COLS;
          const rgb = `${mix(91, 158, k)},${mix(150, 112, k)},255`;
          const alpha = 0.1 + depth * 0.32 + near * 0.55;
          if (near > 0.08) {
            ctx.strokeStyle = `rgba(${rgb},${near * 0.5})`;
            ctx.lineWidth = 1;
            for (const j of [c + 1 < COLS ? r * COLS + c + 1 : -1, r + 1 < ROWS ? (r + 1) * COLS + c : -1]) {
              const to = points[j];
              if (!to) continue;
              ctx.beginPath();
              ctx.moveTo(x, y);
              ctx.lineTo(to[0], to[1]);
              ctx.stroke();
            }
          }
          const size = 0.9 + depth * 1.3 + near * 1.8;
          ctx.fillStyle = `rgba(${rgb},${Math.min(1, alpha)})`;
          ctx.fillRect(x - size / 2, y - size / 2, size, size);
        }
      }
    };
    const loop = (time: number) => {
      if (!isSliding()) draw(time);
      frame = requestAnimationFrame(loop);
    };
    const update = () => {
      cancelAnimationFrame(frame);
      if (reduced) draw(4000);
      else if (visible && !document.hidden) frame = requestAnimationFrame(loop);
    };
    const resize = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(reduced ? 4000 : performance.now());
    };
    const point = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      if (e.clientY > box.bottom) return void (liftTo = 0);
      tx = (e.clientX - box.left) / box.width;
      ty = (e.clientY - box.top) / box.height;
      liftTo = 1;
      if (e.type === 'pointerdown' && e.clientY > box.top) ripples.push({ x: e.clientX - box.left, y: e.clientY - box.top, at: performance.now() });
    };
    const ro = new ResizeObserver(resize);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry!.isIntersecting;
      update();
    });
    ro.observe(canvas);
    io.observe(canvas);
    document.addEventListener('visibilitychange', update);
    if (!reduced) window.addEventListener('pointermove', point, { passive: true });
    if (!reduced) window.addEventListener('pointerdown', point, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('pointermove', point);
      window.removeEventListener('pointerdown', point);
    };
  }, [reduced]);

  return <canvas ref={ref} className="lattice" aria-hidden="true" />;
}
