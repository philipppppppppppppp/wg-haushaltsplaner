# API

**Schritt 5 im Schaubild · Verantwortlich: API-Agent**

Hier steht der Vertrag zwischen Client und Server. Er entsteht *vor* dem Code, damit Frontend und Backend gleichzeitig arbeiten können, ohne sich zu widersprechen. Änderungen am Vertrag nur über ein Issue „4 · Entscheidung“.

| Datei | Inhalt |
|---|---|
| `openapi.yaml` | Alle Endpunkte mit Ein- und Ausgaben (Vertrag) |
| `konventionen.md` | Regeln für Pfade, Fehlerformat, Datumsangaben |

**Gelesen von:** BE, FE, QA. **Q-Regel:** Q-KO-1 (alle Antworten entsprechen `openapi.yaml`).
