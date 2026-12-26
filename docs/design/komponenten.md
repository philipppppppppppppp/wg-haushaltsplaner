# Komponenten (Vertrag mit FE)

Stand: 26.12.2026 · Quelle: `client/src/styles/` (Einstieg `index.css`, schon in `main.tsx` importiert) · Zielbild: [Klickprototyp](../prototyp/wg-haushaltsplaner-prototyp.html).

FE baut alle Bildschirme nur mit diesen Klassen. Fehlt etwas, ist das eine Übergabe an UX; Änderungen an Tokens laufen über ein Issue „4 · Entscheidung“.

## Grundregeln

- Präfix `wg-`. Teile heißen `wg-teil__element`, Varianten `wg-teil--variante`.
- Zustände möglichst über ARIA (`aria-pressed`, `aria-current`, `aria-invalid`, `disabled`), sonst `is-*` (`is-done`, `is-leaving`, `is-paused`, `is-today`, `is-winner`, `is-parent`, `is-checked`).
- `style` nur für Messwerte: `style={{ '--wg-value': '42%' } as React.CSSProperties}`. Farben kommen immer aus Klassen.
- Beim Zusammensetzen gilt: eigene Überschriftenebenen sinnvoll wählen (eine `h1` je Seite).

## Darstellung (Hell, Dunkel, System)

`data-theme="light"` oder `data-theme="dark"` am `<html>`-Element. Für „System“ das Attribut entfernen. Die Wahl speichert FE (AK-M-2a). Tokens: `--wg-bg`, `--wg-surface`, `--wg-ink`, `--wg-muted`, `--wg-primary`, `--wg-accent`, `--wg-ok`, `--wg-bad`, `--wg-warn`, `--wg-space-1…6`, `--wg-radius-s…xl`, `--wg-text-xs…display`, `--wg-dur`. Vollständig in `tokens.css`, Werte nachgerechnet in [kontraste.md](kontraste.md).

## Hilfsklassen

| Klasse | Zweck |
|---|---|
| `wg-stack` | untereinander mit Abstand |
| `wg-row`, `--end`, `--between`, `--center` | nebeneinander mit Umbruch |
| `wg-grow` | füllt den Rest einer Zeile |
| `wg-columns` | Karten in 1 bis 3 Spalten, je nach Breite |
| `wg-fields` | Formularfelder nebeneinander, am Handy untereinander |
| `wg-muted`, `wg-small`, `wg-meta`, `wg-pos`, `wg-neg` | Text |
| `wg-sr-only` | nur für Screenreader |

## Icons

Inline-SVG, `class="wg-icon"`, `viewBox="0 0 24 24"`, `aria-hidden="true"`. Die Pfade stehen im Prototyp unter „Icons“. Ein Knopf nur mit Icon braucht `aria-label`, das auch das Ziel nennt („Bad putzen tauschen“).

## App-Rahmen und Navigation

```html
<div class="wg-app">
  <a class="wg-skip" href="#inhalt">Zum Inhalt springen</a>
  <nav class="wg-nav" aria-label="Hauptnavigation">
    <div class="wg-nav__brand">
      <span class="wg-logo">…</span>
      <span class="wg-nav__brand-text"><b>WG-Planer</b><span class="wg-meta">WG-Name</span></span>
    </div>
    <a class="wg-nav__link" href="/" aria-current="page">
      <span class="wg-nav__icon">…</span><span class="wg-nav__label">Mein Plan</span>
      <span class="wg-badge">2<span class="wg-sr-only"> offene Anfragen</span></span>
    </a>
    <a class="wg-nav__link wg-nav__link--extra" href="/anwesenheit">…</a>
  </nav>
  <div class="wg-app__col">
    <header class="wg-top">
      <span class="wg-logo">…</span><span class="wg-top__title">WG-Name</span>
      <button type="button" class="wg-icon-btn" aria-label="Darstellung: System, wechseln">…</button>
    </header>
    <main class="wg-main" id="inhalt" tabindex="-1"><div class="wg-page">…</div></main>
  </div>
</div>
```

