/*
 * Alle Seiten aus M1 bis M4 (Duelle, Kosten, Einkauf, Anwesenheit, Mehr, Datenschutz): axe hell und dunkel (AK-M-1c, Q-IA-1), 320/390/820/1440 px ohne
 * Querscrollen und mit Tippzielen ab 44 px (AK-M-1b), Navigation je Breite (AK-M-1a).
 */
import type { Page } from '@playwright/test';
import {
  addItem,
  call,
  createExpense,
  createTask,
  expect,
  expectNoSevereAxe,
  navLink,
  offerSwap,
  settlement,
  test,
  today,
  type Person,
} from './support.js';

const SIZES = [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 820, height: 1180 },
  { width: 1440, height: 900 },
];

/**
 * Bedienelemente, die zu klein sind oder seitlich aus dem Bild ragen. In einer gewollt seitlich
 * scrollbaren Zeile (Filter- und Monats-Chips, wie im Prototyp) zählt nur die Größe.
 */
const badTargets = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector('dialog[open]') ?? document.body;
    const selector = 'a[href], button, input, select, textarea, summary, [role="button"]';
    return [...root.querySelectorAll<HTMLElement>(selector)]
      .filter((element) => element.checkVisibility() && !element.matches('.wg-skip'))
      .map((element) => ({ element, box: element.getBoundingClientRect() }))
      .filter(
        ({ element, box }) =>
          box.width < 43.5 ||
          box.height < 43.5 ||
          (box.right > innerWidth + 0.5 && !element.closest('.wg-chips--scroll')),
      )
      .map(({ element, box }) => {
        const name = element.getAttribute('aria-label') ?? element.textContent?.trim();
        const size = `${Math.round(box.width)}×${Math.round(box.height)}`;
        return `${element.tagName.toLowerCase()} „${name}“ ${size}, rechts ${Math.round(box.right)}`;
      });
  });

/** Wie viele Pixel die Seite (oder ein offener Dialog) seitlich übersteht. */
const overflow = (page: Page) =>
  page.evaluate(() =>
    Math.max(
      ...[document.documentElement, document.querySelector('dialog[open]')].map((element) =>
        element ? element.scrollWidth - element.clientWidth : 0,
      ),
    ),
  );

/** Prüft den gerade sichtbaren Zustand in allen Breiten und in beiden Farbschemata. */
async function audit(page: Page, where: string) {
  await page.waitForLoadState('networkidle');
  await expect(page.locator('.wg-skeleton, .wg-spinner')).toHaveCount(0);
  for (const size of SIZES) {
    await page.setViewportSize(size);
    expect.soft(await overflow(page), `${where}: Querscrollen bei ${size.width} px`).toBe(0);
    expect.soft(await badTargets(page), `${where}: Tippziele bei ${size.width} px`).toEqual([]);
  }
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    for (const size of [SIZES[1]!, SIZES[3]!]) {
      await page.setViewportSize(size);
      await expectNoSevereAxe(page, `${where}, ${colorScheme}, ${size.width} px`);
    }
  }
}

/**
 * Bei 320 px noch einmal mit DejaVu Sans: GitHub ersetzt fehlende Schriften breiter als lokal.
 * Die Vorgabe wird danach wieder entfernt.
 */
async function auditWideFont(page: Page, where: string) {
  await page.setViewportSize(SIZES[0]!);
  const style = await page.addStyleTag({ content: '* { font-family: "DejaVu Sans" !important; }' });
  expect.soft(await overflow(page), `${where}: Querscrollen bei 320 px mit DejaVu`).toBe(0);
  expect.soft(await badTargets(page), `${where}: Tippziele bei 320 px mit DejaVu`).toEqual([]);
  await style.evaluate((element) => (element as Element).remove());
}

/** Zwei Personen mit langen, aber erlaubten Namen und Titeln, offenem Angebot und Verlauf. */
async function filledFlat(newFlat: (names: string[], wgName?: string) => Promise<Person[]>) {
  const people = await newFlat(
    ['Maximiliane-Charlotte Oberbeck', 'Bartholomäus'],
    'WG Obere Wilhelmshöher Gartenstraße 117b',
  );
  const [first, second] = people as [Person, Person];
  const long = 'Treppenhausfensterbänke und Briefkastenanlage gründlich putzen';
  const mine = await createTask(first, long.slice(0, 60), first);
  const unbroken = await createTask(first, 'Donaudampfschifffahrtsgesellschaftskapitänskajütenreinigung', second);
  const plain = await createTask(first, 'Müll rausbringen', second);
  await offerSwap(second, first, unbroken, mine);
  await offerSwap(first, second, mine);
  await offerSwap(second, first, plain);
  return { first, second };
}

