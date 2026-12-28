/** Befunde aus der Sicherheitsprüfung #23, über die echten Router geprüft. */
import { apiApp, call } from './apiApp.js';

it('Q-SE-4: ein unsichtbarer Titel wird abgewiesen, ein Emoji-Titel angenommen', async () => {
  const api = apiApp();
  const [anna] = api.household('Anna');
  const add = (name: string) => call(api, anna!, 'post', '/api/shopping/items').send({ name });

  const empty = await add('\u200B\u2060');
  expect([empty.status, Object.keys(empty.body.error.fields)]).toEqual([400, ['name']]);
  const emoji = await add('\u202E👩‍🍳');
  expect([emoji.status, emoji.body.name]).toEqual([201, '👩‍🍳']);
});

it('Q-SE-4: Daten außerhalb von 2000 bis 2099 werden verständlich abgewiesen', async () => {
  const api = apiApp();
  const [anna] = api.household('Anna');
  const absence = (from: string, to: string) =>
    call(api, anna!, 'post', '/api/absences').send({ from, to });

  for (const day of ['1999-12-31', '2100-01-01', '9999-12-31']) {
    const res = await absence(day, day);
    expect([res.status, res.body.error.fields.from]).toEqual([
      400,
      'Bitte wähle ein Datum zwischen 2000 und 2099.',
    ]);
  }
  expect((await absence('2000-01-01', '2000-01-01')).status).toBe(201);
  expect((await absence('2099-12-31', '2099-12-31')).status).toBe(201);
});