- Reihenfolge der Links: Mein Plan, WG-Plan, Kosten, Einkauf, Anwesenheit*, Duelle*, Tausch*, Mehr. Die mit * tragen `wg-nav__link--extra` (am Handy ausgeblendet, dort über „Mehr“ erreichbar).
- Am Handy bekommt „Mehr“ auf Anwesenheit, Duelle, Tausch und Datenschutz die Klasse `is-parent`.
- `wg-page--narrow` für Einkauf, Duelle, Tausch, Anwesenheitsliste, Datenschutz.
- Nach einem Seitenwechsel Fokus auf `main` und `document.title` setzen.

## Seitenkopf und Abschnitt

```html
<div class="wg-page-head">
  <div class="wg-page-head__text">
    <a class="wg-back wg-only-phone" href="/mehr">‹ Mehr</a>
    <h1>Tausch</h1><p class="wg-muted">Erklärung</p>
  </div>
  <button type="button" class="wg-btn">Tausch anbieten</button>
</div>
<section class="wg-section">
  <div class="wg-section-head"><h2>Meine Aufgaben</h2><a class="wg-link" href="/wg-plan">Ganzer WG-Plan</a></div>
  …
</section>
```

`wg-only-phone` blendet ab 760 px aus.

## Knöpfe

```html
<button type="button" class="wg-btn">Speichern</button>
<button type="button" class="wg-btn wg-btn--secondary">Meine Daten anzeigen</button>
<button type="button" class="wg-btn wg-btn--ghost">Abbrechen</button>
<button type="button" class="wg-btn wg-btn--accent">Spielen</button>
<button type="button" class="wg-btn wg-btn--danger">Löschen</button>
<button type="button" class="wg-btn wg-btn--wide wg-btn--apple">Mit Apple anmelden</button>
<button type="button" class="wg-btn wg-btn--wide wg-btn--google">Mit Google anmelden</button>
<button type="button" class="wg-icon-btn" aria-label="Schließen">…</button>
<button type="button" class="wg-link">Neu hier? Konto anlegen</button>
```

- Zusätze: `--small` (schmaler, weiterhin 44 px hoch), `--wide` (volle Breite).
- Zustände: Hover, gedrückt, Fokus (sichtbarer Rahmen), `disabled`. Während des Sendens `disabled` und `aria-busy="true"`, Text bleibt stehen.
- Ein deaktivierter Knopf braucht eine sichtbare Erklärung (z. B. „Löschen dürfen nur Admins.“), ein `title` allein reicht nicht.
- Links, die wie Knöpfe aussehen: `<a class="wg-btn">`.

## Karte, Chip, Avatar

```html
<section class="wg-card"><h2>Titel</h2>…</section>
<span class="wg-chip wg-chip--accent">jetzt</span>
<span class="wg-avatar wg-member-2" aria-hidden="true">B</span>
<span class="wg-avatar-pair" aria-hidden="true"><span class="wg-avatar wg-member-1">A</span><span class="wg-avatar wg-member-2">B</span></span>
<div class="wg-person"><span class="wg-avatar wg-avatar--large wg-member-1" aria-hidden="true">A</span>
  <div class="wg-person__text"><b>Du</b><span class="wg-meta">heute</span></div></div>
<ul class="wg-mini"><li><span class="wg-avatar wg-member-4" aria-hidden="true">D</span>
  <div class="wg-item__text"><b>David</b><span class="wg-meta">bis So., 27.12.</span></div></li></ul>
<ul class="wg-chips"><li class="wg-chip">Hafermilch</li></ul>
```

- Karte: `--warn`, `--soft`. Chip: `--primary`, `--accent`, `--ok`, `--warn`.
- Avatar: `--small`, `--large`; Farbe `wg-member-1` bis `-6` (Beitrittsreihenfolge, danach von vorn), Ehemalige `wg-member-former`. Der Name steht immer als Text daneben, die Farbe allein sagt nichts aus. `wg-dot` ist der farbige Punkt.

## Aufgabenzeile (auch Einkaufsartikel, Abwesenheit, offene Angebote)

