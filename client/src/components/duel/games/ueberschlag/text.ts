/* Was Leiste und Vorlesehilfe sagen. */
import type { EndReason, Ride } from 'spiele/ueberschlag';

/** Auf 10 cm gerundet; nach der Ziellinie 0. */
export const restText = (ride: Ride) =>
  `Noch ${ride.end === 'ziel' ? 0 : Math.round(Math.max(0, ride.track.finish - ride.best) / 10) * 10} cm`;

export const END_TEXT: Record<EndReason, string> = {
  dach: 'Aufs Dach gefallen.',
  sturz: 'In die Lücke gefallen.',
  stillstand: 'Stehen geblieben.',
  ziel: 'Im Ziel.',
  zeit: 'Die Zeit ist um.',
  wechsel: 'Zu oft gedrückt, die Fahrt ist vorbei.',
};

const FLIPS = ['Überschlag', 'Doppelter Überschlag', 'Dreifacher Überschlag'];

export const flipText = (count: number, points: number) =>
  `${FLIPS[Math.min(count, FLIPS.length) - 1]}, ${points} Punkte.`;
