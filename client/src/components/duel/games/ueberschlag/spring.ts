/*
 * Federung: Der Körper sackt nach einer Landung kurz zu den Rädern hin. Nur Zeichnung, die Regeln
 * wissen davon nichts.
 */
const STIFF = 900;
const DAMP = 26;
/** Weiter federt er nicht (cm). */
const TRAVEL = 0.55;
/** Anteil des Aufpralltempos, mit dem die Feder losläuft. */
const KICK = 0.22;

export interface Spring {
  /** Versatz zum Auto hin nach oben in cm (negativ = gesackt). */
  offset: number;
  speed: number;
}

export const createSpring = (): Spring => ({ offset: 0, speed: 0 });

/** Aufsetzen mit `fall` cm/s nach unten. */
export function kick(spring: Spring, fall: number) {
  spring.speed -= Math.max(0, fall) * KICK;
}

export function settleSpring(spring: Spring, dt: number) {
  spring.speed += (-STIFF * spring.offset - DAMP * spring.speed) * dt;
  spring.offset = Math.max(-TRAVEL, Math.min(TRAVEL, spring.offset + spring.speed * dt));
}
