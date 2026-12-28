# Komponenten (Vertrag mit FE)

Stand: 28.12.2026 · Quelle: `client/src/styles/` (Einstieg `index.css`, in `main.tsx` importiert) · Aussehen: [erscheinungsbild.md](erscheinungsbild.md). Der [Klickprototyp](../prototyp/wg-haushaltsplaner-prototyp.html) gilt nur noch für die Funktionen.

FE baut alle Bildschirme nur mit diesen Klassen. Fehlt etwas, ist das eine Übergabe an UX; Änderungen an Tokens laufen über ein Issue „4 · Entscheidung“.

## Grundregeln

- Präfix `wg-`. Teile heißen `wg-teil__element`, Varianten `wg-teil--variante`.
- Zustände möglichst über ARIA (`aria-pressed`, `aria-current`, `aria-invalid`, `disabled`), sonst `is-*` (`is-done`, `is-leaving`, `is-paused`, `is-today`, `is-winner`, `is-parent`, `is-checked`).
- Angaben in Meta-Zeilen trennt ein Komma („heute, wöchentlich“), kein Mittelpunkt. `document.title` mit Gedankenstrich („Kosten – WG-Planer“).
- `style` nur für Messwerte: `style={{ '--wg-value': '42%' } as React.CSSProperties}`. Farben kommen immer aus Klassen.
- Beim Zusammensetzen gilt: eigene Überschriftenebenen sinnvoll wählen (eine `h1` je Seite).

## Darstellung (Hell, Dunkel, System)

`data-theme="light"` oder `data-theme="dark"` am `<html>`-Element. Für „System“ das Attribut entfernen. Die Wahl speichert FE (AK-M-2a). Tokens: `--wg-bg`, `--wg-surface`, `--wg-ink`, `--wg-muted`, `--wg-primary`, `--wg-accent`, `--wg-ok`, `--wg-bad`, `--wg-warn`, `--wg-signal`, `--wg-on-signal`, `--wg-bar`, `--wg-hero`, `--wg-font`, `--wg-font-display`, `--wg-space-1…6`, `--wg-radius-s…xl`, `--wg-text-xs…display`, `--wg-dur`. Vollständig in `tokens.css`, Werte nachgerechnet in [kontraste.md](kontraste.md).

## Hilfsklassen

| Klasse | Zweck |
|---|---|
| `wg-stack` | untereinander mit Abstand |
| `wg-row`, `--between`, `--center` | nebeneinander mit Umbruch |
| `wg-grow` | füllt den Rest einer Zeile |
| `wg-columns` | Flächen in 1 bis 3 Spalten, je nach Breite |
| `wg-fields` | Formularfelder nebeneinander, am Handy untereinander |
| `wg-muted`, `wg-small`, `wg-meta`, `wg-pos`, `wg-neg` | Text |
| `wg-sr-only` | nur für Screenreader |

## Icons

Inline-SVG, `class="wg-icon"`, `viewBox="0 0 24 24"`, `aria-hidden="true"`, Strich 1,9 mit runden Enden. Icons stehen in der Navigation (immer mit Wort), in den Zeilen von „Mehr“ und an Knöpfen, wo ein Wort nicht reicht (Tauschen, Duellieren, Bearbeiten, Schließen). Ein Knopf nur mit Icon braucht `aria-label`, das auch das Ziel nennt („Bad putzen tauschen“).

## App-Rahmen und Navigation

```html
<div class="wg-app">
  <a class="wg-skip" href="#inhalt">Zum Inhalt springen</a>
  <nav class="wg-nav" aria-label="Hauptnavigation">
    <div class="wg-nav__brand"><img class="wg-logo" src="/icon.svg" alt="" width="32" height="32"><b class="wg-wordmark">WG-Planer</b></div>
    <div class="wg-nav__list">
      <a class="wg-nav__link" href="/" aria-current="page">
        <span class="wg-nav__icon"><svg class="wg-icon">…</svg></span>
        <span class="wg-nav__label">Mein Plan</span>
        <!-- nur bei Zähler > 0 --><span class="wg-badge">2<span class="wg-sr-only"> offene Anfragen</span></span>
      </a>
      <a class="wg-nav__link wg-nav__link--extra" href="/duelle">…</a>
    </div>
  </nav>
  <div class="wg-app__col">
    <header class="wg-top">
      <span class="wg-top__title">WG Kastanienallee 12</span>
      <button type="button" class="wg-icon-btn" aria-label="Darstellung: System, wechseln">…</button>
    </header>
    <main class="wg-main" id="inhalt" tabindex="-1"><div class="wg-page">…</div></main>
  </div>
</div>
```