```html
<ul class="wg-list">
  <li class="wg-item">
    <button type="button" class="wg-check" aria-label="Bad putzen als erledigt markieren">…Haken…</button>
    <div class="wg-item__text">
      <span class="wg-item__title">Bad putzen</span>
      <span class="wg-meta"><span class="wg-due wg-due--over">seit 2 Tagen fällig</span> · wöchentlich</span>
    </div>
    <div class="wg-item__actions">
      <button type="button" class="wg-icon-btn" aria-label="Bad putzen tauschen">…</button>
      <button type="button" class="wg-icon-btn" aria-label="Um Bad putzen duellieren">…</button>
    </div>
  </li>
</ul>
```

- Fälligkeit: `wg-due`, `--today`, `--over`. Der Text („heute“, „seit …“) trägt die Bedeutung, nicht die Farbe.
- Abhaken: `wg-check` bekommt `is-checked`, die Zeile `is-leaving`; nach 260 ms (bei reduzierter Bewegung sofort) aktualisieren.
- Einkauf: `wg-check` mit `aria-pressed`, Zeile im Korb `is-done`.

## WG-Plan-Karte

```html
<ul class="wg-tasks">
  <li class="wg-task">
    <div class="wg-task__head"><h3>Bad putzen</h3><span class="wg-chip">wöchentlich</span></div>
    <div class="wg-person">…</div>
    <p class="wg-meta">Danach: Ben → Carla → David</p>
    <div class="wg-task__foot">
      <button type="button" class="wg-btn wg-btn--small">Erledigt</button>
      <button type="button" class="wg-icon-btn" aria-label="Bad putzen bearbeiten">…</button>
    </div>
  </li>
</ul>
```

Pausiert: `wg-task is-paused` und das Wort „pausiert“ im Text.

## Mein Plan: Kopfkarte, Anfrage, Seitenspalte

```html
<div class="wg-dash">
  <div>
    <section class="wg-hero">
      <div><p class="wg-hero__greeting">Hallo Anna · Samstag, 26. Dezember</p><h1>Heute ist eine Aufgabe dran</h1></div>
      <ul class="wg-stats"><li class="wg-stat"><b>4</b>offen</li>…</ul>
      <svg class="wg-hero__art" aria-hidden="true">…</svg>
    </section>
    <section class="wg-section">
      <ul class="wg-list">
        <li class="wg-request wg-request--duel">
          <div class="wg-request__body"><span class="wg-avatar …">C</span><p><span class="wg-chip wg-chip--accent">Duell</span><br><b>Carla</b> fordert dich heraus.</p></div>
          <div class="wg-row"><button class="wg-btn wg-btn--accent">Spielen</button><button class="wg-btn wg-btn--ghost">Ablehnen</button></div>
        </li>
      </ul>
    </section>
  </div>
  <aside class="wg-dash__aside" aria-label="Aus der WG">…Karten…</aside>
</div>
```

Tausch-Anfrage: `wg-request` ohne `--duel`. Saldo-Karte: `<p class="wg-amount-big wg-neg">−12,00 €</p>` plus erklärender Satz. Ab 1120 px zweispaltig.

## Formular, Eingabefeld, Fehler

```html
<form class="wg-form" novalidate>
  <div class="wg-field">
    <label class="wg-label" for="amount">Betrag in €</label>
    <input class="wg-input" id="amount" inputmode="decimal" aria-invalid="true" aria-describedby="amount-error">
    <p class="wg-field-error" id="amount-error">Gib einen Betrag größer 0 ein, zum Beispiel 12,50.</p>
  </div>
  <div class="wg-fields">…zwei Felder…</div>
  <fieldset class="wg-fieldset">
    <legend>Aufgeteilt auf</legend>
    <div class="wg-pickset">
      <label class="wg-pick"><input type="checkbox" name="parts"><span><span class="wg-avatar wg-avatar--small wg-member-1" aria-hidden="true">A</span>Anna</span></label>
    </div>
  </fieldset>
  <p class="wg-alert" role="alert">Fehler zum ganzen Formular.</p>
</form>
```

