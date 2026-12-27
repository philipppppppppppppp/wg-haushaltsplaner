/* Die Duell-Dialoge einer Seite: herausfordern, spielen, Ergebnis ansehen. */
import { useState } from "react";
import type { FinishedDuel, Id, UnresolvedDuel } from "../../api/types";
import { ChallengeDialog } from "./ChallengeDialog";
import { PlayDialog } from "./PlayDialog";
import { ResultDialog } from "./ResultDialog";

type Open =
  | { kind: "challenge"; taskId?: Id }
  | { kind: "play"; duel: UnresolvedDuel }
  | { kind: "result"; duel: FinishedDuel }
  | null;

export function useDuelDialogs() {
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const show = (duel: FinishedDuel) => setOpen({ kind: "result", duel });
  return {
    challenge: (taskId?: Id) => setOpen({ kind: "challenge", taskId }),
    play: (duel: UnresolvedDuel) => setOpen({ kind: "play", duel }),
    show,
    dialog: (
      <>
        {open?.kind === "challenge" && (
          <ChallengeDialog taskId={open.taskId} onClose={close} />
        )}
        {open?.kind === "play" && (
          <PlayDialog duel={open.duel} onClose={close} onPlayed={show} />
        )}
        {open?.kind === "result" && (
          <ResultDialog duel={open.duel} onClose={close} />
        )}
      </>
    ),
  };
}
