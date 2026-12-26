/* Zeichnung aus dem Prototyp; in den Fenstern wohnen die ersten vier Mitglieder. */
const WINDOWS = [
  [96, 122],
  [216, 122],
  [96, 180],
  [216, 180],
] as const;

interface Props {
  className: string;
  people?: readonly { name: string; color: string }[];
}

export function House({ className, people = [] }: Props) {
  return (
    <svg className={className} viewBox="0 0 360 260" aria-hidden="true" focusable="false">
      <ellipse cx="180" cy="249" rx="172" ry="9" fill="#000" opacity=".18" />
      <rect x="232" y="36" width="24" height="52" rx="3" fill="#1b3a31" />
      <path d="M66 112 180 34l114 78v137H66z" fill="#f4efe5" />
      <path d="M180 34l114 78v137H180z" fill="#000" opacity=".07" />
      <path d="M48 120 180 28l132 92" fill="none" stroke="#1b3a31" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="180" cy="90" r="15" fill="#ffd98a" stroke="#1b3a31" strokeWidth="4" />
      {WINDOWS.map(([x, y], index) => {
        const person = people[index];
        return (
          <g key={`${x}-${y}`}>
            <rect x={x} y={y} width="48" height="42" rx="6" fill={person?.color ?? '#ffd98a'} stroke="#1b3a31" strokeWidth="4" />
            {person && (
              <text x={x + 24} y={y + 29} textAnchor="middle" fontSize="20" fontWeight="800" fill="#fff">
                {person.name.charAt(0)}
              </text>
            )}
          </g>
        );
      })}
      <path d="M162 249v-44a18 18 0 0 1 36 0v44z" fill="#1b3a31" />
      <circle cx="189" cy="229" r="2.5" fill="#ffd98a" />
      <rect x="26" y="196" width="8" height="53" rx="3" fill="#5b4632" />
      <circle cx="30" cy="178" r="27" fill="#4c9a6c" />
      <circle cx="17" cy="196" r="15" fill="#3d875a" />
      <circle cx="326" cy="234" r="18" fill="#4c9a6c" />
      <circle cx="344" cy="239" r="12" fill="#3d875a" />
    </svg>
  );
}
