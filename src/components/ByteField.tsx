import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { schemes } from '../data/facts.ts';
import { formatNumber } from '../lib/format.ts';
import { useTween } from '../lib/motion.ts';
import { AnimatedNumber } from './Number.tsx';

const TODAY = schemes[0]!;
const LARGEST = Math.max(...schemes.map((s) => s.signature));

/** One square per byte, drawn to the same scale for every scheme. */
export function ByteField() {
  const [id, setId] = useState('ml-dsa-44');
  const scheme = schemes.find((s) => s.id === id)!;
  const count = Math.round(useTween(scheme.signature, 700, scheme.signature));
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = canvas.current;
    if (!el || typeof ResizeObserver !== 'function') return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx || !size.w) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (el.width !== Math.round(size.w * dpr)) el.width = Math.round(size.w * dpr);
    if (el.height !== Math.round(size.h * dpr)) el.height = Math.round(size.h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.w, size.h);
    // Largest square that lets the biggest signature fit. Columns fill top to bottom, left to right.
    let cell = Math.sqrt((size.w * size.h) / LARGEST);
    while (Math.floor(size.h / cell) * Math.floor(size.w / cell) < LARGEST) cell *= 0.995;
    const rows = Math.floor(size.h / cell);
    const cols = Math.ceil(LARGEST / rows);
    const side = cell - Math.max(0.8, cell * 0.2);
    ctx.fillStyle = 'rgba(140,150,255,.09)';
    for (let i = count; i < LARGEST; i++) ctx.fillRect(Math.floor(i / rows) * cell, (i % rows) * cell, side, side);
    for (let i = 0; i < count; i++) {
      const col = Math.floor(i / rows);
      const t = col / cols;
      ctx.fillStyle = i < TODAY.signature ? '#ffffff' : `hsl(${220 + t * 42} 100% ${66 + t * 4}%)`;
      ctx.fillRect(col * cell, (i % rows) * cell, side, side);
    }
  }, [count, size]);

  const times = scheme.signature / TODAY.signature;
  const onKey = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = schemes[(schemes.indexOf(scheme) + step + schemes.length) % schemes.length]!;
    setId(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  };

  return (
    <div className="bytes">
      <div className="tabs" role="tablist" aria-label="Signature scheme" onKeyDown={onKey} style={{ '--n': schemes.length, '--i': schemes.indexOf(scheme) } as React.CSSProperties}>
        <i className="tabs-thumb" aria-hidden="true" />
        {schemes.map((s) => (
          <button key={s.id} type="button" id={`tab-${s.id}`} role="tab" aria-selected={s.id === id} aria-controls="byte-panel" tabIndex={s.id === id ? 0 : -1} onClick={() => setId(s.id)}>
            {s.name}
          </button>
        ))}
      </div>
      <div id="byte-panel" role="tabpanel" aria-labelledby={`tab-${id}`} tabIndex={0}>
        <div className="bytes-read">
          <p className="big"><AnimatedNumber value={scheme.signature} /> <small>bytes per signature</small></p>
          <p>{scheme.id === 'ed25519' ? 'Every ordinary Solana signature today.' : `${Number.isInteger(times) ? times : `About ${times.toFixed(times < 20 ? 1 : 0)}`} times today’s ${TODAY.signature} bytes.`}</p>
        </div>
        <canvas ref={canvas} className="bytes-canvas" role="img" aria-label={`${formatNumber(scheme.signature)} squares, one per byte of a ${scheme.name} signature. The first ${TODAY.signature} are white to mark the size of an Ed25519 signature.`} />
        <p className="hint"><i className="key-white" /> Each square is one byte. The white ones are the size of a signature today.</p>
      </div>
    </div>
  );
}
