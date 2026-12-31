/**
 * Core developers named a month, not a day. The countdown runs to the first
 * moment of that month (UTC) and never implies an exact launch time.
 */
export const TARGET_START = Date.UTC(2027, 1, 1);
export const TARGET_END = Date.UTC(2027, 2, 1);

export type Phase = 'before' | 'during' | 'after';
export interface Countdown {
  phase: Phase;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export function getCountdown(now: number): Countdown {
  const phase: Phase = now < TARGET_START ? 'before' : now < TARGET_END ? 'during' : 'after';
  const left = Math.max(0, Math.ceil((TARGET_START - now) / 1000));
  return {
    phase,
    days: Math.floor(left / 86_400),
    hours: Math.floor(left / 3600) % 24,
    minutes: Math.floor(left / 60) % 60,
    seconds: left % 60,
  };
}
