import type { ReactNode } from 'react';

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

/** A lattice cell with one vector leaving it: a Q. */
export const Mark = ({ size = 26 }: { size?: number }) => (
  <svg viewBox="0 0 32 32" width={size} height={size} fill="none" aria-hidden="true">
    <path d="M16 3 28 10v12l-12 7L4 22V10z" stroke="#8f7bff" strokeWidth="2.6" strokeLinejoin="round" />
    <path d="m16 16 11 11" stroke="#5b9bff" strokeWidth="3.2" strokeLinecap="round" />
    <circle cx="16" cy="16" r="3.2" fill="#eef0ff" />
  </svg>
);

export const navIcons: Record<string, ReactNode> = {
  '/': <Icon><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9.5 2.5h5" /></Icon>,
  '/activity': <Icon><path d="M4 20V11M9.3 20V5M14.7 20v-6M20 20V8" /></Icon>,
  '/wallet': <Icon><circle cx="8" cy="14" r="4.5" /><path d="m11.3 10.7 8-8M16 6l3 3" /></Icon>,
  '/coins': <Icon><circle cx="9" cy="10" r="6" /><path d="M13.500 5.800a6 6 0 1 1-5 10.100" /></Icon>,
  '/token': <Icon><path d="m12 3 8 4.6v8.8L12 21l-8-4.6V7.6z" /><circle cx="12" cy="12" r="2.6" /></Icon>,
  '/about': <Icon><path d="M4 5.5C7 4 10 4.5 12 6c2-1.500 5-2 8-.5V19c-3-1.500-6-1-8 .5-2-1.500-5-2-8-.5zM12 6v13.500" /></Icon>,
};

export const Cube = () => <Icon><path d="m12 3 8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9" /></Icon>;

/** One drawing per tile on the home page. */
export const tileIcons = {
  sign: <Icon><path d="m4 20 1-4.500L16 4.500a2.100 2.100 0 0 1 3 0l.5.5a2.100 2.100 0 0 1 0 3L8.500 19zM14 6.500l3.500 3.500M12.500 20H20" /></Icon>,
  blocks: <Cube />,
  fit: <Icon><path d="M2.500 8h19v8h-19zM6.500 8v3.500M10.200 8v5M13.800 8v3.500M17.500 8v5" /></Icon>,
  scam: <Icon><path d="M12 3c2.500 1.800 5 2.600 8 2.800V11c0 5-3.200 8.300-8 10-4.800-1.700-8-5-8-10V5.800C7 5.600 9.500 4.800 12 3zM12 8v5M12 16.300v.1" /></Icon>,
};

export const Arrow = ({ back = false }: { back?: boolean }) => (
  <Icon><path d={back ? 'M19 12H5m6-6-6 6 6 6' : 'M5 12h14m-6-6 6 6-6 6'} /></Icon>
);
