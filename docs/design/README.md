# Design

**Schritte 2 und 5 im Schaubild · Verantwortlich: UX-Agent**

Hier liegt, *wie* die App aussieht und sich bedienen lässt. Die Design-Tokens (`client/src/styles/tokens.css`) und die Klassennamen sind ein Vertrag mit dem Frontend: Änderungen daran nur über ein Issue „4 · Entscheidung“.

| Datei | Inhalt |
|---|---|
| [komponenten.md](komponenten.md) | Alle Bausteine mit Klassennamen, HTML-Beispiel, Zuständen und ARIA (Vertrag mit FE) |
| [ablaeufe.md](ablaeufe.md) | Navigation, Hauptabläufe, Regeln für Fehlertexte |
| [wireframes.md](wireframes.md) | Aufbau je Bildschirm und Breite, Handy zuerst |
| [kontraste.md](kontraste.md) | Berechnete Kontraste hell und dunkel |
| [kontrast.mjs](kontrast.mjs) | Skript dazu: `node docs/design/kontrast.mjs` |

**Gelesen von:** FE, QA. **Q-Regeln:** Q-IA-1 bis Q-IA-4, Q-SA-1.
