/* Stand der Partie: erst der eigene Zug, kurz darauf sichtbar die Antwort des Gegners. */
import { useEffect, useRef, useState } from 'react';
import {
  choices,
  createState,
  describeMove,
  encode,
  playMove,
  points,
  replay,
  reply,
  type Choice,
  type State,
} from 'spiele/endspiel';
import type { GameProps } from '../types';
import { moveSprites, spritesOf, type Sprite } from './sprites';
import { endText, restText } from './text';

/** So lange „überlegt“ der Gegner. */
export const REPLY_MS = 400;

interface Party {
  /** Was zu sehen ist. */
  state: State;
  sprites: Sprite[];
  /** Die schon berechnete Antwort, noch nicht gezeigt. */
  answer: State | null;
  news: string;
}

/** Ein unbrauchbares Protokoll beginnt von vorn. */
function restore(seed: number, log: string): Party {
  const state = (log ? replay(seed, log) : null) ?? createState(seed);
  return { state, sprites: spritesOf(state.position.board), answer: null, news: '' };
}

function moved(party: Party, next: State, from: number, to: number) {
  return {
    state: next,
    sprites: moveSprites(party.sprites, next.position.board, from, to),
    text: describeMove(party.state, next, from, to),
  };
}

function answered(party: Party): Party {
  const { from, to } = party.answer!.last!;
  const { text, ...rest } = moved(party, party.answer!, from, to);
  return { ...rest, answer: null, news: `Gegner: ${text}.` };
}

export function useEndspiel({ seed, log, onScore, onDone }: GameProps) {
  const [party, setParty] = useState(() => restore(seed, log));
  const reported = useRef<Party | null>(null);

  useEffect(() => {
    if (party.answer === null) return;
    const timer = setTimeout(() => setParty(answered(party)), REPLY_MS);
    return () => clearTimeout(timer);
  }, [party]);

  useEffect(() => {
    if (reported.current === party) return;
    reported.current = party;
    const { state, answer } = party;
    const packed = encode((answer ?? state).moves);
    // Punkte zählen schon mit der Antwort: So stimmt, was „Beenden“ abschickt.
    onScore({ score: points(answer ?? state), rest: restText(state), log: packed });
    if (!answer && state.outcome !== 'laeuft') onDone(packed, endText(state));
  }, [party, onScore, onDone]);

  const open = party.answer === null ? choices(party.state) : [];

  /** Spielt den Zug von Weiß; die Antwort folgt von selbst. */
  function play({ uci, from, to }: Choice) {
    const next = playMove(party.state, uci);
    if (!next) return;
    const answer = reply(next);
    const { text, ...rest } = moved(party, next, from, to);
    setParty({ ...rest, answer: answer === next ? null : answer, news: `${text}.` });
  }

  return { ...party, open, play };
}