- Reihenfolge der Links: Mein Plan, WG-Plan, Kosten, Einkauf, Anwesenheit*, Duelle*, Tausch*, Mehr. Die mit * tragen `wg-nav__link--extra` (am Handy ausgeblendet, dort über „Mehr“ erreichbar).
- Am Handy bekommt „Mehr“ auf diesen Unterseiten die Klasse `is-parent`.
- `wg-top`: am Handy Kopfzeile (auf „Mein Plan“ durchsichtig über dem Foto und mitscrollend), am Tablet Zeile über dem Inhalt, ab 1120 px Fuß der Seitenleiste.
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

`wg-only-phone` blendet ab 760 px aus. Die Überschrift und der Hauptknopf stehen in einer Zeile, der Satz darunter über die volle Breite; passt beides nicht nebeneinander, rutscht der Knopf unter die Überschrift.

Ein Zähler (`wg-chip` direkt nach der `h2`, z. B. „Offene Anfragen“, „Im Korb“) steht unmittelbar hinter der Überschrift; ein Link rechts.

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

## Fläche, Chip, Initialen

```html
<section class="wg-card wg-card--soft"><h2>Dein Saldo</h2>…</section>
<section class="wg-plain"><h2>Zuletzt erledigt</h2><ul class="wg-lines"><li>…</li></ul></section>
<span class="wg-chip">weg</span>
<span class="wg-avatar wg-member-2" aria-hidden="true">J</span>
<span class="wg-avatar-pair" aria-hidden="true"><span class="wg-avatar wg-member-1">A</span><span class="wg-avatar wg-member-2">J</span></span>
<div class="wg-person"><span class="wg-avatar wg-avatar--large wg-member-1" aria-hidden="true">A</span>
  <div class="wg-person__text"><b>Du</b><span class="wg-meta">heute</span></div></div>
<ul class="wg-mini"><li><span class="wg-avatar wg-member-4" aria-hidden="true">T</span>
  <div class="wg-item__text"><b>Tim</b><span class="wg-meta">bis So., 27.12.</span></div></li></ul>
<ul class="wg-list wg-cart" aria-label="Im Korb"><li class="wg-item"><span class="wg-item__text">Hafermilch</span></li></ul>
```

- `wg-card`: Fläche in `surface-2` ohne Rand und Schatten, nie ineinander. Darin werden helle Knöpfe weiß mit Linie.
- `wg-plain` mit `wg-lines`: Abschnitt ohne Fläche, Zeilen mit dünner Linie (rechte Spalte).
- `wg-chip` ist nur Text. Direkt in `wg-section-head` ist `--accent` der rote Zählerkreis; sonst färben `--accent`, `--ok` und `--warn` nur den Text.
- Initialen: `--small`, `--large`; Farbe `wg-member-1` bis `-6` (Beitrittsreihenfolge, danach von vorn), Ehemalige `wg-member-former`. Der Name steht immer als Text daneben, die Farbe allein sagt nichts aus.

## Aufgabenzeile (auch Einkaufsartikel, Abwesenheit, offene Angebote)

```html
<ul class="wg-list">
  <li class="wg-item">
    <button type="button" class="wg-check" aria-label="Bad putzen als erledigt markieren">…Haken…</button>
    <div class="wg-item__text">
      <span class="wg-item__title">Bad putzen</span>
      <span class="wg-meta"><span class="wg-due wg-due--over">seit 2 Tagen fällig</span>, wöchentlich</span>
    </div>
    <div class="wg-item__actions">
      <button type="button" class="wg-icon-btn" aria-label="Bad putzen tauschen">…</button>
      <button type="button" class="wg-icon-btn" aria-label="Um Bad putzen duellieren">…</button>
    </div>
  </li>
</ul>
```