test('Anmelden, Registrieren und Onboarding', async ({ newPage, newFlat }) => {
  const page = await newPage();
  await page.goto('/anmelden');
  await audit(page, 'Anmelden');
  await page.goto('/registrieren');
  await page.getByRole('button', { name: 'Konto anlegen' }).click();
  await audit(page, 'Registrieren mit Fehlermeldungen');

  const [founder] = await newFlat(['Alva']);
  // Abmelden aus der WG führt zum Onboarding derselben Person.
  const left = await founder!.page.request.post('/api/wg/leave', {
    headers: { 'X-WG-Client': 'web' },
    data: {},
  });
  expect(left.ok()).toBe(true);
  await founder!.page.goto('/');
  await audit(founder!.page, 'Onboarding');
  await founder!.page.getByLabel('Name der WG').fill('WG Lindenhof');
  await founder!.page.getByRole('button', { name: 'WG gründen' }).click();
  await expect(founder!.page.getByRole('heading', { name: 'WG Lindenhof ist bereit' })).toBeVisible();
  await audit(founder!.page, 'WG ist bereit');
});

test('leere WG: Mein Plan, WG-Plan und Tausch', async ({ newFlat }) => {
  const [alva] = await newFlat(['Alva']);
  for (const path of ['/', '/wg-plan', '/tausch']) {
    await alva!.page.goto(path);
    await expect(alva!.page.locator('h1')).toBeVisible();
    await audit(alva!.page, `leer ${path}`);
  }
});

for (const [name, path] of [
  ['Mein Plan', '/'],
  ['WG-Plan', '/wg-plan'],
  ['Tausch', '/tausch'],
  ['Mehr', '/mehr'],
] as const) {
  test(`gefüllte Seite ${name}`, async ({ newFlat }) => {
    const { first } = await filledFlat(newFlat);
    await first.page.goto(path);
    await expect(first.page.locator('h1')).toBeVisible();
    await audit(first.page, name);
  });
}

/** Offene Herausforderungen in beide Richtungen, ein gespieltes und ein abgelehntes Duell. */
async function duelFlatWithHistory(
  newFlat: (names: string[], wgName?: string) => Promise<Person[]>,
) {
  const { first, second } = await filledFlat(newFlat);
  const one = await createTask(first, 'Altpapier und Kartons zum Container bringen', first);
  const two = await createTask(second, 'Kühlschrank', second);
  const challenge = async (from: Person, to: Person, stakeTaskId: number) => {
    const response = await from.page.request.post('/api/duels', {
      headers: { 'X-WG-Client': 'web' },
      data: { opponentId: to.userId, stakeTaskId, moves: ['rock', 'rock', 'rock'] },
    });
    expect(response.status()).toBe(201);
    return ((await response.json()) as { id: number }).id;
  };
  const end = async (person: Person, path: string, data: object) => {
    const response = await person.page.request.post(`/api/duels/${path}`, {
      headers: { 'X-WG-Client': 'web' },
      data,
    });
    expect(response.ok()).toBe(true);
  };
  const played = await challenge(first, second, one.id);
  await end(second, `${played}/play`, {
    stakeTaskId: two.id,
    moves: ['paper', 'rock', 'scissors'],
  });
  const declined = await challenge(first, second, (await createTask(first, 'Bad', first)).id);
  await end(second, `${declined}/decline`, {});
  await challenge(first, second, (await createTask(first, 'Flur saugen', first)).id);
  await challenge(second, first, (await createTask(second, 'Fenster', second)).id);
  return first;
}

test('gefüllte Seiten Duelle, Mein Plan und Mehr mit offener Herausforderung', async ({
  newFlat,
}) => {
  test.setTimeout(90_000); // drei Seiten in je vier Breiten und vier axe-Läufen
  const first = await duelFlatWithHistory(newFlat);
  for (const [name, path] of [
    ['Duelle', '/duelle'],
    ['Mein Plan mit Duell', '/'],
    ['Mehr mit Duell', '/mehr'],
  ] as const) {
    await first.page.goto(path);
    await expect(first.page.locator('h1')).toBeVisible();
    await audit(first.page, name);
  }
});

