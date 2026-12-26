# 0002 · Technische Grundlagen

- **Datum:** 2026-12-26
- **Status:** vom Orchestrator festgelegt; Philipp kann es über ein Issue „4 · Entscheidung“ ändern
- **Issue:** #2
- **Entschieden von:** Orchestrator

## Worum ging es?

Damit mehrere Agenten parallel arbeiten können, müssen Stack und Verträge vor dem Code feststehen. Stack laut `AGENTS.md`: npm workspaces, React/Vite, Express/SQLite, Vitest, Playwright, alles in TypeScript.

## Optionen und Entscheidung

| Frage | Optionen | Gewählt, weil |
|---|---|---|
| Mobile | A: Capacitor · B: React Native · C: Swift und Kotlin | **A:** ein Code-Stand für Web, iOS und Android; in `AGENTS.md` vorgesehen. |
| Apple/Google-Login | A: ID-Token, Server prüft mit `jose` gegen die JWKS · B: Firebase Auth | **A:** kein weiterer Dienst, keine Daten an Dritte über die Anmeldung hinaus, selbst testbar. |
| Sitzung | A: httpOnly-Cookie im Browser, Bearer-Token nativ · B: Token überall | **A:** Cookie schützt im Browser vor Auslesen (CSRF-Schutz nötig); die native Hülle braucht Bearer. |
| Geld | A: ganze Cent · B: Gleitkomma-Euro | **A:** keine Rundungsfehler (Q-SA-3). |
| Aufbau | A: Ordner je Feature ohne Querimporte, Gemeinsames in `domain/` und `lib/` · B: Schichten über alles | **A:** passt zu Q-WA-4 und den Pfad-Zuständigkeiten. |
| Vertrag | A: `docs/api/openapi.yaml`, Client-Typen daraus erzeugt · B: Typen von Hand | **A:** eine Quelle, Abweichungen fallen beim Typprüfen auf (Q-KO-1). |

## Folgen

- Ohne konfigurierte Client-IDs sind die Apple- und Google-Knöpfe ausgeblendet; echt testen lässt sich das erst mit Konten von Philipp.
- iOS lässt sich in der Agenten-Umgebung nicht bauen (kein Mac).
- Vertragsänderungen nach dem Start laufen über ein Issue „4 · Entscheidung“.