- `wg-list`: keine Flächen, Zeilen durch eine Linie getrennt, Inhalt auf der Fluchtlinie. `wg-cart` sind die niedrigen Zeilen im Dialog „Einkauf abrechnen“.
- Nach einer überfälligen Angabe steht kein sichtbares Komma, nur Leerraum (das Komma ist `wg-sr-only`).
- Fälligkeit: `wg-due`, `--today`, `--over` (roter Text, kein Schildchen). Der Text („heute“, „seit …“) trägt die Bedeutung, nicht die Farbe.
- `wg-check`: Kreis 26 px im 44-px-Tippziel; gedrückt oder erledigt grün gefüllt mit Haken.
- Abhaken: `wg-check` bekommt `is-checked`, die Zeile `is-leaving`; nach 260 ms (bei reduzierter Bewegung sofort) aktualisieren.
- Einkauf: `wg-check` mit `aria-pressed`, Zeile im Korb `is-done`.

## WG-Plan-Zeile

```html
<ul class="wg-tasks">
  <li class="wg-task">
    <div class="wg-task__head"><h2>Bad putzen</h2><span class="wg-chip">wöchentlich</span></div>
    <div class="wg-person">…<span class="wg-chip">weg</span></div>
    <div class="wg-task__done"><button type="button" class="wg-btn wg-btn--small">Erledigt</button></div>
    <p class="wg-meta wg-task__next">Danach Jonas, Mira, Tim</p>
    <div class="wg-task__tools">
      <button type="button" class="wg-icon-btn" aria-label="Bad putzen bearbeiten">…</button>
      <button type="button" class="wg-icon-btn" aria-label="Bad putzen pausieren">…</button>
      <button type="button" class="wg-icon-btn" aria-label="Bad putzen löschen">…</button>
    </div>
  </li>
</ul>
```

- Reihenfolge im DOM wie oben. `wg-task__done` und `wg-task__next` nur, wenn es etwas zu zeigen gibt; dann bleibt kein Leerraum.
- Unter 1000 px drei Zeilen: Titel und Rhythmus; Person und „Erledigt“; „Danach“ und Werkzeuge (rechtsbündig).
- Ab 1000 px eine Zeile mit festen Spalten, Knopf und Symbole stehen über alle Zeilen in einer Flucht.
- „weg“ ist eine Information, also ein Chip ohne Ton, direkt neben dem Namen.
- Pausiert: `wg-task is-paused` (Titel gedämpft, Initiale grau) und das Wort „pausiert“ im Text.

## Mein Plan: Fotokopf, Anfrage, rechte Spalte

```html
<div class="wg-dash">
  <div>
    <section class="wg-hero">
      <div class="wg-hero__text">
        <h1>Heute ist eine Aufgabe dran</h1>
        <p class="wg-hero__greeting">Hallo Anna, heute ist Montag, 28. Dezember.</p>
        <ul class="wg-stats"><li class="wg-stat"><b>3</b>offen</li>…</ul>
      </div>
      <div class="wg-hero__people" aria-hidden="true">
        <span class="wg-avatar wg-member-1">A</span><span class="wg-avatar wg-member-4 is-away">T</span>
      </div>
    </section>
    <section class="wg-section">
      <ul class="wg-list">
        <li class="wg-request wg-request--duel">
          <div class="wg-request__body"><span class="wg-avatar …">M</span><p><span class="wg-chip">Duell</span><br><b>Mira</b> fordert dich heraus.</p></div>
          <!-- Tausch: ohne Etikett, nur der Satz: <p><b>Jonas</b> bietet dir „Küche wischen“ an.</p> -->
          <div class="wg-row"><button class="wg-btn wg-btn--accent">Spielen</button><button class="wg-btn wg-btn--ghost">Ablehnen</button></div>
        </li>
      </ul>
    </section>
  </div>
  <aside class="wg-dash__aside" aria-label="Aus der WG">…</aside>
</div>
```

