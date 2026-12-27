/* Pfade aus dem Klickprototyp (docs/prototyp), Abschnitt „Icons“. */
const PATHS = {
  plan: <><circle cx="12" cy="12" r="9" /><path d="m8 12.5 2.6 2.6L16.2 9.5" /></>,
  wg: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5.5 9v11.5h13V9" /><path d="M10 20.5v-6h4v6" /></>,
  kosten: <><rect x="3" y="6.5" width="18" height="13.5" rx="3" /><path d="M3 11h18M15.5 15.5h2M6.5 6.5V5.5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v1" /></>,
  einkauf: <><circle cx="9.5" cy="19.5" r="1.5" /><circle cx="17.5" cy="19.5" r="1.5" /><path d="M2.5 3.5h2.8l2.4 11.3a1.6 1.6 0 0 0 1.6 1.2h8.4a1.6 1.6 0 0 0 1.6-1.2L21 7.5H6" /></>,
  mehr: <><rect x="3.5" y="3.5" width="7" height="7" rx="2" /><rect x="13.5" y="3.5" width="7" height="7" rx="2" /><rect x="3.5" y="13.5" width="7" height="7" rx="2" /><rect x="13.5" y="13.5" width="7" height="7" rx="2" /></>,
  anw: <><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4M8 14.5h3M8 17.5h6" /></>,
  duel: <><path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M14.5 6.5 18 3h3v3l-3.5 3.5M5 14l4 4M7 17l-3 3M3 19l2 2" /></>,
  swap: <><path d="M7 4 3 8l4 4M3 8h13.5M17 20l4-4-4-4M21 16H7.5" /></>,
  rock: <><path d="M4.5 15.5c-.6-3.6 1.6-7.6 5.3-8.8 3.3-1.1 6.9.3 8.6 3.3 1.6 2.8.8 6.4-2.2 7.6-1.2.5-2.6.6-4 .6H8c-1.8 0-3.2-1.1-3.5-2.7z" fill="currentColor" fillOpacity=".2" /><path d="M9 10.5c1-.6 2.2-.8 3.3-.5" /></>,
  paper: <><path d="M6.5 3h8l4 4v14h-12z" fill="currentColor" fillOpacity=".14" /><path d="M14.5 3v4h4M9.5 11.5h6M9.5 15h6M9.5 18h3.5" /></>,
  scissors: <><circle cx="6.5" cy="6.5" r="3" /><circle cx="6.5" cy="17.5" r="3" /><path d="M20 4.5 8.7 15.3M14.6 14.2 20 19.5M8.7 8.7l3.2 3.1" /></>,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  edit: <><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></>,
  copy: <><rect x="8.5" y="8.5" width="12" height="12" rx="2.5" /><path d="M15.5 8.5V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v9A1.5 1.5 0 0 0 5 15.5h3.5" /></>,
  share: <><path d="M12 3v12M8 6.5 12 3l4 3.5" /><path d="M6 11H5v9.5h14V11h-1" /></>,
  out: <><path d="M9 4H5.5A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20H9" /><path d="m15 8 4 4-4 4M19 12H9" /></>,
  shield: <><path d="M12 3 4.5 6v5.5c0 4.5 3.2 8 7.5 9.5 4.3-1.5 7.5-5 7.5-9.5V6z" /><path d="m9 12 2 2 4-4" /></>,
  back: <path d="m15 5-7 7 7 7" />,
  next: <path d="m9 5 7 7-7 7" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" /></>,
  moon: <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z" />,
  auto: <><circle cx="12" cy="12" r="8.5" /><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" /></>,
  key: <><circle cx="8" cy="15" r="4.5" /><path d="m11.2 11.8 8.3-8.3M16.5 6.5l2.5 2.5M14 9l2 2" /></>,
  repeat: <><path d="M4 11V9.5A3.5 3.5 0 0 1 7.5 6H20M17 3l3 3-3 3M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H4M7 21l-3-3 3-3" /></>,
  users: <><circle cx="9" cy="8.5" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 5a3.5 3.5 0 0 1 0 7M18 14.3a6.5 6.5 0 0 1 3.5 5.7" /></>,
  pause: <path d="M9 5v14M15 5v14" />,
  play: <path d="M7 5l12 7-12 7z" />,
  offline: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5M12 16.5v.1" /></>,
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="wg-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {PATHS[name]}
    </svg>
  );
}
