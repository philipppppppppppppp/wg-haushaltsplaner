/*
 * Die Mitgliederliste kann sich ändern, während ein Dialog offen ist. Eine schon gewählte Person
 * darf dann nicht unbemerkt durch die nächste ersetzt werden: Sie bleibt, sichtbar markiert,
 * in der Auswahl, und der Server lehnt sie beim Speichern ab.
 */
import { useState } from 'react';
import type { Member, PersonRef } from '../api/types';

export type Choice = Pick<Member, 'id' | 'name' | 'away'> & { gone?: boolean };

export function useKeepSelected(
  members: readonly Choice[],
  selected: number | null,
  fallback?: PersonRef,
): readonly Choice[] {
  const found = members.find((member) => member.id === selected);
  const [kept, setKept] = useState<Choice | undefined>(found);
  if (found && found !== kept) setKept(found);
  if (selected === null || found) return members;
  const name = [kept, fallback].find((person) => person?.id === selected)?.name;
  return name ? [...members, { id: selected, name, away: false, gone: true }] : members;
}

export function choiceNote({ away, gone }: Choice): string {
  if (gone) return ' (nicht mehr dabei)';
  return away ? ' (gerade weg)' : '';
}
