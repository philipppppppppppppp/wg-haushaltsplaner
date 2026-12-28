/* Name, Einladungscode und Mitglieder der WG (US-A-5, US-A-6). */
import { useState } from 'react';
import type { Member, Wg } from '../../api/types';
import { renewInviteCode } from '../../api/wg';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { InviteCode } from '../../components/InviteCode';
import { Skeleton } from '../../components/States';
import { useToast } from '../../components/toastContext';
import { dataChanged, useOnDataChange } from '../../lib/changes';
import { useMember } from '../../lib/session';
import { useWg } from '../../lib/wg';
import { LeaveDialog } from './LeaveDialog';
import { MemberList } from './MemberList';

function RenewDialog({ onClose }: { onClose: () => void }) {
  const showToast = useToast();
  async function renew() {
    await renewInviteCode();
    showToast({ message: 'Neuer Einladungscode erstellt.' });
    dataChanged();
  }
  return (
    <ConfirmDialog
      title="Neuen Code erstellen?"
      text="Der alte Code gilt dann nicht mehr. Wer noch beitreten soll, braucht den neuen."
      confirmLabel="Neuer Code"
      variant="primary"
      onConfirm={renew}
      onClose={onClose}
    />
  );
}

/**
 * Nach dem Entfernen (Bedrohungsmodell T12): bis es einen neuen Code gibt oder die Person wieder da ist.
 */
function useRejoinHint(wg: Wg) {
  const [removed, setRemoved] = useState<{ member: Member; code: string } | null>(null);
  const open =
    removed?.code === wg.inviteCode && !wg.members.some(({ id }) => id === removed.member.id);
  return {
    name: open ? removed.member.name : null,
    remember: (member: Member) => setRemoved({ member, code: wg.inviteCode }),
  };
}

function Content({ wg }: { wg: Wg }) {
  const { isAdmin } = useMember();
  const [open, setOpen] = useState<'renew' | 'leave' | null>(null);
  const close = () => setOpen(null);
  const rejoin = useRejoinHint(wg);
  return (
    <>
      <InviteCode code={wg.inviteCode} />
      {isAdmin && (
        <button type="button" className="wg-link" onClick={() => setOpen('renew')}>
          Neuer Code
        </button>
      )}
      <h3 className="wg-subhead">{wg.members.length === 1 ? '1 Mitglied' : `${wg.members.length} Mitglieder`}</h3>
      {isAdmin && rejoin.name && (
        <div className="wg-note">
          <span className="wg-note__text">{rejoin.name} kann mit dem alten Code wieder beitreten.</span>
          <button type="button" className="wg-link" onClick={() => setOpen('renew')}>
            Neuen Code erstellen
          </button>
        </div>
      )}
      <MemberList members={wg.members} onRemoved={rejoin.remember} />
      <button type="button" className="wg-link wg-leave" onClick={() => setOpen('leave')}>
        WG verlassen
      </button>
      {open === 'renew' && <RenewDialog onClose={close} />}
      {open === 'leave' && <LeaveDialog members={wg.members} onClose={close} />}
    </>
  );
}

export function WgSection() {
  const { wg, refresh } = useWg();
  useOnDataChange(refresh);
  return (
    <section className="wg-more__wg" aria-labelledby="wg-title">
      <h2 id="wg-title">{wg?.name ?? 'Deine WG'}</h2>
      {wg ? <Content wg={wg} /> : <Skeleton />}
    </section>
  );
}
