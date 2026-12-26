import { render, screen } from '@testing-library/react';
import { App } from './App';

const answer = (result: () => Promise<Response>) => vi.stubGlobal('fetch', vi.fn(result));

describe('App', () => {
  it('zeigt Titel und einen erreichbaren Server', async () => {
    answer(() => Promise.resolve(Response.json({ status: 'ok' })));
    render(<App />);
    expect(screen.getByRole('heading', { name: 'WG-Haushaltsplaner' })).toBeInTheDocument();
    expect(await screen.findByText('Server: erreichbar')).toBeInTheDocument();
  });

  it.each([
    ['einer Fehlerantwort', () => Promise.resolve(Response.json({}, { status: 500 }))],
    ['fehlendem Netz', () => Promise.reject(new TypeError('offline'))],
  ])('meldet bei %s, dass der Server fehlt', async (_fall, result) => {
    answer(result);
    render(<App />);
    expect(await screen.findByText('Server: nicht erreichbar')).toBeInTheDocument();
  });
});
