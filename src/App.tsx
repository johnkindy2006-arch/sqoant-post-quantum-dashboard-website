import { useEffect, useLayoutEffect, useRef } from 'react';
import { Route, Routes, useLocation, useNavigate } from 'react-router';
import { Mark, navIcons } from './components/icons.tsx';
import { Scene, SceneSpot } from './components/Scene.tsx';
import { SubNav } from './components/SubNav.tsx';
import { TransitionLink } from './components/TransitionLink.tsx';
import { isFlick, prefersReducedMotion, useSwipe } from './lib/motion.ts';
import { pageIndex, pages } from './lib/pages.ts';
import { captureLeavingPage, finishSlide, playEnter } from './lib/transition.ts';
import { About } from './pages/About.tsx';
import { Activity } from './pages/Activity.tsx';
import { Coins } from './pages/Coins.tsx';
import { Home } from './pages/Home.tsx';
import { Token } from './pages/Token.tsx';
import { Wallet } from './pages/Wallet.tsx';

function Nav({ current }: { current: number }) {
  return (
    <nav className="nav" aria-label="Main" style={{ '--i': Math.max(0, current) } as React.CSSProperties}>
      {current >= 0 && <i className="nav-thumb" aria-hidden="true" />}
      {pages.map((p, i) => (
        <TransitionLink key={p.path} to={p.path} aria-current={i === current ? 'page' : undefined}>
          {navIcons[p.path]}
          <span>{p.name}</span>
        </TransitionLink>
      ))}
    </nav>
  );
}

/** How much of the screen a slow drag must cover to turn the page. A flick needs less. */
const PAGE_SWIPE = 0.22;

function NotFound() {
  return (
    <div className="intro has-spot">
      <SceneSpot />
      <h1>There is nothing at this address.</h1>
      <p className="lead">The link may be old or mistyped.</p>
      <TransitionLink className="button" to="/">Go to the countdown</TransitionLink>
    </div>
  );
}

export function App() {
  const { pathname, hash, key } = useLocation();
  const navigate = useNavigate();
  const index = pageIndex(pathname);
  const page = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const peek = useRef<HTMLDivElement>(null);
  const previous = useRef(index);
  const firstRender = useRef(true);

  useLayoutEffect(() => {
    document.title = pages[index]?.title ?? 'Page not found | Sqoant';
    const section = hash ? document.getElementById(hash.slice(1)) : null;
    const first = firstRender.current;
    firstRender.current = false;
    if (first || previous.current === index) {
      if (!section) return;
      section.scrollIntoView?.({ behavior: first || prefersReducedMotion() ? 'auto' : 'smooth' });
      if (!first) {
        section.tabIndex = -1;
        section.focus({ preventScroll: true });
      }
      return;
    }
    const direction = Math.sign(index - previous.current);
    previous.current = index;
    window.scrollTo(0, 0);
    section?.scrollIntoView?.({ behavior: 'auto' });
    page.current?.focus({ preventScroll: true });
    if (page.current) playEnter(page.current, direction);
  }, [index, hash, key]);

  // A soft light follows the mouse across panels, and cards lean toward it.
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const light = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const panel = (e.target as Element).closest?.<HTMLElement>('.glow, .flip');
      if (!panel) return;
      const box = panel.getBoundingClientRect();
      panel.style.setProperty('--mx', `${e.clientX - box.left}px`);
      panel.style.setProperty('--my', `${e.clientY - box.top}px`);
      if (!panel.matches('.flip, .milestone')) return;
      panel.style.setProperty('--ry', `${((e.clientX - box.left) / box.width - 0.5) * 14}deg`);
      panel.style.setProperty('--rx', `${(0.5 - (e.clientY - box.top) / box.height) * 10}deg`);
    };
    document.addEventListener('pointermove', light, { passive: true });
    return () => document.removeEventListener('pointermove', light);
  }, []);

  const neighbour = (dx: number) => (index < 0 ? undefined : pages[index - Math.sign(dx)]);
  const drag = (dx: number, settle = false) => {
    const el = page.current;
    const hint = peek.current;
    const to = neighbour(dx);
    // At the first and last page there is nowhere to go, so the page only gives a little.
    const x = to ? dx : dx * 0.22;
    if (el) {
      el.style.transition = settle && !prefersReducedMotion() ? 'transform .22s cubic-bezier(.2,.8,.2,1)' : 'none';
      el.style.transform = x ? `translate3d(${x}px,0,0)` : '';
    }
    if (hint) {
      const progress = Math.min(1, Math.abs(dx) / (window.innerWidth * PAGE_SWIPE));
      hint.textContent = to?.name ?? hint.textContent;
      hint.dataset.side = dx < 0 ? 'right' : 'left';
      hint.dataset.ready = String(progress === 1);
      // The label slides out from the edge of the screen and is whole once letting go would turn the page.
      const hidden = to && dx ? `${(1 - progress) * 100}%` : '100%';
      hint.style.clipPath = dx < 0 ? `inset(0 0 0 ${hidden} round 14px 0 0 14px)` : `inset(0 ${hidden} 0 0 round 0 14px 14px 0)`;
    }
    document.documentElement.style.setProperty('--drag', to ? String(-x / window.innerWidth) : '0');
  };

  useSwipe(stage, {
    ignore: '[data-deck], [data-no-swipe], input, textarea',
    onMove(dx) {
      finishSlide();
      drag(dx);
    },
    onEnd(dx, velocity) {
      const to = neighbour(dx);
      if (to && isFlick(dx, velocity, window.innerWidth, PAGE_SWIPE, 0.25)) {
        captureLeavingPage(dx, true, velocity);
        drag(0);
        void navigate(to.path);
      } else {
        drag(0, true);
      }
    },
    onCancel: () => drag(0, true),
  });

  return (
    <>
      <Scene path={pathname} />
      <a className="skip" href="#content">Skip to content</a>
      <header className="top">
        <TransitionLink to="/" className="brand" aria-label="Sqoant home"><Mark /> Sqoant</TransitionLink>
        <Nav current={index} />
      </header>
      <aside className="status-bar" aria-label="Network status"><i aria-hidden="true" /><p>Post-quantum signatures are not live on Solana mainnet yet.</p></aside>
      {index >= 0 && <SubNav key={pathname} sections={pages[index]!.sections} />}
      <div className="stage" ref={stage}>
        <main className="page" id="content" key={pathname} ref={page} tabIndex={-1}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/activity" element={<Activity />} />
            <Route path="/wallet" element={<Wallet />} />
            <Route path="/coins" element={<Coins />} />
            <Route path="/token" element={<Token />} />
            <Route path="/about" element={<About />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          <footer className="site-foot">
            <p>Sqoant is an independent, read-only site. It is not affiliated with or endorsed by Solana, the Solana Foundation, or Anza.</p>
            <p>It never asks for a wallet connection, a seed phrase, or a private key.</p>
          </footer>
        </main>
      </div>
      <div className="peek" ref={peek} aria-hidden="true" />
    </>
  );
}