test('Dialoge: Herausfordern, Spielen und Duell-Ergebnis', async ({ newFlat }) => {
  test.setTimeout(90_000); // drei Dialoge in je vier Breiten und vier axe-Läufen
  const first = await duelFlatWithHistory(newFlat);
  const page = first.page;
  for (const [button, title] of [
    [/^Herausfordern$/, 'Herausfordern'],
    [/^Spielen gegen /, /^Duell gegen /],
    [/^Ansehen: /, 'Duell-Ergebnis'],
  ] as const) {
    await page.setViewportSize(SIZES[1]!);
    await page.goto('/duelle');
    await page.getByRole('button', { name: button }).click();
    await expect(page.getByRole('dialog', { name: title })).toBeVisible();
    await audit(page, `Dialog ${String(title)}`);
  }
});

test('Dialoge: neue Aufgabe, Tausch anbieten, Löschen bestätigen', async ({ newFlat }) => {
  const { first } = await filledFlat(newFlat);
  const page = first.page;
  for (const [path, button, title] of [
    ['/wg-plan', 'Neue Aufgabe', 'Neue Aufgabe'],
    ['/tausch', 'Tausch anbieten', 'Tausch anbieten'],
    ['/wg-plan', /Müll rausbringen löschen/, 'Aufgabe löschen?'],
  ] as const) {
    await page.setViewportSize(SIZES[1]!);
    await page.goto(path);
    await page.getByRole('button', { name: button }).click();
    await expect(page.getByRole('dialog', { name: title })).toBeVisible();
    await audit(page, `Dialog ${title}`);
  }
});

/**
 * Lange Namen, Zwecke und Artikel ohne Trennstelle, der höchste Betrag, offene Vorschläge, eine
 * Zahlung und ein ehemaliges Mitglied.
 */
async function costFlat(newFlat: (names: string[], wgName?: string) => Promise<Person[]>) {
  const people = await newFlat(
    ['Maximiliane-Charlotte Oberbeck', 'Bartholomäus', 'Cleo'],
    'WG Obere Wilhelmshöher Gartenstraße 117b',
  );
  const [first, second, third] = people as [Person, Person, Person];
  await createExpense(first, people, {
    amountCents: 10_000_000,
    category: 'rent',
    title: 'Donaudampfschifffahrtsgesellschaftsnebenkostenabrechnung',
  });
  await createExpense(second, people, {
    amountCents: 123456,
    category: 'utilities',
    title: 'Abschlag für Strom, Wasser und Internet im ganzen Haus',
  });
  await createExpense(third, [first, third], { amountCents: 2599, category: 'leisure' });
  const { suggestions, lastPaymentId } = await settlement(second);
  await call(second.page, 'post', '/api/settlement/payments', {
    fromUserId: second.userId,
    toUserId: first.userId,
    amountCents: suggestions.find((entry) => entry.from.id === second.userId)!.amountCents,
    lastPaymentId,
  });
  await call(third.page, 'post', '/api/wg/leave', {});
  await addItem(first, 'Geschirrspülmaschinenreinigungstabletten', false, '12 Packungen');
  await addItem(second, 'Hafermilch ungesüßt aus dem Bioladen', true, '2 l');
  await addItem(first, 'Brot', true);
  return first;
}

for (const [name, path] of [
  ['Ausgaben', '/kosten'],
  ['Kosten-Übersicht', '/kosten?ansicht=uebersicht'],
  ['Ausgleich', '/kosten?ansicht=ausgleich'],
  ['Einkaufsliste', '/einkauf'],
  ['Mein Plan mit Saldo und Einkauf', '/'],
] as const) {
  test(`gefüllte Seite ${name}`, async ({ newFlat }) => {
    test.setTimeout(60_000);
    const first = await costFlat(newFlat);
    await first.page.goto(path);
    await expect(first.page.locator('h1')).toBeVisible();
    await audit(first.page, name);
  });
}

test('leere WG: Kosten, Übersicht, Ausgleich und Einkaufsliste', async ({ newFlat }) => {
  test.setTimeout(90_000);
  const [alva] = await newFlat(['Alva']);
  for (const path of ['/kosten', '/kosten?ansicht=uebersicht', '/kosten?ansicht=ausgleich', '/einkauf']) {
    await alva!.page.goto(path);
    await expect(alva!.page.locator('h1')).toBeVisible();
    await audit(alva!.page, `leer ${path}`);
  }
});

