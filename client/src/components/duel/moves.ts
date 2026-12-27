/* Die drei Züge (R6). Die Namen der Icons entsprechen den Werten im Vertrag. */
import type { Move } from "../../api/types";

export const MOVE_LABELS: Record<Move, string> = {
  rock: "Stein",
  paper: "Papier",
  scissors: "Schere",
};

export const BEATS: Record<Move, Move> = {
  rock: "scissors",
  scissors: "paper",
  paper: "rock",
};

/** Reihenfolge der Auswahlknöpfe wie im Prototyp. */
export const MOVES: readonly Move[] = ["rock", "paper", "scissors"];

export const randomMove = (): Move =>
  MOVES[Math.floor(Math.random() * MOVES.length)]!;
