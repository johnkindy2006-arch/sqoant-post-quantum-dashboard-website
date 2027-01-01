import { useEffect, useLayoutEffect, useRef } from 'react';
import { useReducedMotion } from '../lib/motion.ts';
import { startScene, type SceneControl } from '../lib/scene.ts';

/** The backdrop shared by every page. Decorative: hidden from assistive tech and never in the way of a click. */
export function Scene({ path }: { path: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<SceneControl | null>(null);
  const latest = useRef(path);
  const reduced = useReducedMotion();
  latest.current = path;

  useEffect(() => {
    if (!canvas.current) return;
    scene.current = startScene(canvas.current, latest.current, reduced);
    return () => {
      scene.current?.destroy();
      scene.current = null;
    };
  }, [reduced]);
  useLayoutEffect(() => scene.current?.goTo(path), [path]);

  return <div className="scene" aria-hidden="true"><canvas ref={canvas} /></div>;
}

/** Marks where the glass object should sit. */
export const SceneSpot = () => <div className="scene-spot" data-scene aria-hidden="true" />;
