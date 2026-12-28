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
