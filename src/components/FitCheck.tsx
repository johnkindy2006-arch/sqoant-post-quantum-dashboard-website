import { useState } from 'react';
import { FACTS_CHECKED, LIMITS, SIGNER_BYTES, sources } from '../data/facts.ts';
import { fit, type SignerScheme } from '../lib/fit.ts';
import { formatNumber } from '../lib/format.ts';
import { AnimatedNumber } from './Number.tsx';
import { Panel } from './Panel.tsx';

const NAMES: Record<SignerScheme, string> = { 'ml-dsa-44': 'ML-DSA-44', ed25519: 'Ed25519' };
const KEYS = Object.keys(NAMES) as SignerScheme[];
const MAX = 5;

/** How much of a transaction is used up by signatures alone. */
export function FitCheck() {
  const [scheme, setScheme] = useState<SignerScheme>('ml-dsa-44');
  const [signers, setSigners] = useState(2);
  return (
    <Panel id="fit" title="Will your signatures fit?" source={sources.simd759} freshness={{ kind: 'published', checked: FACTS_CHECKED }}>
      <p>Every approval takes space in a transaction. Choose who signs and see what is left for the transaction itself.</p>
      <div className="fit-inputs">
        <fieldset className="tabs" style={{ '--n': 2, '--i': KEYS.indexOf(scheme) } as React.CSSProperties}>
          <legend className="sr-only">Signature type</legend>
          <i className="tabs-thumb" aria-hidden="true" />
          {KEYS.map((k) => (
            <label key={k} className={k === scheme ? 'is-on' : ''}>
              <input type="radio" name="fit-scheme" className="sr-only" checked={k === scheme} onChange={() => setScheme(k)} />{NAMES[k]}
            </label>
          ))}
        </fieldset>
        <label className="range" data-no-swipe>
          <span>Signers <strong>{signers}</strong></span>
          <input type="range" min={1} max={MAX} value={signers} onChange={(e) => setSigners(Number(e.target.value))} style={{ '--fill': `${((signers - 1) / (MAX - 1)) * 100}%` } as React.CSSProperties} />
        </label>
      </div>
      <p className="big"><AnimatedNumber value={SIGNER_BYTES[scheme] * signers} /> <small>bytes of signatures and keys</small></p>
      <ul className="fits">
        {LIMITS.map((l) => {
          const f = fit(scheme, signers, l.bytes);
          return (
            <li key={l.name} className={f.fits ? '' : 'is-over'}>
              <p><strong>{l.name}</strong> <span className="hint">{l.when}</span><span className="fit-left">{f.fits ? `${formatNumber(f.left)} bytes left` : 'Doesn’t fit'}</span></p>
              <div className="meter"><i style={{ transform: `scaleX(${f.share})` }} /></div>
            </li>
          );
        })}
      </ul>
      <p className="hint">
        Sizes use the typed transaction format proposed in SIMD-0759, which isn’t live on mainnet. The 8 KB limit is from <a href={sources.simd742.url} target="_blank" rel="noreferrer">SIMD-0742</a> and the 12 KB one from the <a href={sources.roadmap.url} target="_blank" rel="noreferrer">roadmap</a>, counted here as 12,288 bytes.
      </p>
    </Panel>
  );
}
