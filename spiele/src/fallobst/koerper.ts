/*
 * Starrkörper in der Ebene: konvexe Vielecke und Kreise, Einheit cm, y nach oben. Die Winkel rechnet
 * spiele/lib, damit Server und jeder Browser Bit für Bit dasselbe ergeben.
 */
import { cos, sin } from '../lib/index.js';

export interface Vec {
  x: number;
  y: number;
}

export interface Body {
  /** Schwerpunkt. */
  x: number;
  y: number;
  /** Winkel im Bogenmaß, gegen den Uhrzeigersinn, mit cos und sin dazu. */
  a: number;
  c: number;
  s: number;
  vx: number;
  vy: number;
  w: number;
  circle: boolean;
  /** Ecken gegen den Uhrzeigersinn, vom Schwerpunkt aus; beim Kreis leer. */
  corners: readonly Vec[];
  /** Je Kante (Ecke i nach i + 1) die Normale nach außen. */
  normals: readonly Vec[];
  /** Radius des Kreises um den Schwerpunkt, in den der Körper in jeder Lage passt. */
  reach: number;
  /** Kehrwerte von Masse und Trägheit, beim Tisch 0. */
  im: number;
  ii: number;
  friction: number;
  restitution: number;
  /** Hilfsgeschwindigkeit, die nur Überschneidungen auseinanderschiebt. */
  px: number;
  py: number;
  pw: number;
  asleep: boolean;
  /** So lange schon fast reglos, in Sekunden. */
  quiet: number;
  /** Unter den Tisch gefallen und aus der Welt. */
  gone: boolean;
}

export interface Shape {
  /** Schwerpunkt. */
  x: number;
  y: number;
  /** Ecken eines konvexen Vielecks gegen den Uhrzeigersinn, vom Schwerpunkt aus. */
  corners?: readonly Vec[];
  /** Macht den Körper zum Kreis. */
  radius?: number;
  /** Masse je cm². 0 heißt fest. */
  density: number;
  friction: number;
  restitution: number;
}

const PI = 3.141592653589793;

export const rectangle = (width: number, height: number): Vec[] => [
  { x: -width / 2, y: -height / 2 },
  { x: width / 2, y: -height / 2 },
  { x: width / 2, y: height / 2 },
  { x: -width / 2, y: height / 2 },
];

/** Fläche, Schwerpunkt und Trägheit um den Ursprung (je Masse), aus Dreiecken zum Ursprung. */
export function measure(corners: readonly Vec[]) {
  let area = 0;
  let x = 0;
  let y = 0;
  let second = 0;
  corners.forEach((p, i) => {
    const q = corners[(i + 1) % corners.length]!;
    const cross = p.x * q.y - p.y * q.x;
    area += cross / 2;
    x += (cross * (p.x + q.x)) / 6;
    y += (cross * (p.y + q.y)) / 6;
    second +=
      (cross * (p.x * p.x + p.x * q.x + q.x * q.x + p.y * p.y + p.y * q.y + q.y * q.y)) / 12;
  });
  return { area, x: x / area, y: y / area, spread: second / area };
}

const length = ({ x, y }: Vec) => Math.sqrt(x * x + y * y);

function normalsOf(corners: readonly Vec[]): Vec[] {
  return corners.map((p, i) => {
    const q = corners[(i + 1) % corners.length]!;
    const edge = { x: q.x - p.x, y: q.y - p.y };
    const size = length(edge);
    return { x: edge.y / size, y: -edge.x / size };
  });
}

export function createBody(shape: Shape): Body {
  const { density, corners = [], radius = 0 } = shape;
  const circle = radius > 0;
  const form = circle ? { area: PI * radius * radius, spread: (radius * radius) / 2 } : measure(corners);
  const mass = density * form.area;
  const inertia = mass * form.spread;
  return {
    x: shape.x,
    y: shape.y,
    a: 0,
    c: 1,
    s: 0,
    vx: 0,
    vy: 0,
    w: 0,
    circle,
    corners,
    normals: normalsOf(corners),
    reach: circle ? radius : Math.max(...corners.map(length)),
    im: mass > 0 ? 1 / mass : 0,
    ii: inertia > 0 ? 1 / inertia : 0,
    friction: shape.friction,
    restitution: shape.restitution,
    px: 0,
    py: 0,
    pw: 0,
    asleep: false,
    quiet: 0,
    gone: false,
  };
}

export function setAngle(body: Body, angle: number): void {
  body.a = angle;
  body.c = cos(angle);
  body.s = sin(angle);
}
