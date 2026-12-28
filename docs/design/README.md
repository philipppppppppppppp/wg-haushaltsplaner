# Design

**Schritte 2 und 5 im Schaubild · Verantwortlich: UX-Agent**

Hier liegt, *wie* die App aussieht und sich bedienen lässt. Die Design-Tokens (`client/src/styles/tokens.css`) und die Klassennamen sind ein Vertrag mit dem Frontend: Änderungen daran nur über ein Issue „4 · Entscheidung“.

Für das **Aussehen** gilt seit dem 28.12.2026 das neue Erscheinungsbild. Der Klickprototyp in `docs/prototyp/` gilt nur noch für die **Funktionen**.

| Datei | Inhalt |
|---|---|
| [erscheinungsbild.md](erscheinungsbild.md) | „Zuhause“: Idee, Farben, Schrift, Foto, Formen und was wir vermeiden |
| [komponenten.md](komponenten.md) | Alle Bausteine mit Klassennamen, HTML-Beispiel, Zuständen und ARIA (Vertrag mit FE) |
| [ablaeufe.md](ablaeufe.md) | Navigation, Hauptabläufe, Regeln für Fehlertexte |
| [wireframes.md](wireframes.md) | Aufbau je Bildschirm und Breite, Handy zuerst |
| [kontraste.md](kontraste.md) | Berechnete Kontraste hell und dunkel |
| [kontrast.mjs](kontrast.mjs) | Skript dazu: `node docs/design/kontrast.mjs` |

**Gelesen von:** FE, QA. **Q-Regeln:** Q-IA-1 bis Q-IA-4, Q-SA-1.