Beim Tausch steht kein Etikett „Tausch“ über dem Satz, Initiale und Satz liegen auf einer Mittellinie (mit Etikett, wie beim Duell, bleibt die Initiale oben). Die Anfrage ist eine `surface-2`-Fläche mit zwei gleich breiten Knöpfen (unter etwa 300 px Platz untereinander). `wg-btn--accent` sieht wie der Hauptknopf aus. `wg-hero__people` erscheint ab 760 px unten rechts im Foto, wer weg ist, halb durchsichtig. Ab 1120 px stehen Anfragen und Aufgaben links, die rechte Spalte ist 320 px breit. Saldo: `wg-card wg-card--soft` mit `<p class="wg-amount-big wg-neg">−12,00 €</p>`, Satz und `wg-link`.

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
- Kategorien: `wg-pick` mit Radio und dem Wort.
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

- Der Kopf klebt oben; `scroll-padding-top` hält nach einem Formularfehler Feld und Label sichtbar.
- Mit `showModal()` öffnen: Fokusfalle, Escape und Rückgabe des Fokus kommen vom Browser (AK-M-1c). Das Ereignis `cancel` bzw. `close` in React abfangen. Unter 760 px Bottom-Sheet, sonst mittig.
- jsdom kennt `showModal` nicht: FE ergänzt in `test-setup.ts` einen kleinen Ersatz.
- Bestätigungsdialog (R10): Titel als Frage, ein Satz zu den Folgen, „Abbrechen“ (Vorauswahl) und `wg-btn--danger`.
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

## Segment-Reiter und Filter

```html
<div class="wg-seg" role="group" aria-label="Aufgaben filtern">
  <button type="button" class="wg-seg__btn" aria-pressed="true">Alle</button>
  <button type="button" class="wg-seg__btn" aria-pressed="false">Meine</button>
</div>
<div class="wg-chips wg-chips--scroll" role="group" aria-label="Kategorie">
  <button type="button" class="wg-filter" aria-pressed="false">Miete</button>
</div>
```

Segment: große Text-Reiter, je 8 px Polster und 8 px Abstand; die Leiste steht um 8 px nach außen, so beginnen Text und Trennlinie auf der Fluchtlinie. Der Unterstrich steht nur unter dem Wort (Tippziel mindestens 44 px). `wg-chips--scroll` scrollt am Handy waagerecht, mit 20 px Rand an beiden Enden, und bricht ab 760 px um. „Erledigt“ im WG-Plan ist nur bei heute fälligen und überfälligen Aufgaben der Hauptknopf, sonst `wg-btn--secondary`. `wg-filter`: Rahmen mit Radius 12, gewählt in Tinte gefüllt; auch für Schnellvorschläge im Einkauf (dann ohne `aria-pressed`).

## Leer-, Lade- und Fehlerzustand

```html
<div class="wg-state">
  <h3>Noch keine Aufgaben</h3><p class="wg-muted">Lege die erste an, zum Beispiel „Bad putzen“.</p>
  <button type="button" class="wg-btn">Erste Aufgabe anlegen</button>
</div>

<div class="wg-state" role="status"><div class="wg-spinner" aria-hidden="true"></div><p>Lädt …</p></div>
<div class="wg-stack" role="status"><span class="wg-sr-only">Lädt …</span><div class="wg-skeleton"></div><div class="wg-skeleton"></div></div>

<div class="wg-state wg-state--error" role="alert">
  <h3>Keine Verbindung zum Server</h3><p class="wg-muted">Prüfe dein Netz und versuche es erneut.</p>
  <button type="button" class="wg-btn">Erneut versuchen</button>
</div>
```

Linksbündig, ohne Icon, Balken und Karte; beim Fehler ist die Überschrift rot. Ladeplatzhalter sehen wie Listenzeilen aus. Hinweis: `<div class="wg-note">` bzw. `wg-note wg-note--info` (z. B. „Gerade weg: …“), mit `<span class="wg-note__text">`. Fehler in Formularen: `wg-alert`.

## Kosten

