/* Alle Sätze und die gebündelten Ansagen. */
import { CARDS, type CardId, type EndReason, type Side } from 'spiele/troedelschlacht';

export const WAITING = 'Gleich geht es los';
export const HINT = 'Karte wählen, dann auf deinen Tisch tippen.';
export const LAST_SECONDS = 'Noch 30 Sekunden.';

export const END_TEXT: Readonly<Record<EndReason, string>> = {
  sieg: 'Du hast die Tischuhr umgeworfen.',
  niederlage: 'Deine Tischuhr ist gefallen.',
  zeit: 'Die Zeit ist um.',
};

/** „1:24“ */
export function timeText(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export const placedText = (side: Side, card: CardId) =>
  side === 0 ? `${CARDS[card].name} gesetzt.` : `Gegner setzt ${CARDS[card].name}.`;

export const missingText = (coins: number) =>
  coins === 1 ? 'Dafür fehlt 1 Münze.' : `Dafür fehlen ${coins} Münzen.`;

/** Uhren haben die Ids 1 bis 6, je Seite zwei Wecker und die Tischuhr. */
export function fallenText(id: number): string {
  const clock = id % 3 === 0 ? 'Tischuhr' : 'Wecker';
  const own = id <= 3;
  if (clock === 'Wecker') return own ? 'Dein Wecker ist gefallen.' : 'Ein Wecker des Gegners ist gefallen.';
  return own ? 'Deine Tischuhr ist gefallen.' : 'Die Tischuhr des Gegners ist gefallen.';
}

/** Höchstens so oft wird angesagt; was dazwischen kommt, wird gesammelt. */
export const NEWS_GAP = 4000;

export function createNews(say: (text: string) => void) {
  let waiting: string[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let quietUntil = 0;

  function flush() {
    clearTimeout(timer);
    timer = undefined;
    if (!waiting.length) return;
    say(waiting.join(' '));
    waiting = [];
    quietUntil = Date.now() + NEWS_GAP;
  }

  return {
    add(text: string) {
      waiting.push(text);
      if (timer !== undefined) return;
      const rest = quietUntil - Date.now();
      if (rest <= 0) flush();
      else timer = setTimeout(flush, rest);
    },
    /** Das Ende wartet nicht. */
    now(text: string) {
      waiting.push(text);
      flush();
    },
    stop() {
      clearTimeout(timer);
      timer = undefined;
    },
  };
}
