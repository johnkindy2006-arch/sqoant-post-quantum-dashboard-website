import { useEffect, useRef, useState } from 'react';
import { TARGET_START } from '../lib/countdown.ts';

/** Save the target date or pass the site on. */
export function HeroActions() {
  const [note, setNote] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const say = (text: string) => {
    setNote(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNote(''), 2600);
  };
  async function share() {
    const url = `${location.origin}/`;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'Sqoant', text: 'Solana’s post-quantum countdown.', url });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      say('Link copied');
    } catch {
      say(`Copy this link: ${url}`);
    }
  }
  return (
    <div className="row">
      {Date.now() < TARGET_START && <a className="button primary" href="/solana-post-quantum-target.ics" download>Add to calendar</a>}
      <button type="button" className="button" onClick={() => void share()}>Share</button>
      <p className={`toast ${note ? 'is-on' : ''}`} role="status">{note}</p>
    </div>
  );
}
