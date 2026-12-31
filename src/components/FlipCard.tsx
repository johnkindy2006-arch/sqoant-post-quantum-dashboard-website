import { useState, type ReactNode } from 'react';

/** Two faces, one button. The hidden face is inert, so it can't be tabbed to or read out. */
export function FlipCard({ name, front, back }: { name: string; front: ReactNode; back: ReactNode }) {
  const [flipped, setFlipped] = useState(false);
  return (
    <div className={`flip ${flipped ? 'is-flipped' : ''}`}>
      <button type="button" className="flip-hit" aria-pressed={flipped} aria-label={`${name}: ${flipped ? 'show the front' : 'show details'}`} onClick={() => setFlipped(!flipped)} />
      <div className="flip-inner">
        <div className="face glow" inert={flipped}>{front}</div>
        <div className="face face-back" inert={!flipped}>{back}</div>
      </div>
    </div>
  );
}