- `select` und `textarea` bekommen ebenfalls `wg-input`. Hinweis unter dem Feld: `wg-hint` (per `aria-describedby` verbinden).
- Kategorien: `wg-pick` mit Radio und `<span class="wg-dot wg-cat--miete"></span>`.
- Beim Fehler: `aria-invalid="true"`, Meldung verbinden, Fokus ins erste fehlerhafte Feld, Eingaben bleiben erhalten.
- Ohne `aria-invalid` das Attribut weglassen. `wg-alert` erst einfügen, wenn es einen Fehler gibt.

## Dialog / Bottom-Sheet

```html
<dialog class="wg-dialog" aria-labelledby="dialog-title">
  <header class="wg-dialog__head">
    <h2 id="dialog-title">Neue Aufgabe</h2>
    <button type="button" class="wg-icon-btn" aria-label="Schließen">…</button>
  </header>
  <form class="wg-form">…
    <div class="wg-dialog__actions">
      <button type="button" class="wg-btn wg-btn--ghost">Abbrechen</button>
      <button type="submit" class="wg-btn">Anlegen</button>
    </div>
  </form>
</dialog>
```

- Mit `showModal()` öffnen: Fokusfalle, Escape und Rückgabe des Fokus kommen vom Browser (AK-M-1c). Das Ereignis `cancel` bzw. `close` in React abfangen. Unter 760 px Bottom-Sheet, sonst mittig.
- jsdom kennt `showModal` nicht: FE ergänzt in `test-setup.ts` einen kleinen Ersatz.
- Bestätigungsdialog (R10): Titel als Frage, ein Satz zu den Folgen, „Abbrechen“ (Vorauswahl) und `wg-btn--danger`.
- Daten anzeigen: `<pre class="wg-code-block" tabindex="0">`.
- Der Toast liegt unter dem Dialog: erst schließen, dann melden. Fehler im Dialog stehen als `wg-alert` darin.

## Toast mit Rückgängig

```html
<div class="wg-toast-region" role="status" aria-live="polite">
  <div class="wg-toast">
    <span>Erledigt. Ben ist am Sa., 02.01. dran.</span>
    <button type="button" class="wg-toast__action">Rückgängig</button>
  </div>
</div>
```

Die Hülle bleibt immer im Dokument, nur `wg-toast` kommt und geht. Mit „Rückgängig“ mindestens 6 Sekunden (R10), empfohlen 8; Zeit anhalten, solange Maus oder Fokus darauf sind. Ohne Rückgängig 4 Sekunden.

## Segment-Umschalter und Filter

```html
<div class="wg-seg" role="group" aria-label="Aufgaben filtern">
  <button type="button" class="wg-seg__btn" aria-pressed="true">Alle</button>
  <button type="button" class="wg-seg__btn" aria-pressed="false">Meine</button>
</div>
<div class="wg-chips wg-chips--scroll" role="group" aria-label="Kategorie">
  <button type="button" class="wg-filter" aria-pressed="false"><span class="wg-dot wg-cat--miete"></span>Miete</button>
</div>
```

`wg-filter` auch für Schnellvorschläge im Einkauf (dann ohne `aria-pressed`).

## Leer-, Lade- und Fehlerzustand

```html
<div class="wg-card wg-state">
  <div class="wg-state__icon">…</div>
  <h3>Noch keine Aufgaben</h3><p class="wg-muted">Lege die erste an, zum Beispiel „Bad putzen“.</p>
  <button type="button" class="wg-btn">Erste Aufgabe anlegen</button>
</div>

<div class="wg-state" role="status"><div class="wg-spinner" aria-hidden="true"></div><p>Lädt …</p></div>
<div class="wg-stack" role="status"><span class="wg-sr-only">Lädt …</span><div class="wg-skeleton"></div><div class="wg-skeleton"></div></div>

<div class="wg-card wg-state wg-state--error" role="alert">
  <div class="wg-state__icon">…</div>
  <h3>Keine Verbindung zum Server</h3><p class="wg-muted">Prüfe dein Netz und versuche es erneut.</p>
  <button type="button" class="wg-btn">Erneut versuchen</button>
</div>
```

