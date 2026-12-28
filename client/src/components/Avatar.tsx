/* Reihenfolge wie die Farben, die der Server beim Beitritt vergibt. */
const MEMBER_COLORS = ['#2f7d6a', '#b35f0e', '#6d50bd', '#2468b3', '#b23a5e', '#4d6b1f'];

export interface AvatarPerson {
  name: string;
  color: string;
  former?: boolean;
}

export function memberClass(person: AvatarPerson): string {
  const index = MEMBER_COLORS.indexOf(person.color.toLowerCase());
  return person.former ? 'wg-member-former' : `wg-member-${Math.max(index, 0) + 1}`;
}

/** Zierde: Der Name steht immer als Text daneben. */
export function Avatar({
  person,
  size,
  away,
}: {
  person: AvatarPerson;
  size?: 'small' | 'large';
  away?: boolean;
}) {
  const classes = ['wg-avatar', size && `wg-avatar--${size}`, memberClass(person), away && 'is-away']
    .filter(Boolean)
    .join(' ');
  return (
    <span className={classes} aria-hidden="true">
      {person.name.charAt(0).toUpperCase()}
    </span>
  );
}

export function AvatarPair({ first, second }: { first: AvatarPerson; second: AvatarPerson }) {
  return (
    <span className="wg-avatar-pair" aria-hidden="true">
      <Avatar person={first} />
      <Avatar person={second} />
    </span>
  );
}
