/* „WG verlassen“ sagt vorher, was passiert; es gibt kein Zurück (AK-A-6a bis 6c, R10). */
import type { Id, Member, WgLeft } from '../../api/types';
import { leaveWg } from '../../api/wg';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useToast } from '../../components/toastContext';
import { useSession } from '../../lib/session';
import { useRefreshWgOnOpen } from '../../lib/wg';

const FINAL = 'Das lässt sich nicht rückgängig machen.';

/** `members` in Beitrittsreihenfolge, so wie der Server sie liefert. */
function consequences(members: Member[], ownId: Id): string {
  const others = members.filter((member) => member.id !== ownId);
  if (others.length === 0) {
    return `Du bist das letzte Mitglied. Die WG wird mit allen Aufgaben, Ausgaben und Listen gelöscht. ${FINAL}`;
  }
  const own = members.find((member) => member.id === ownId);
  const successor =
    own?.role === 'admin' && !others.some((member) => member.role === 'admin')
      ? ` ${others[0]!.name} wird Admin, weil sonst niemand die WG verwaltet.`
      : '';
  return `Deine offenen Aufgaben gehen an die anderen, offene Tausch-Angebote und Duelle mit dir verfallen.${successor} ${FINAL}`;
}

function leftMessage({ wgDeleted, reassignedCount }: WgLeft): string {
  if (wgDeleted) return 'Du hast die WG verlassen. Sie wurde gelöscht.';
  if (reassignedCount === 0) return 'Du hast die WG verlassen.';
  const moved = reassignedCount === 1 ? 'Eine Aufgabe ging' : `${reassignedCount} Aufgaben gingen`;
  return `Du hast die WG verlassen. ${moved} an die anderen.`;
}

export function LeaveDialog({ members, onClose }: { members: Member[]; onClose: () => void }) {
  const { refresh, state } = useSession();
  const showToast = useToast();
  useRefreshWgOnOpen();
  const ownId = state.status === 'ready' ? state.user.id : 0;

  async function leave() {
    const left = await leaveWg();
    showToast({ message: leftMessage(left) });
    // Ohne WG zeigt die App das Onboarding.
    await refresh();
  }

  return (
    <ConfirmDialog
      title="WG verlassen?"
      text={consequences(members, ownId)}
      confirmLabel="WG verlassen"
      onConfirm={leave}
      onClose={onClose}
    />
  );
}
