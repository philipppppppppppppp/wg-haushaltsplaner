/* Herausforderung ablehnen oder die eigene zurückziehen (AK-F3-1e, AK-F3-2d). */
import { declineDuel, withdrawDuel } from "../api/duels";
import type { UnresolvedDuel } from "../api/types";
import { useAction } from "./useAction";

export function useDuelActions() {
  const { run, busy } = useAction();
  const act = (
    duel: UnresolvedDuel,
    action: () => Promise<unknown>,
    message: string,
  ) =>
    run(String(duel.id), async () => {
      await action();
      return { message };
    });

  return {
    decline: (duel: UnresolvedDuel) =>
      act(
        duel,
        () => declineDuel(duel.id),
        "Duell abgelehnt. Alles bleibt, wie es ist.",
      ),
    withdraw: (duel: UnresolvedDuel) =>
      act(duel, () => withdrawDuel(duel.id), "Duell zurückgezogen."),
    isBusy: (duel: UnresolvedDuel) => busy.has(String(duel.id)),
  };
}
