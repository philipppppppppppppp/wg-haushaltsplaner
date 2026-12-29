/* Verbindet die Fahrt mit der Zeichenfläche: Größe, Bilder, Fenster und Lebensdauer. */
import { useEffect, useRef, useState } from 'react';
import { loadGameImages, type ImageState } from '../images';
import type { GameProps } from '../types';
import { createCamera, follow, type Camera } from './camera';
import { createPainter, type View } from './draw';
import { loadImages } from './images';
import { createParty, type Party, type Phase } from './party';

const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/** Die Zeichenfläche, die Kamera und der Maler dazu. */
function createStage(canvas: HTMLCanvasElement, still: boolean) {
  let camera: Camera = createCamera(1, 1);
  let painter: ReturnType<typeof createPainter> | null = null;
  let last: (View & { speed: number }) | null = null;

  function paint(view: View & { speed: number }, passed: number | null) {
    last = view;
    follow(camera, view, passed, still);
    painter?.(camera, view);
  }

  return {
    paint,
    release: () => painter?.clear(),
    /** Passt die Fläche an ihren Platz an. Wahr, wenn sich hoch und quer vertauscht haben. */
    fit() {
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);
      const turned = camera.width > 1 && camera.width > camera.height !== width > height;
      if (canvas.width !== width || canvas.height !== height) painter?.clear();
      canvas.width = width;
      canvas.height = height;
      camera = createCamera(width, height);
      if (last) paint(last, null);
      return turned;
    },
    async load() {
      const images = await loadImages();
      const ctx = canvas.getContext('2d', { alpha: false });
      if (ctx) painter = createPainter(ctx, images, still);
    },
  };
}

export function useStage({ seed, log, onScore, onDone }: GameProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [party, setParty] = useState<Party | null>(null);
  const [news, setNews] = useState('');
  const [phase, setPhase] = useState<Phase | null>(null);
  const [images, setImages] = useState<ImageState>('laedt');
  const retry = useRef<() => void>(() => {});
  // Protokoll und Startzahl gelten nur beim ersten Anzeigen.
  const [start] = useState(() => ({ seed, log }));

  useEffect(() => {
    const element = canvas.current!;
    const still = calm();
    const stage = createStage(element, still);
    const created = createParty({
      ...start,
      calm: still,
      onScore,
      onDone,
      paint: stage.paint,
      say: setNews,
      phase: setPhase,
    });
    const resize = () => {
      // Drehen des Geräts hält an wie der Hintergrund.
      if (stage.fit()) created.pause();
    };
    // Im Hintergrund steht die Fahrt und wartet danach wieder auf Halten.
    const hide = () => {
      if (document.visibilityState === 'hidden') created.pause();
    };
    resize();
    const observer = window.ResizeObserver ? new ResizeObserver(resize) : null;
    observer?.observe(element);
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', created.pause);
    created.start();
    created.redraw();
    // Gefahren wird erst, wenn man die Bahn sieht.
    const loading = loadGameImages(
      () => stage.load(),
      () => {
        created.redraw();
        setParty(created);
      },
      setImages,
    );
    retry.current = loading.retry;
    return () => {
      loading.cancel();
      observer?.disconnect();
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', created.pause);
      created.stop();
      stage.release();
    };
  }, [start, onScore, onDone]);

  return { canvas, party, news, phase, images, retry: () => retry.current() };
}
