/* Mitglieder mit Rolle und „gerade weg“; Admins verwalten sie hier (AK-A-5a, 5c bis 5e). */
import { useState } from 'react';
import type { Id, Member } from '../../api/types';
import { makeAdmin, removeMember, restoreMember } from '../../api/wg';
import { Avatar } from '../../components/Avatar';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useToast } from '../../components/toastContext';
import { dataChanged } from '../../lib/changes';
import { useMember } from '../../lib/session';
import { undoWith } from '../../lib/useAction';

type Kind = 'admin' | 'remove';
type Open = { kind: Kind; member: Member } | null;

function role(member: Member): string {
  const label = member.role === 'admin' ? 'Admin' : 'Mitglied';
  return member.away ? `${label}, gerade weg` : label;
}

interface RowProps {
  member: Member;
  own: boolean;
  manage: boolean;
  onAsk: (kind: Kind) => void;
}

function Row({ member, own, manage, onAsk }: RowProps) {
  return (
    <li className="wg-item wg-member-row">
      <Avatar person={member} away={member.away} />
      <div className="wg-item__text">
        <span className="wg-item__title">
          {member.name}
          {own && <span className="wg-muted"> (du)</span>}
        </span>
        <span className="wg-meta">{role(member)}</span>
        {manage && !own && (
          <div className="wg-member-actions">
            {member.role !== 'admin' && (
              <button
                type="button"
                className="wg-link"
                aria-label={`${member.name} zum Admin machen`}
                onClick={() => onAsk('admin')}
              >
                Zum Admin machen
              </button>
            )}
            <button
              type="button"
              className="wg-link"
              aria-label={`${member.name} entfernen`}
              onClick={() => onAsk('remove')}
            >
              Entfernen
            </button>
          </div>
        )}
      </div>
    </li>
  );
}

function removedMessage(name: string, count: number): string {
  if (count === 0) return `${name} wurde entfernt.`;
  const moved = count === 1 ? 'Eine Aufgabe wurde' : `${count} Aufgaben wurden`;
  return `${name} wurde entfernt. ${moved} neu verteilt.`;
}

function useManage() {
  const showToast = useToast();
  /* Auch nach einem Fehler neu laden: Meist hat sich die WG inzwischen geändert. */
  const then = async (action: () => Promise<void>) => {
    try {
      await action();
    } finally {
      dataChanged();
    }
  };
  return {
    admin: ({ id, name }: Member) =>
      then(async () => {
        await makeAdmin(id);
        showToast({ message: `${name} ist jetzt Admin.` });
      }),
    remove: ({ id, name }: Member) =>
      then(async () => {
        const { reassignedCount } = await removeMember(id);
        showToast({
          message: removedMessage(name, reassignedCount),
          undo: undoWith(() => restoreMember(id)),
        });
      }),
  };
}

function Ask({ open, onClose }: { open: NonNullable<Open>; onClose: () => void }) {
  const actions = useManage();
  const { member } = open;
  if (open.kind === 'admin') {
    return (
      <ConfirmDialog
        title={`${member.name} zum Admin machen?`}
        text={`${member.name} kann dann den Code erneuern und Mitglieder entfernen, auch dich. Das lässt sich nicht zurücknehmen.`}
        confirmLabel="Zum Admin machen"
        variant="primary"
        onConfirm={() => actions.admin(member)}
        onClose={onClose}
      />
    );
  }
  return (
    <ConfirmDialog
      title={`${member.name} entfernen?`}
      text={`${member.name} sieht die WG dann nicht mehr. Offene Aufgaben gehen an die anderen, offene Tausch-Angebote und Duelle verfallen. Ausgaben bleiben in der Abrechnung.`}
      confirmLabel="Entfernen"
      onConfirm={() => actions.remove(member)}
      onClose={onClose}
    />
  );
}

export function MemberList({ members }: { members: Member[] }) {
  const { user, isAdmin } = useMember();
  const [open, setOpen] = useState<Open>(null);
  const ownId: Id = user.id;
  return (
    <>
      <ul className="wg-list">
        {members.map((member) => (
          <Row
            key={member.id}
            member={member}
            own={member.id === ownId}
            manage={isAdmin}
            onAsk={(kind) => setOpen({ kind, member })}
          />
        ))}
      </ul>
      {open && <Ask open={open} onClose={() => setOpen(null)} />}
    </>
  );
}
