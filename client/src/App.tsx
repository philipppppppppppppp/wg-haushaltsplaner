import { useEffect, useState } from 'react';

type ServerStatus = 'prüfe' | 'erreichbar' | 'nicht erreichbar';

async function fetchStatus(): Promise<ServerStatus> {
  try {
    const res = await fetch('/api/health');
    const body = (await res.json()) as { status?: string };
    return res.ok && body.status === 'ok' ? 'erreichbar' : 'nicht erreichbar';
  } catch {
    return 'nicht erreichbar';
  }
}

export function App() {
  const [status, setStatus] = useState<ServerStatus>('prüfe');

  useEffect(() => {
    void fetchStatus().then(setStatus);
  }, []);

  return (
    <main>
      <h1>WG-Haushaltsplaner</h1>
      <p role="status">Server: {status}</p>
    </main>
  );
}
