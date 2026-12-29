/* Verbindet die Partie mit der Zeichenfläche: Größe, Bilder, Farben und Lebensdauer. */
import { useEffect, useRef, useState } from 'react';
import { loadGameImages, type ImageState } from '../images';
import type { GameProps } from '../types';
import { createCamera, type Camera } from './camera';
import { createBackdrop, drawScene, type View } from './draw';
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

const pixelRatio = () => Math.min(2, window.devicePixelRatio || 1);

/** Passt die Zeichenfläche an ihren Platz an und gibt die Kamera dazu. */
function fit(canvas: HTMLCanvasElement): Camera {
  const { clientWidth: width, clientHeight: height } = canvas;
  const ratio = pixelRatio();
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
  const [state, setState] = useState<ImageState>('laedt');
  const retry = useRef<() => void>(() => {});
  // Protokoll und Startzahl gelten nur beim ersten Anzeigen.
  const [start] = useState(() => ({ seed, log }));

  useEffect(() => {
    const element = canvas.current!;
    let images: Images | null = null;
    let current: View | null = null;
    let colors: Colors | null = null;
    let backdrop: HTMLCanvasElement | null = null;
    const paint = (view: View) => {
      current = view;
      const ctx = element.getContext('2d');
      if (!ctx || !images || !camera.current || !element.width || !element.height) return;
      colors ??= colorsOf(element);
      backdrop ??= createBackdrop(element, pixelRatio(), camera.current, images);
      drawScene(ctx, camera.current, images, colors, view, backdrop);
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
      backdrop = null;
      if (current) paint(current);
    };
    resize();
    const observer = window.ResizeObserver ? new ResizeObserver(resize) : null;
    observer?.observe(element);
    created.start();
    created.redraw();
    // Geschossen wird erst, wenn man den Garten sieht.
    const loading = loadGameImages(
      loadImages,
      (loaded) => {
        images = loaded;
        created.redraw();
        setParty(created);
      },
      setState,
    );
    retry.current = loading.retry;
    return () => {
      loading.cancel();
      observer?.disconnect();
      created.stop();
    };
  }, [start, onScore, onDone]);

  return { canvas, camera, party, news, turn, images: state, retry: () => retry.current() };
}
