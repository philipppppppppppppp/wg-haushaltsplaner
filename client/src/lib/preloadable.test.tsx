import { render, screen } from '@testing-library/react';
import { Suspense } from 'react';
import { describe, expect, it } from 'vitest';
import { preload, preloadable } from './preloadable';

const page = () => Promise.resolve({ default: () => <p>Seite</p> });
const shown = (load: typeof page) => {
  const Page = preloadable(load);
  render(
    <Suspense fallback={<p>lädt</p>}>
      <Page />
    </Suspense>,
  );
};

describe('preloadable', () => {
  it('zeigt Vorabgeladenes sofort, ohne Ladeanzeige', async () => {
    const load = () => page();
    await preload(load);
    shown(load);
    expect(screen.getByText('Seite')).toBeInTheDocument();
  });

  it('lädt sonst beim Anzeigen', async () => {
    shown(() => page());
    expect(screen.getByText('lädt')).toBeInTheDocument();
    expect(await screen.findByText('Seite')).toBeInTheDocument();
  });
});
