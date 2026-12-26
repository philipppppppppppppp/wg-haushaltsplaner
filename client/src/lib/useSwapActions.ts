/* Tauschangebot annehmen, ablehnen, zurückziehen (US-F2-2). */
import { acceptSwap, declineSwap, withdrawSwap } from '../api/swaps';
import type { SwapOffer } from '../api/types';
import { useAction } from './useAction';

function acceptedMessage({ task, counterTask, from }: SwapOffer): string {
  return counterTask
    ? `Getauscht: Du machst jetzt „${task.title}“, ${from.name} „${counterTask.title}“.`
    : `Du übernimmst „${task.title}“.`;
}

export function useSwapActions() {
  const { run, busy } = useAction();
  const act = (swap: SwapOffer, action: () => Promise<SwapOffer>, message: string) =>
    run(String(swap.id), async () => {
      await action();
      return { message };
    });

  return {
    accept: (swap: SwapOffer) => act(swap, () => acceptSwap(swap.id), acceptedMessage(swap)),
    decline: (swap: SwapOffer) => act(swap, () => declineSwap(swap.id), 'Angebot abgelehnt.'),
    withdraw: (swap: SwapOffer) =>
      act(swap, () => withdrawSwap(swap.id), 'Angebot zurückgezogen.'),
    isBusy: (swap: SwapOffer) => busy.has(String(swap.id)),
  };
}