```html
<!-- Ausgaben: Kontoauszug -->
<div class="wg-section-head"><h2>Dezember 2026</h2><b class="wg-ledger__sum">2.722,51 €</b></div>
<ul class="wg-list wg-ledger">
  <li><button type="button" class="wg-rowbtn">
    <span class="wg-day-mark" aria-hidden="true"><b>17</b>Do.</span>
    <span class="wg-rowbtn__text"><b>Weihnachtsdeko</b><span class="wg-meta"><span class="wg-sr-only">Do., 17.12., </span>Freizeit, von Mira, für alle</span></span>
    <span class="wg-rowbtn__amount"><b>23,90 €</b><span class="wg-meta">dein Teil 5,98 €</span></span>
  </button></li>
</ul>

<!-- Schmaler als 480 px: „dein Teil“ steht rechts neben der Meta-Angabe, wenn beides passt, sonst darunter. -->
<!-- Beträge im Minus mit echtem Minuszeichen „−“ (formatEuro). -->

<!-- Übersicht -->
<div class="wg-totals">
  <p class="wg-total wg-total--main"><b>2.722,51 €</b>gesamt im Dezember</p>
  <p class="wg-total"><b>684,15 €</b>dein Anteil</p>
</div>

<ul class="wg-bars">
  <li class="wg-bar">
    <div class="wg-bar__label"><span class="wg-bar__name">Miete</span><b>2.400,00 €</b></div>
    <div class="wg-bar__track" aria-hidden="true"><span class="wg-bar__fill" style="--wg-value: 100%"></span></div>
  </li>
</ul>

<div class="wg-months" role="group" aria-label="Monat wählen, Summen ohne Miete">
  <button type="button" class="wg-month" aria-pressed="true" aria-label="Dezember 2026: 720,40 €">
    <span>720</span><span class="wg-month__track"><span class="wg-month__fill" style="--wg-value: 60%"></span></span><span>Dez.</span>
  </button>
</div>

<!-- Ausgleich -->
<ul class="wg-list">
  <li class="wg-balance"><span class="wg-avatar wg-member-1" aria-hidden="true">A</span>
    <div class="wg-balance__body">
      <div class="wg-bar__label"><b>Du</b><span class="wg-pos">bekommst 12,00 €</span></div>
      <div class="wg-diverge" aria-hidden="true"><span class="wg-diverge__plus" style="--wg-value: 80%"></span></div>
    </div>
  </li>
</ul>
<ul class="wg-list">
  <li class="wg-transfer">
    <div class="wg-transfer__flow">…Jonas zahlt Mira…</div>
    <span class="wg-transfer__amount">12,00 €</span>
    <button type="button" class="wg-btn wg-btn--secondary wg-btn--small">Bezahlt</button>
  </li>
</ul>
```

- Alle Balken sind `ink`, die gewählte Säule auch; Kategorie und Person stehen als Wort da. Nicht gewählte Säulen `--wg-bar`.
- `--wg-value` = Wert geteilt durch den größten Wert. Schulden: `wg-diverge__minus`.
- Balken sind Zierde; der Betrag steht immer als Text dabei (AK-F4-3c).

## Einkauf

```html
<form class="wg-add">
  <input class="wg-input" aria-label="Artikel" placeholder="Was fehlt?">
  <input class="wg-input" aria-label="Menge" placeholder="Menge">
  <button type="submit" class="wg-btn">Hinzufügen</button>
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

- Ein langer Name steht in `wg-timeline__name` und wird mit Auslassungspunkten gekürzt, damit die Tage sichtbar bleiben.
- „Heute“ trägt in der Kopfzeile die dunkle Fläche, die Felder der Spalte nur eine feine Linie.
- Darunter „Eingetragen“ in `wg-section wg-absences` (höchstens 720 px) als `wg-list` mit `wg-item`: Initiale, Name, Grund und Zeitraum, „läuft gerade“ oder ab wann, Papierkorb nur, wenn man löschen darf.
- Im Dialog stehen die Schnellwahl („Dieses Wochenende“, „Nächste Woche“) und die Vorschläge für den Grund als `wg-chips` mit `wg-filter` und `aria-pressed`.

## Duell

```html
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
    <h1>WG-Planer</h1><p>Satz zur App</p>
  </div></section>
  <main class="wg-auth__panel"><div class="wg-auth__box">
    <div class="wg-row wg-row--between"><h2>Willkommen zurück</h2>…Darstellung…</div>
    …Apple, Google… <div class="wg-divider">oder mit E-Mail</div> <form class="wg-form">…</form>
  </div></main>
</div>

<main class="wg-onboarding"><div class="wg-onboarding__box">
  <h1>Hallo Anna! Wo wohnst du?</h1><p class="wg-step">Schritt 2 von 2</p><div class="wg-columns">…zwei wg-card wg-form…</div>
