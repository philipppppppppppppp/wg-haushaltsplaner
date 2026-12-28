/* Schnittstelle zwischen dem Spielrahmen (GameFrame) und einem Spiel. */

export interface GameScore {
  score: number;
  /** Was noch kommt, z. B. „Noch 12 Teile“. */
  rest: string;
  /** Protokoll aller Eingaben bis hierher, so wie der Server es nachspielt. */
  log: string;
  /**
   * Läuft gerade ein Zug: rechnet ihn zu Ende und gibt die Punkte, die für `log` gelten. So stimmt,
   * was „Beenden“ mitten in der Bewegung abschickt.
   */
  settle?: () => number;
}

export interface GameProps {
  /** Daraus entsteht die Startlage. */
  seed: number;
  /** Protokoll einer unterbrochenen Partie, sonst leer. Gilt nur beim ersten Anzeigen. */
  log: string;
  /** Beim Start (nach dem Nachspielen) und nach jedem Zug. */
  onScore: (state: GameScore) => void;
  /** Nichts geht mehr. `reason` ist ein Satz für die Person. */
  onDone: (log: string, reason: string) => void;
}
