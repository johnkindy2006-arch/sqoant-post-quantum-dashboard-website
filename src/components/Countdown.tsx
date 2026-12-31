import { useEffect, useState } from 'react';
import { getCountdown } from '../lib/countdown.ts';

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function Digit({ value }: { value: number }) {
  return (
    <span className="digit">
      <span className="digit-reel" style={{ transform: `translateY(${-value * 10}%)` }}>
        {DIGITS.map((d) => <span key={d}>{d}</span>)}
      </span>
    </span>
  );
}

function Unit({ value, label, width = 2 }: { value: number; label: string; width?: number }) {
  return (
    <div className="unit">
      <div className="unit-digits">
        {String(value).padStart(width, '0').split('').map((d, i) => <Digit key={i} value={Number(d)} />)}
      </div>
      <div className="unit-label">{label}</div>
    </div>
  );
}

export function Countdown() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    // Re-aim at each second boundary, so the display never drifts or skips.
    const tick = () => {
      setNow(Date.now());
      timer = setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    };
    tick();
    return () => clearTimeout(timer);
  }, []);

  const c = getCountdown(now);
  if (c.phase !== 'before') {
    return (
      <div className="countdown-done" role="status">
        <p className="countdown-word">{c.phase === 'during' ? 'The target month is here.' : 'The target month has passed.'}</p>
        <p>February 2027 was a target, not a promise. Check the official sources below for whether signing is live.</p>
      </div>
    );
  }
  return (
    <div className="countdown">
      <p className="sr-only">{`${c.days} days and ${c.hours} hours until February 2027 begins, UTC.`}</p>
      <div className="countdown-row" aria-hidden="true" data-testid="countdown">
        <Unit value={c.days} label="days" width={c.days > 99 ? 3 : 2} />
        <Unit value={c.hours} label="hours" />
        <Unit value={c.minutes} label="minutes" />
        <Unit value={c.seconds} label="seconds" />
      </div>
    </div>
  );
}