test('Dialoge: Ausgabe erfassen, bearbeiten, löschen', async ({ newFlat }) => {
  test.setTimeout(90_000);
  const page = (await costFlat(newFlat)).page;
  await page.goto('/kosten');
  await page.getByRole('button', { name: 'Neue Ausgabe', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Neue Ausgabe' })).toBeVisible();
  await page.getByRole('button', { name: 'Ausgabe speichern' }).click();
  await audit(page, 'Dialog Neue Ausgabe mit Fehlermeldung');
  await page.keyboard.press('Escape');

  await page.setViewportSize(SIZES[1]!);
  await page.getByRole('button', { name: /Nebenkosten|Abschlag/ }).last().click();
  await expect(page.getByRole('dialog', { name: 'Ausgabe bearbeiten' })).toBeVisible();
  await audit(page, 'Dialog Ausgabe bearbeiten');
  await page.getByRole('button', { name: 'Ausgabe löschen' }).click();
  await expect(page.getByRole('dialog', { name: 'Ausgabe löschen?' })).toBeVisible();
  await audit(page, 'Dialog Ausgabe löschen');
});

test('Dialoge: Einkauf abrechnen und Artikel entfernen', async ({ newFlat }) => {
  test.setTimeout(60_000);
  const page = (await costFlat(newFlat)).page;
  for (const [button, title] of [
    ['Einkauf abrechnen', 'Einkauf abrechnen'],
    ['Brot entfernen', 'Artikel entfernen?'],
  ] as const) {
    await page.setViewportSize(SIZES[1]!);
    await page.goto('/einkauf');
    await page.getByRole('button', { name: button }).click();
    await expect(page.getByRole('dialog', { name: title })).toBeVisible();
    await audit(page, `Dialog ${title}`);
  }
});

test('Navigation und Dialog passen sich der Breite an (AK-M-1a)', async ({ newFlat }) => {
  const [alva] = await newFlat(['Alva']);
  const page = alva!.page;
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' });
  const box = async () => (await nav.boundingBox())!;
  const main = page.getByRole('heading', { name: 'Meine Aufgaben' });
  const aside = page.getByRole('complementary', { name: 'Aus der WG' });
  await expect(main).toBeVisible();

  await page.setViewportSize(SIZES[1]!);
  expect((await box()).y + (await box()).height).toBeCloseTo(844, 0);
  expect((await box()).width).toBeCloseTo(390, 0);
  await expect(navLink(page, 'Tausch')).toBeHidden();

  await page.setViewportSize(SIZES[2]!);
  expect((await box()).x).toBe(0);
  expect((await box()).width).toBeCloseTo(96, 0);
  await expect(navLink(page, 'Tausch')).toBeVisible();

  await page.setViewportSize(SIZES[3]!);
  expect((await box()).width).toBeCloseTo(240, 0);
  expect((await aside.boundingBox())!.x).toBeGreaterThan((await main.boundingBox())!.x + 300);

  await page.setViewportSize(SIZES[1]!);
  await navLink(page, 'WG-Plan').click();
  await page.getByRole('button', { name: 'Neue Aufgabe' }).click();
  const sheet = page.getByRole('dialog', { name: 'Neue Aufgabe' });
  await expect(sheet).toBeVisible();
  const bottom = async () => {
    const rect = (await sheet.boundingBox())!;
    return Math.round(rect.y + rect.height);
  };
  await expect.poll(bottom).toBe(844);
  await page.setViewportSize(SIZES[3]!);
  await expect.poll(bottom).toBeLessThan(900);
});

test('Überschrift auf „Mein Plan“ bricht neben der Seitenspalte nicht Wort für Wort um (#51)', async ({
  newFlat,
}) => {
  const [alva] = await newFlat(['Alva']);
  const page = alva!.page;
  await page.goto('/');
  const heading = page.getByRole('heading', { level: 1, name: 'Heute ist nichts fällig' });
  await expect(heading).toBeVisible();
  const lines = () =>
    heading.evaluate((h1) => Math.round(h1.clientHeight / parseFloat(getComputedStyle(h1).lineHeight)));
  for (const width of [1120, 1200, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect.soft(await lines(), `Zeilen bei ${width} px`).toBeLessThanOrEqual(2);
  }
});

test('Kosten-Übersicht bei 320 px: der gewählte Monat ist beim Öffnen sichtbar (#63)', async ({
  newFlat,
}) => {
  const [alva] = await newFlat(['Alva']);
  const page = alva!.page;
  await page.setViewportSize(SIZES[0]!);
  await page.goto('/kosten?ansicht=uebersicht');
  const months = page.getByRole('group', { name: 'Monat', exact: true });
  await expect(months.getByRole('button')).toHaveCount(6);
  // Ohne seitliches Rollen wäre der laufende (letzte) Monat abgeschnitten.
  expect(await months.evaluate((row) => row.scrollWidth - row.clientWidth)).toBeGreaterThan(0);
  const selected = months.getByRole('button', { pressed: true });
  await expect(selected).toHaveCount(1);
  await expect(selected).toBeInViewport({ ratio: 0.99 });
  expect(await page.evaluate(() => window.scrollX + window.scrollY)).toBe(0);
});

test('Schrift und Foto kommen vom eigenen Server, keine Anfrage an fremde Adressen', async ({
  newPage,
  newFlat,
  baseURL,
}) => {
  const [alva] = await newFlat(['Alva']);
  const requested: URL[] = [];
  const failed: string[] = [];
  const watch = (page: Page) => {
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.protocol !== 'data:' && url.protocol !== 'blob:') requested.push(url);
    });
    page.on('response', (response) => {
      if (/\.(woff2|webp|avif)$/.test(response.url()) && response.status() >= 400) failed.push(response.url());
    });
  };
  const loadedFonts = (page: Page) =>
    page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts]
        .filter((face) => face.status === 'loaded')
        .map((face) => face.family.replaceAll('"', ''));
    });
  /** Lädt das Hintergrundbild des Elements noch einmal und liefert seine Breite (0: kaputt). */
  const photoWidth = (page: Page, selector: string) =>
    page.locator(selector).evaluate(async (element) => {
      const source = /url\("([^"]+\.(?:webp|avif))"\)/.exec(getComputedStyle(element).backgroundImage)?.[1];
      if (!source) return 0;
      const image = new Image();
      image.src = source;
      await image.decode();
      return image.naturalWidth;
    });

  const guest = await newPage();
  watch(guest);
  await guest.goto('/anmelden');
  await guest.waitForLoadState('networkidle');
  expect(await photoWidth(guest, '.wg-brand'), 'Foto auf Anmelden').toBeGreaterThan(0);

  const page = alva!.page;
  watch(page);
  for (const path of ['/', '/kosten', '/einkauf']) {
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(await loadedFonts(page), `Schrift auf ${path}`).toContain('Hanken Grotesk Variable');
    if (path === '/') {
      expect(await photoWidth(page, '.wg-hero'), 'Foto auf Mein Plan').toBeGreaterThan(0);
    }
  }
  expect(requested.filter((url) => url.pathname.endsWith('.woff2')).length).toBeGreaterThan(0);
  expect(requested.filter((url) => /\.(webp|avif)$/.test(url.pathname)).length).toBeGreaterThan(0);
  expect(failed).toEqual([]);
  const own = new URL(baseURL!).origin;
  expect(requested.filter((url) => url.origin !== own).map(String)).toEqual([]);
});

