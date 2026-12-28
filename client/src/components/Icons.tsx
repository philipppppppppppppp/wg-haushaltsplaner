/* Strich-Icons im 24er-Raster; Strichstärke und Größe kommen aus dem CSS (.wg-icon). */
const PATHS = {
  plan: <><circle cx="12" cy="12" r="9" /><path d="m8 12.4 2.7 2.7 5.4-5.6" /></>,
  list: <path d="M4 6h16M4 12h16M4 18h10" />,
  card: <><rect x="3" y="6" width="18" height="13" rx="2.5" /><path d="M3 10.5h18" /></>,
  bag: <path d="M5 8h14l-1 12H6zM9 8V6.5a3 3 0 0 1 6 0V8" />,
  more: <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3.4" />,
  calendar: <><rect x="3.5" y="5" width="17" height="15" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  duel: <><path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M14.5 6.5 18 3h3v3l-3.5 3.5M5 14l4 4M7 17l-3 3M3 19l2 2" /></>,
  swap: <><path d="M7 4 3 8l4 4M3 8h13.5M17 20l4-4-4-4M21 16H7.5" /></>,
  rock: <><path d="M4.5 15.5c-.6-3.6 1.6-7.6 5.3-8.8 3.3-1.1 6.9.3 8.6 3.3 1.6 2.8.8 6.4-2.2 7.6-1.2.5-2.6.6-4 .6H8c-1.8 0-3.2-1.1-3.5-2.7z" fill="currentColor" fillOpacity=".2" /><path d="M9 10.5c1-.6 2.2-.8 3.3-.5" /></>,
  paper: <><path d="M6.5 3h8l4 4v14h-12z" fill="currentColor" fillOpacity=".14" /><path d="M14.5 3v4h4M9.5 11.5h6M9.5 15h6M9.5 18h3.5" /></>,
  scissors: <><circle cx="6.5" cy="6.5" r="3" /><circle cx="6.5" cy="17.5" r="3" /><path d="M20 4.5 8.7 15.3M14.6 14.2 20 19.5M8.7 8.7l3.2 3.1" /></>,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  edit: <><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></>,
  copy: <><rect x="8.5" y="8.5" width="12" height="12" rx="2.5" /><path d="M15.5 8.5V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v9A1.5 1.5 0 0 0 5 15.5h3.5" /></>,
  share: <><path d="M12 3v12M8 6.5 12 3l4 3.5" /><path d="M6 11H5v9.5h14V11h-1" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" /></>,
  moon: <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z" />,
  auto: <><circle cx="12" cy="12" r="8.5" /><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" /></>,
  pause: <path d="M9 5v14M15 5v14" />,
  play: <path d="M7 5l12 7-12 7z" />,
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="wg-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {PATHS[name]}
    </svg>
  );
}
