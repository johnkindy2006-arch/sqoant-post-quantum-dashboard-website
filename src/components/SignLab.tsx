import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Signed } from '../lib/lab.ts';
import { formatNumber } from '../lib/format.ts';
import { useTween } from '../lib/motion.ts';

const PITCH = 5;

/** One square per byte of a real signature, shaded by the byte's value. */
function Bytes({ data, ok, name }: { data: Uint8Array; ok: boolean; name: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const shown = Math.round(useTween(data.length, 1100));
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const cols = Math.max(1, Math.floor(width / PITCH));
  const height = width ? Math.ceil(data.length / cols) * PITCH : PITCH * 2;
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ref.current || !ctx || !width) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    ref.current.width = Math.round(width * dpr);
    ref.current.height = Math.round(height * dpr);
    ctx.scale(dpr, dpr);
    for (let i = 0; i < data.length; i++) {
      const v = data[i]! / 255;
      ctx.fillStyle = i >= shown ? 'rgba(140,150,255,.1)' : ok ? `hsl(${224 + v * 30} ${70 + v * 25}% ${34 + v * 42}%)` : `hsl(${345 + v * 14} 85% ${40 + v * 30}%)`;
      ctx.fillRect((i % cols) * PITCH, Math.floor(i / cols) * PITCH, PITCH - 1, PITCH - 1);
    }
  }, [data, shown, ok, width, height, cols]);
  return <canvas ref={ref} className="lab-bytes" style={{ height }} role="img" aria-label={`${formatNumber(data.length)} squares, one per byte of this ${name} signature.`} />;
}

export function SignLab() {
  const [message, setMessage] = useState('Hello from the quantum future');
  const [signed, setSigned] = useState<{ original: string; run: number; list: Signed[] } | null>(null);
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');

  async function sign(e: FormEvent) {
    e.preventDefault();
    setState('busy');
    try {
      const { signBoth } = await import('../lib/lab.ts');
      setSigned((old) => ({ original: message, run: (old?.run ?? 0) + 1, list: signBoth(message) }));
      setState('idle');
    } catch {
      setState('failed');
    }
  }
  const changed = signed !== null && message !== signed.original;
  const swapLetter = () => setMessage((m) => (m.length ? (m[0] === 'J' ? 'K' : 'J') + m.slice(1) : 'J'));

  return (
    <div className="panel glow lab">
      <form onSubmit={sign}>
        <label htmlFor="lab-message">Message to sign</label>
        <div className="check-row">
          <input id="lab-message" value={message} maxLength={120} autoComplete="off" onChange={(e) => setMessage(e.target.value)} aria-describedby="lab-help" />
          <button type="submit" className="button primary" disabled={state === 'busy'}>{signed ? 'Sign again' : 'Make keys and sign'}</button>
        </div>
        <p id="lab-help" className="hint">This runs in your browser with new throwaway keys. They aren’t a wallet, nothing is sent or saved, and nothing touches Solana.</p>
      </form>
      {state === 'failed' && <p role="alert" className="error">The signing code could not load. Check your connection, then reload the page.</p>}
      {signed && (
        <>
          <div className="grid-2">
            {signed.list.map((s) => {
              const ok = s.matches(message);
              return (
                <section key={`${s.id}-${signed.run}`} className={`lab-result ${ok ? '' : 'is-bad'}`} aria-label={`${s.name} result`}>
                  <h3>{s.name}</h3>
                  <p className="verdict" key={String(ok)}>
                    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path pathLength="1" d={ok ? 'm5 12.500 4.500 4.500L19 7.500' : 'M6.500 6.500l11 11m0-11-11 11'} /></svg>
                    {ok ? 'Signature matches the message' : 'Signature doesn’t match'}
                  </p>
                  <Bytes data={s.signature} ok={ok} name={s.name} />
                  <p className="hint">{formatNumber(s.signature.length)}-byte signature, {formatNumber(s.publicKeyBytes)}-byte public key</p>
                </section>
              );
            })}
          </div>
          <div className="lab-next">
            <p role="status">{changed ? 'The message changed after it was signed, so both signatures fail. That is how a network spots tampering.' : 'Now change the message and watch both signatures fail.'}</p>
            {changed
              ? <button type="button" className="button" onClick={() => setMessage(signed.original)}>Put it back</button>
              : <button type="button" className="button" onClick={swapLetter}>Change one letter</button>}
          </div>
        </>
      )}
    </div>
  );
}