Hinweisleiste: `<div class="wg-note">` (Warnung) oder `wg-note wg-note--error` mit `<span class="wg-note__text">` und optional Knopf oder Link.

## Kosten

```html
<div class="wg-kpis"><div class="wg-kpi wg-kpi--main">Gesamt im Dezember<b>3.120,40 €</b></div><div class="wg-kpi">Dein Anteil<b>780,10 €</b></div></div>

<ul class="wg-bars">
  <li class="wg-bar wg-cat--miete">
    <div class="wg-bar__label"><span class="wg-bar__name"><span class="wg-dot"></span>Miete</span><b>2.400,00 €</b></div>
    <div class="wg-bar__track" aria-hidden="true"><span class="wg-bar__fill" style="--wg-value: 100%"></span></div>
  </li>
</ul>

<div class="wg-months" role="group" aria-label="Monat wählen, Summen ohne Miete">
  <button type="button" class="wg-month" aria-pressed="true" aria-label="Dezember 2026: 720,40 €">
    <span>720</span><span class="wg-month__track"><span class="wg-month__fill" style="--wg-value: 60%"></span></span><span>Dez.</span>
  </button>
</div>

<ul class="wg-rows wg-card">
  <li><button type="button" class="wg-rowbtn">
    <span class="wg-tile wg-cat--lebensmittel" aria-hidden="true">L</span>
    <span class="wg-rowbtn__text"><b>Wocheneinkauf</b><span class="wg-meta">Sa., 26.12. · von dir · für alle</span></span>
    <span class="wg-rowbtn__amount"><b>64,37 €</b><span class="wg-meta">dein Teil 16,10 €</span></span>
  </button></li>
</ul>

<ul class="wg-list">
  <li class="wg-balance"><span class="wg-avatar wg-member-1" aria-hidden="true">A</span>
    <div class="wg-balance__body">
      <div class="wg-bar__label"><b>Du</b><span class="wg-pos">bekommst 12,00 €</span></div>
      <div class="wg-diverge" aria-hidden="true"><span class="wg-diverge__plus" style="--wg-value: 80%"></span></div>
    </div>
  </li>
  <li class="wg-transfer">
    <div class="wg-transfer__flow">Ben → Anna</div>
    <span class="wg-transfer__amount">12,00 €</span>
    <button type="button" class="wg-btn wg-btn--secondary wg-btn--small">Bezahlt</button>
  </li>
</ul>
```

- Kategorien: `wg-cat--miete`, `--nebenkosten`, `--lebensmittel`, `--haushalt`, `--freizeit`, `--sonstiges`.
- `--wg-value` = Wert geteilt durch den größten Wert. Balken für „Wer hat bezahlt?“ nehmen `wg-member-n` statt der Kategorie. Schulden: `wg-diverge__minus`.
- Balken sind Zierde; der Betrag steht immer als Text dabei (AK-F4-3c).

## Einkauf

```html
<form class="wg-card wg-add">
  <input class="wg-input" aria-label="Artikel" placeholder="Was fehlt?">
  <input class="wg-input" aria-label="Menge" placeholder="Menge">
  <button type="submit" class="wg-btn" aria-label="Hinzufügen">+<span class="wg-add__label">Hinzufügen</span></button>
</form>
<div class="wg-card wg-card--soft wg-checkout"><div><b>Fertig eingekauft?</b><p class="wg-meta">…</p></div><button type="button" class="wg-btn">Einkauf abrechnen</button></div>
```

## Anwesenheit: 3-Wochen-Raster

```html
<div class="wg-scroll" tabindex="0" role="region" aria-label="Anwesenheit der nächsten 3 Wochen">
  <table class="wg-timeline">
    <thead><tr><th scope="col"><span class="wg-sr-only">Person</span></th>
      <th scope="col" class="is-today is-weekend">Sa<b>26</b></th></tr></thead>
    <tbody><tr>
      <th scope="row"><span class="wg-avatar wg-avatar--small wg-member-1" aria-hidden="true">A</span>Anna</th>
      <td class="wg-day wg-day--away is-today" title="Urlaub"><span class="wg-sr-only">weg</span></td>
    </tr></tbody>
  </table>
</div>
<div class="wg-legend"><span><span class="wg-swatch"></span>da</span><span><span class="wg-swatch wg-swatch--away"></span>weg (gestreift)</span></div>
```

