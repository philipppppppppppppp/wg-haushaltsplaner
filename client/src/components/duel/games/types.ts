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
  /**
   * Zugewinn seit der letzten Meldung, der kurz an der Stelle von „Punkte“ steht. Ohne Angabe ist
   * es der Unterschied der Punkte (bei Überschlag zählt auch jeder Zentimeter, gezeigt wird nur
   * der Überschlag).
   */
  gain?: number;
  /**
   * Läuft das Spiel von selbst weiter: hält es an und meldet den Stand, bevor der Rahmen beim
   * Beenden nachfragt.
   */
  pause?: () => void;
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