</div></main>
```

Das Foto steht am Handy und Tablet oben, ab 900 px links über die volle Höhe. Onboarding ist eine schlichte Spalte von 480 px. Apple- und Google-Knopf nur, wenn der Anbieter konfiguriert ist (AK-A-2a).

## Mehr und Datenschutz

```html
<div class="wg-more">
  <ul class="wg-list wg-menu">
    <li class="wg-only-phone"><a class="wg-item wg-rowbtn" href="/duelle"><svg class="wg-icon">…</svg><span class="wg-item__text"><b>Zu den Duellen</b><span class="wg-meta">Spiele um Aufgaben</span></span></a></li>
    <li><a class="wg-item wg-rowbtn" href="/datenschutz">…</a></li>
  </ul>
  <section class="wg-more__wg">…</section>
  <div class="wg-more__side"><section>Dein Konto</section><section>Darstellung</section></div>
</div>
<div class="wg-invite">
  <div class="wg-invite__text"><span class="wg-meta">Einladungscode</span><b class="wg-invite__code">AHORNWEG-7K2Q</b></div>
  <button type="button" class="wg-icon-btn" aria-label="Code kopieren">…</button>
</div>
<ul class="wg-bullets"><li>Name und E-Mail-Adresse</li></ul>
```

Großer Code nach dem Gründen: `wg-invite wg-invite--large`. Der Code bricht nie um. Darstellung wählen: `wg-seg` mit System, Hell, Dunkel.

- „Mehr“ hat keine Flächen: Abschnitte durch Abstand, Zeilen durch Linien. Ab 1000 px zwei Spalten, links die WG.
- Die Zeile „Datenschutz“ steht auf jeder Breite, die anderen nur am Handy.
- Mitglieder: `wg-list` mit `wg-item wg-member-row`. Verwalten sind Textknöpfe (`wg-link`) in `wg-member-actions`, erst die Nachfrage hat den Knopf. Zwischenüberschrift: `wg-subhead`.
- Konto: `wg-person wg-account`, darunter zwei Reihen `wg-linkrow`: erst „Name ändern“ und „Passwort ändern“ als unterstrichene Textknöpfe (`wg-link`), dann „Abmelden“ und „Alle Anmeldungen beenden“.
- Datenschutz: `wg-privacy__part` je Thema, höchstens 38 rem, durch Linien getrennt.
- Auskunft im Dialog: `wg-facts` (Angaben als Paare), je Art ein `details.wg-details` mit Anzahl, das JSON als `pre.wg-json`.
- Rot nur für Fehler, Zähler und das endgültige Löschen. Was nicht löscht, bestätigt man mit dem Hauptknopf.

## Spiele im Duell

Stile in `client/src/styles/spiele.css`, Bausteine in `client/src/components/duel/`.

| Baustein | Klasse | Zweck |
|---|---|---|
| Spiele auf „Duelle“ | `wg-games`, `wg-game-tile`, `wg-photo` | Foto 4:3, Name, eine Zeile. Die ganze Kachel ist ein Knopf ohne Rahmen und Schatten. 2, 3 oder 4 Spalten. |
| Spieldialog (`GameDialog`) | `wg-game-info`, `wg-rule-list` | großes Foto, Regeln, „Üben“ und „Herausfordern“. Auf flachen Bildschirmen Foto neben den Regeln. |
| Spielauswahl (`GamePicker`) | `wg-picker`, `wg-motif` | Radiogruppe mit kleinen Fotos |
| Ergebnis (`Score`) | `wg-score`, `wg-scores`, `wg-outcome` | „412 Punkte“ groß, beim Ergebnis beide nebeneinander |
| Spielrahmen (`GameFrame`) | `wg-game`, `wg-game__bar`, `wg-game__stage` | ganzer Bildschirm, deckende Leiste mit Name, Rest, Punkten und „Beenden“. Kein Scrollen, kein Zoomen. |
| Setzkasten | `wg-kasten`, `wg-ablage`, `wg-teil`, `wg-stein` | Fotos; Größen hängen an `--brett` (Kantenlänge des Kastens) |

Ein neues Minispiel: [spiele/README.md](spiele/README.md). Text steht nie direkt auf dem Holzfoto.