21 Tage ab heute. „Weg“ ist am Streifenmuster und am versteckten Text erkennbar (AK-F7-1d). Nur `wg-scroll` scrollt seitlich.

## Duell

```html
<ul class="wg-card wg-rules"><li class="wg-rule"><span class="wg-rule__icon">…</span><span><b>Stein</b><br>schlägt Schere</span></li></ul>

<fieldset class="wg-round"><legend>Runde 1</legend>
  <div class="wg-moves">
    <label class="wg-move"><input type="radio" name="r1" value="stein"><span>…Icon…Stein</span></label>
    <label class="wg-move"><input type="radio" name="r1" value="papier"><span>…Icon…Papier</span></label>
    <label class="wg-move"><input type="radio" name="r1" value="schere"><span>…Icon…Schere</span></label>
  </div>
</fieldset>

<ol class="wg-result">
  <li class="wg-result__row wg-result__row--head"><span></span><span class="wg-result__player">Du</span><span class="wg-result__sign">vs</span><span class="wg-result__player">Ben</span></li>
  <li class="wg-result__row" style="--wg-step: 0">
    <span class="wg-meta">Runde 1</span>
    <span class="wg-result__move is-winner">Schere<span class="wg-sr-only">, gewinnt</span></span>
    <span class="wg-result__sign" aria-hidden="true">&gt;</span>
    <span class="wg-result__move">Papier</span>
  </li>
  <li class="wg-result__final"><h3>Gewonnen!</h3><p>1:0. „Pflanzen gießen“ geht an Ben.</p></li>
</ol>
```

`--wg-step` 0, 1, 2 staffelt die Animation; bei „Bewegung reduzieren“ entfällt sie (AK-F3-3b). Verlauf und „Du wartest auf“: `wg-item` mit `wg-avatar-pair`.

## Anmeldung und Onboarding

```html
<div class="wg-auth">
  <section class="wg-brand"><div class="wg-brand__inner">
    <span class="wg-logo wg-logo--large">…</span><h1>WG-Planer</h1><p>Claim</p>
    <svg class="wg-brand__art" aria-hidden="true">…</svg>
    <ul class="wg-features"><li>…Icon…Text</li></ul>
  </div></section>
  <main class="wg-auth__panel"><div class="wg-auth__box">
    <h2>Willkommen zurück</h2> …Apple, Google… <div class="wg-divider">oder mit E-Mail</div> <form class="wg-form">…</form>
  </div></main>
</div>

<main class="wg-onboarding"><div class="wg-onboarding__box wg-onboarding__box--wide">
  <p class="wg-step">Schritt 2 von 2</p><h1>Wo wohnst du?</h1><div class="wg-columns">…zwei wg-card wg-form…</div>
</div></main>
```

`--wide` nur für „beitreten oder gründen“. Apple- und Google-Knopf nur, wenn der Anbieter konfiguriert ist (AK-A-2a).

## Mehr und Datenschutz

```html
<ul class="wg-card wg-rows wg-menu wg-only-phone">
  <li><a class="wg-rowbtn" href="/duelle"><span class="wg-tile">…Icon…</span><span class="wg-rowbtn__text"><b>Duelle</b><span class="wg-meta">Schere, Stein, Papier um Aufgaben</span></span><span class="wg-chip wg-chip--accent">1</span></a></li>
</ul>
<div class="wg-invite">
  <div class="wg-invite__text"><span class="wg-meta">Einladungscode</span><b class="wg-invite__code">AHORNWEG-7K2Q</b></div>
  <button type="button" class="wg-icon-btn" aria-label="Code kopieren">…</button>
</div>
<ul class="wg-bullets"><li>Name und E-Mail-Adresse</li></ul>
```

Großer Code nach dem Gründen: `wg-invite wg-invite--large`. Darstellung wählen: `wg-seg` mit System, Hell, Dunkel. Mitgliederliste: `wg-mini`.
