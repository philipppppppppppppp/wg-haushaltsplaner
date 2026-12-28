/* Verbindet die Partie mit den Zeichenflächen: Größe, Bilder, Fenster und Lebensdauer. */
import { useEffect, useRef, useState, type RefObject } from 'react';
import { loadGameImages, type ImageState } from '../images';
import type { GameProps } from '../types';
import { createPainter, type Scene } from './draw';
import { loadImages } from './images';
import { createParty, type Hud, type Party } from './party';
import { fieldAt, layoutFor } from './projection';

const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

interface Elements {
  root: HTMLElement;
  field: HTMLElement;
  floor: HTMLCanvasElement;
  top: HTMLCanvasElement;
}

/** Zwei Flächen übereinander und der Maler dazu. */
function createStage({ root, field, floor, top }: Elements) {
  let painter: ReturnType<typeof createPainter> | null = null;
  let last: Scene | null = null;
  let landscape: boolean | null = null;

  function fit() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.round(field.clientWidth * ratio);
    const height = Math.round(field.clientHeight * ratio);
    for (const canvas of [floor, top]) {
      canvas.width = width;
      canvas.height = height;
    }
    painter?.resize(layoutFor(width, height), width, height, ratio);
    if (last) painter?.paint(last);
  }

  return {
    paint(scene: Scene) {
      last = scene;
      painter?.paint(scene);
    },
    fit,
    /** Wahr, wenn sich hoch und quer vertauscht haben (Gerät gedreht). */
    turned() {
      const wide = root.clientWidth > root.clientHeight;
      const turned = landscape !== null && landscape !== wide;
      landscape = wide;
      return turned;
    },
    async load(still: boolean) {
      const images = await loadImages();
      const below = floor.getContext('2d', { alpha: false });
      const above = top.getContext('2d');
      if (!below || !above) return;
      const style = getComputedStyle(root);
      const colors = {
        own: style.getPropertyValue('--tr-spieler').trim(),
        other: style.getPropertyValue('--tr-gegner').trim(),
        font: style.fontFamily || 'sans-serif',
      };
      painter = createPainter(below, above, images, colors, still);
      fit();
    },
  };
}

export interface Refs {
  root: RefObject<HTMLDivElement | null>;
  field: RefObject<HTMLDivElement | null>;
  floor: RefObject<HTMLCanvasElement | null>;
  top: RefObject<HTMLCanvasElement | null>;
}

export function useStage({ seed, log, onScore, onDone }: GameProps, { root, field, floor, top }: Refs) {
  const party = useRef<Party | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [news, setNews] = useState('');
  const [images, setImages] = useState<ImageState>('laedt');
  const retry = useRef<() => void>(() => {});
  // Protokoll und Startzahl gelten nur beim ersten Anzeigen.
  const [start] = useState(() => ({ seed, log }));

  useEffect(() => {
    const stage = createStage({
      root: root.current!,
      field: field.current!,
      floor: floor.current!,
      top: top.current!,
    });
    const created = createParty({ ...start, onScore, onDone, paint: stage.paint, say: setNews, hud: setHud });
    const resize = () => {
      if (stage.turned()) created.pause();
      stage.fit();
    };
    const hide = () => {
      if (document.visibilityState === 'hidden') created.pause();
    };
    resize();
    const observer = window.ResizeObserver ? new ResizeObserver(resize) : null;
    observer?.observe(root.current!);
    observer?.observe(field.current!);
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', created.pause);
    created.start();
    created.redraw();
    party.current = created;
    const loading = loadGameImages(
      () => stage.load(calm()),
      () => {
        created.ready();
        created.redraw();
      },
      setImages,
    );
    retry.current = loading.retry;
    return () => {
      loading.cancel();
      party.current = null;
      observer?.disconnect();
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', created.pause);
      created.stop();
    };
  }, [start, onScore, onDone, root, field, floor, top]);

  /** Punkt des Fensters auf dem Feld; `above` hebt ihn an, damit der Finger ihn nicht verdeckt. */
  const at = (clientX: number, clientY: number, above = 0) => {
    const box = field.current!.getBoundingClientRect();
    const layout = layoutFor(box.width, box.height);
    return fieldAt(layout, clientX - box.left, clientY - box.top - above);
  };

  return { party, hud, news, images, retry: () => retry.current(), at };
}