test('Formularfehler in „Neue Ausgabe“ bei 390 px: Feld und Label bleiben unter dem Kopf sichtbar', async ({
  newFlat,
}) => {
  // Drei Personen: Erst damit ist der Dialog höher als das Fenster und muss rollen.
  const [alva] = await newFlat(['Alva', 'Bodo', 'Cleo']);
  const page = alva!.page;
  await page.setViewportSize(SIZES[1]!);
  await page.goto('/kosten');
  await page.getByRole('button', { name: 'Neue Ausgabe', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Neue Ausgabe' });
  await dialog.getByRole('button', { name: 'Ausgabe speichern' }).click();
  const field = dialog.getByLabel('Betrag in €');
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(field).toBeFocused();
  const head = (await dialog.locator('.wg-dialog__head').boundingBox())!;
  for (const [what, target] of [
    ['Label', dialog.getByText('Betrag in €', { exact: true })],
    ['Feld', field],
  ] as const) {
    await expect(target).toBeInViewport({ ratio: 0.99 });
    expect((await target.boundingBox())!.y, `${what} unter dem Dialogkopf`).toBeGreaterThanOrEqual(
      head.y + head.height - 0.5,
    );
  }
});

/** Lange Namen, eine lange Abwesenheit mit 40 Zeichen Grund und eine künftige. */
async function awayFlat(newFlat: (names: string[], wgName?: string) => Promise<Person[]>) {
  const [first, second] = (await newFlat(
    ['Maximiliane-Charlotte Oberbeck', 'Bartholomäus'],
    'WG Obere Wilhelmshöher Gartenstraße 117b',
  )) as [Person, Person];
  const from = today();
  await call(first.page, 'post', '/api/absences', {
    userId: second.userId,
    from,
    to: from,
    reason: 'Donaudampfschifffahrtsgesellschaftsreise',
  });
  await call(first.page, 'post', '/api/absences', { from, to: from, reason: 'Heimfahrt' });
  return first;
}

for (const [name, path] of [
  ['Anwesenheit', '/anwesenheit'],
  ['Mehr mit Abwesenden', '/mehr'],
  ['Mein Plan mit „Wer ist weg?“', '/'],
  ['Datenschutz', '/datenschutz'],
] as const) {
  test(`gefüllte Seite ${name} (M4)`, async ({ newFlat }) => {
    test.setTimeout(60_000);
    const first = await awayFlat(newFlat);
    await first.page.goto(path);
    await expect(first.page.locator('h1')).toBeVisible();
    await audit(first.page, name);
    await auditWideFont(first.page, name);
  });
}

test('leere WG: Anwesenheit und Datenschutz ohne WG', async ({ newFlat }) => {
  test.setTimeout(60_000);
  const [alva] = await newFlat(['Alva']);
  await alva!.page.goto('/anwesenheit');
  await expect(alva!.page.getByRole('heading', { name: 'Alle sind da' })).toBeVisible();
  await audit(alva!.page, 'leer Anwesenheit');
  await call(alva!.page, 'post', '/api/wg/leave', {});
  await alva!.page.goto('/datenschutz');
  await expect(alva!.page.getByRole('heading', { name: 'Konto löschen' })).toBeVisible();
  await audit(alva!.page, 'Datenschutz ohne WG');
});

/** Öffnet je Dialog die Seite frisch und prüft ihn in allen Breiten. */
async function auditDialogs(
  page: Page,
  dialogs: readonly (readonly [path: string, button: string | RegExp, title: string | RegExp])[],
) {
  for (const [path, button, title] of dialogs) {
    await page.setViewportSize(SIZES[1]!);
    await page.goto(path);
    await page.getByRole('button', { name: button, exact: typeof button === 'string' }).click();
    const dialog = page.getByRole('dialog', { name: title });
    await expect(dialog).toBeVisible();
    await audit(page, `Dialog ${String(title)}`);
    await auditWideFont(page, `Dialog ${String(title)}`);
  }
}

test('Dialoge: Abwesenheit eintragen und löschen', async ({ newFlat }) => {
  test.setTimeout(90_000);
  const page = (await awayFlat(newFlat)).page;
  await auditDialogs(page, [
    ['/anwesenheit', 'Abwesenheit eintragen', 'Abwesenheit eintragen'],
    ['/anwesenheit', /^Abwesenheit von Bartholomäus löschen/, 'Abwesenheit löschen?'],
  ]);
});

test('Dialoge unter „Mehr“: Code, Admin, Entfernen, Verlassen, Name, Passwort, Anmeldungen', async ({
  newFlat,
}) => {
  test.setTimeout(180_000); // sieben Dialoge in je vier Breiten und vier axe-Läufen
  const page = (await awayFlat(newFlat)).page;
  await auditDialogs(page, [
    ['/mehr', 'Neuer Code', 'Neuen Code erstellen?'],
    ['/mehr', 'Bartholomäus zum Admin machen', /zum Admin machen\?/],
    ['/mehr', 'Bartholomäus entfernen', /entfernen\?/],
    ['/mehr', 'WG verlassen', 'WG verlassen?'],
    ['/mehr', 'Name ändern', 'Name ändern'],
    ['/mehr', 'Passwort ändern', 'Passwort ändern'],
    ['/mehr', 'Alle Anmeldungen beenden', 'Alle Anmeldungen beenden?'],
  ]);
});

test('Dialoge unter „Datenschutz“: Meine Daten und Konto löschen', async ({ newFlat }) => {
  test.setTimeout(90_000);
  const page = (await awayFlat(newFlat)).page;
  await auditDialogs(page, [
    ['/datenschutz', 'Meine Daten ansehen', 'Meine Daten'],
    ['/datenschutz', 'Konto löschen', 'Konto endgültig löschen?'],
  ]);
});
