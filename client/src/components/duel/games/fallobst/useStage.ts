/* Verbindet die Partie mit der Zeichenfläche: Größe, Bilder, Farben und Lebensdauer. */
import { useEffect, useRef, useState } from 'react';
import type { GameProps } from '../types';
import { createCamera, type Camera } from './camera';
import { drawScene, type View } from './draw';
import { loadImages, type Images } from './images';
import { createParty, type Party } from './party';
import type { Colors } from './sling';

const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

function colorsOf(element: Element): Colors {
  const style = getComputedStyle(element);
  return {
    rubber: style.getPropertyValue('--wg-on-member').trim(),
    shine: style.getPropertyValue('--wg-on-hero').trim(),
  };
}

/** Passt die Zeichenfläche an ihren Platz an und gibt die Kamera dazu. */
function fit(canvas: HTMLCanvasElement): Camera {
  const { clientWidth: width, clientHeight: height } = canvas;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.getContext('2d')?.setTransform(ratio, 0, 0, ratio, 0, 0);
  return createCamera(width, height);
}

export function useStage({ seed, log, onScore, onDone }: GameProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const camera = useRef<Camera | null>(null);
  const [party, setParty] = useState<Party | null>(null);
  const [news, setNews] = useState('');
  const [turn, setTurn] = useState({ ready: false, shots: 0 });
  const [failed, setFailed] = useState(false);
  // Protokoll und Startzahl gelten nur beim ersten Anzeigen.
  const [start] = useState(() => ({ seed, log }));

  useEffect(() => {
    const element = canvas.current!;
    let images: Images | null = null;
    let current: View | null = null;
    let colors: Colors | null = null;
    let gone = false;
    const paint = (view: View) => {
      current = view;
      const ctx = element.getContext('2d');
      if (!ctx || !images || !camera.current) return;
      colors ??= colorsOf(element);
      drawScene(ctx, camera.current, images, colors, view);
    };
    const created = createParty({
      ...start,
      calm: calm(),
      onScore,
      onDone,
      paint,
      say: setNews,
      ready: (ready, shots) => setTurn({ ready, shots }),
    });
    const resize = () => {
      camera.current = fit(element);
      if (current) paint(current);
    };
    resize();
    const observer = window.ResizeObserver ? new ResizeObserver(resize) : null;
    observer?.observe(element);
    created.start();
    created.redraw();
    setParty(created);
    loadImages().then(
      (loaded) => {
        images = loaded;
        if (!gone) created.redraw();
      },
      () => setFailed(true),
    );
    return () => {
      gone = true;
      observer?.disconnect();
      created.stop();
    };
  }, [start, onScore, onDone]);

  return { canvas, camera, party, news, turn, failed };
}
