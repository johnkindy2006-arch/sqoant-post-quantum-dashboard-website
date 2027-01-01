import type { MouseEvent } from 'react';
import { Link, useLocation, type LinkProps } from 'react-router';
import { captureLeavingPage } from '../lib/transition.ts';

export function TransitionLink({ onClick, ...props }: LinkProps) {
  const { pathname } = useLocation();
  return (
    <Link
      {...props}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(e);
        const plain = e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
        if (plain && !e.defaultPrevented && String(props.to).split('#')[0] !== pathname) captureLeavingPage();
      }}
    />
  );
}
