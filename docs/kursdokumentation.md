# Kursdokumentation: WG-Planer

Für die Kursleitung und für Philipp. Stand 28.12.2026. Kurs „Agentische Systementwicklung“.

Jede Aussage hat einen Beleg im Repository. Meist ist es ein Eintrag im [Logbuch](logbuch.md) (hier mit der Issue-Nummer, zum Beispiel „Logbuch #62“) oder ein Protokoll. Prüfberichte der einzelnen Pull Requests liegen nicht als Dateien im Repo. Ihre Funde stehen im Logbuch.

## Worum es geht

Eine App für Wohngemeinschaften mit 3 bis 6 Personen: Aufgabenplan, Tausch, Duell mit Minispielen, Kosten, Aufteilung, Einkaufsliste und Anwesenheit (F1 bis F7, [README](../README.md#funktionen)). Ziel des Kurses war weniger die App als die Frage, wie weit KI-Agenten sie unter Aufsicht eines Menschen bauen können.

## Wie gearbeitet wurde

**Die Beteiligten** ([AGENTS.md](../AGENTS.md)):

- **Ein Mensch, Philipp.** Er gibt Ziele vor, gibt frei und entscheidet. Er schreibt keinen Code.
- **Ein Koordinator.** Er startet die Agenten, legt Pull Requests an und führt sie zusammen. Er soll keinen Code schreiben.
- **Zehn Rollen:** PM (Planung), UX (Design), FE (Oberfläche), BE (Server), API (Schnittstelle), QA (Tests), SEC (Sicherheit), OPS (Betrieb und Prüfungen), MAINT (Wartung), DOKU (Dokumentation). Jede Rolle darf nur ihre Ordner ändern. MAINT hat bis heute keinen Eintrag im Logbuch; seine Aufgabe #21 ist offen.

**Der Ablauf** je Aufgabe:

1. Issue mit Abnahmekriterien, von Philipp freigegeben.
2. Eigener Branch, eine Rolle.
3. Pull Request mit Modell, Integrationstest und Learning.
4. Prüfung durch eine andere Rolle (QA, bei Sicherheitsthemen auch SEC). Kein Agent prüft sich selbst.
5. Automatische Checks auf GitHub (`tests` und `quality-gate`).
6. Merge durch den Koordinator. Philipp hat das am 26.12.2026 erlaubt ([Entscheidung 0001](entscheidungen/0001-ein-branch-und-pr-je-issue.md), [AGENTS.md](../AGENTS.md)).

**Abweichungen vom Plan**, die im Logbuch stehen:

- In M3 durfte aus der Arbeitsumgebung nur ein GitHub-Branch benutzt werden. Die Issue-Branches gab es nur lokal, die Pull Requests liefen nacheinander (Logbuch „M3 Koordination“).
- Bei den Minispielen baute ein Agent ein Spiel über Ordnergrenzen hinweg, und der Koordinator änderte einzelne Werte, löste einen Konflikt und führte Nachprüfungen selbst aus (Logbuch „Vorgehen bei den Minispielen“, [Entscheidung 0004](entscheidungen/0004-minispiele-im-duell.md)).

## Welche Modelle

Die Kursvorgabe: kleinere Modelle, kein Claude Opus oder Fable. Versionen stehen hier nur so, wie sie im Logbuch stehen.

| Abschnitt | Code, Tests, Doku | Koordination |
|---|---|---|
| Einrichten des Repositorys (19.12.) | Claude Opus 5.5, bewusst abweichend von der Vorgabe (Logbuch „Setup des Repositorys“) | nicht getrennt |
| M0, M1, M2 | Claude Sonnet 5.6 (Logbuch #2 bis #51) | nicht im Logbuch |
| M3 | Claude Sonnet 5.6 | Claude Opus 5.6 (Logbuch „M3 Koordination“) |
| Neues Aussehen, Minispiele | Claude Sonnet 5.6 | Claude Opus 5.6 (Logbuch #74 und „Vorgehen bei den Minispielen“) |
| M4 | Claude Sonnet 5.6 (Logbuch #17 bis #24); eine kleine Folgekorrektur in #18 ein Claude-Haiku-Modell | Claude Opus 5.6 (Logbuch „M4 Koordination“) |

Die Folgekorrektur sorgt dafür, dass die Auskunftsdatei nach dem Teilen nicht mehr sofort gelöscht wird. Welche Haiku-Version das war, ist nicht festgehalten. Die Koordination mit Opus weicht von der Kursvorgabe ab; der Koordinator sollte dafür keinen Code schreiben (siehe Abweichungen oben).

## Was entstanden ist

| Meilenstein | Inhalt | Beleg |
|---|---|---|
| M0 | Anforderungen, Roadmap, Design, Sicherheitskonzept, API-Vertrag, Grundgerüst, automatische Prüfungen | Logbuch #2 bis #7, [M0](qa/integrationstests/m0.md) |
| M1 | Anmeldung, WG, Haushaltsplan, Tausch | Logbuch #8 bis #12, #26, [M1](qa/integrationstests/m1.md) |
| M2 | Duell mit Schere, Stein, Papier, verdeckte Züge | Logbuch #13, #27, #14, #28, [M2](qa/integrationstests/m2.md) |
| M3 | Kosten, Ausgleich, Einkaufsliste | Logbuch #15 bis #62, [M3](qa/integrationstests/m3.md) |
| Zusätzlich | Aussehen „Zuhause“, fünf Minispiele um Punkte | Logbuch #64 bis #75, [Minispiele](qa/integrationstests/minispiele.md) |
| M4 | Anwesenheit, Konto- und WG-Verwaltung, Datenschutz, Gesamttest, Sicherheitsprüfung, Doku | Logbuch #17, #31, #18, #23, #22, #24, [M4](qa/integrationstests/m4.md) |

Stand der Prüfung am Ende: Im [GitHub-Lauf zu PR 91](https://github.com/philipppppppppppppp/wg-haushaltsplaner/actions/runs/52335557396), mit dem gemeinsamen Stand aus #17, #31, #18, #23 samt Nachbesserung und #22, liefen alle 137 Browsertests grün, ebenso alle Vitest-Tests im Check `tests`. 139 von 141 Abnahmekriterien sind in Testnamen genannt, zwei davon nur teilweise geprüft (AK-M-3b, AK-A-2b; Logbuch #22, [Qualitätsbericht](qa/berichte/2026-12-28-gesamtpruefung.md)). Nach der Sicherheitsprüfung 813 Server-Tests grün (Logbuch #23). Von 70 Sicherheitsanforderungen sind 52 erfüllt, 4 nicht erfüllt, 14 nicht anwendbar ([Sicherheitsbericht](sicherheit/reviews/2026-12-28-asvs-level-1.md)).

## Was gut lief

- **Verträge zuerst.** Service-Tabelle, `openapi.yaml` und Rechte-Matrix gab es vor dem Code. Danach passten die Teile oft ohne Änderung zusammen (Logbuch #8, #10, #31, #18).
- **Prüfung durch eine andere Rolle fand echte Fehler**, die die eigenen Tests nicht sahen: ein Angriff, der den Server ohne Anmeldung sekundenlang blockierte (Logbuch #10), eine doppelte Buchung beim Ausgleich (Logbuch #15, #30), eine Startlage, die man sich neu aussuchen konnte (Logbuch #64), ein Trennungstest, der auch ohne den Trennfilter grün blieb (Logbuch #23).
- **Tests gegen sich selbst geprüft.** Gegenproben mit absichtlich falschem Code zeigten, dass Grün etwas bedeutet (Logbuch #4, #23, #62).
- **Parallel arbeiten** auf gestapelten Branches und nach festen Verträgen sparte Wartezeit (Logbuch „M3 Koordination“, #74, #18).
- **Ehrliche Protokolle.** Die Einträge nennen auch eigene Fehler und Sackgassen, daraus stammen die Learnings.

## Was nicht gut lief

**Reviews fanden viel, was zurückging.** Beispiele:

- Schon der Sicherheitsentwurf widersprach den Fachregeln (Logbuch #6, Nachbesserung).
- Ein nachgeladenes Auswahlfeld stellte still auf „Nichts“ um, und ein Angebot ging ohne Gegenleistung raus (Logbuch #51).
- In M4: eine falsche Fehlermeldung nach dem Aufräumen, die der Test festgeschrieben hatte (#17); sechs Mängel in der neuen Oberfläche (#18); vier im Sicherheitsteil (#23); fünf in Testliste, Prüfskript, Teststrategie und Gesamtlauf (#22). Fünf der sechs Aufgaben gingen einmal zurück, alle außer #31 (Logbuch „M4 Koordination“).

**Manches fiel erst spät auf.**

- Die doppelte Buchung fand das Review (Logbuch #15). Die erste Behebung, eine Sperre von 60 Sekunden, reichte nicht: Der Integrationstest zeigte, dass eine alte Anzeige danach noch bucht. Erst der mitgeschickte Stand half (Logbuch #30, #62).
- Die Datenschutzseite versprach an drei Stellen mehr, als der Server hielt. Das zeigte sich erst beim Abgleich der Texte mit dem Server (Logbuch #18).
- Verschlüsselter Betrieb (HTTPS) war seit #6 geplant ([Bedrohungsmodell](sicherheit/bedrohungsmodell.md), T9), fehlt aber und steht erst seit #23 als Mangel fest ([Bericht](sicherheit/reviews/2026-12-28-asvs-level-1.md), M2).
- Lokal grün, auf GitHub rot: ein Zeitlimit (Logbuch #26) und eine zu breite Seite durch eine andere Schrift (Logbuch #30).

**Der erste Entwurf für das neue Aussehen wurde abgelehnt.** Er war fertig gebaut und mit Tests geprüft, bevor der Auftraggeber ihn sah: „Das Design soll echter und moderner wirken“. Danach drei Richtungen als Bilder zur Auswahl und ein zweiter Umbau (Logbuch #74, #75).

**Nutzungslimit.** Am 28.12. gab es drei Unterbrechungen, rund 4:16 bis 4:30, 6:54 bis 9:34 und 13:25 bis 14:30 Uhr. Dabei wurden Agenten mitten in der Arbeit gestoppt, ein zweiter übernahm (Logbuch „Vorgehen bei den Minispielen“, #65, #70). Um das Limit zu schonen, sollte ein Agent ein Spiel möglichst allein bauen ([Entscheidung 0004](entscheidungen/0004-minispiele-im-duell.md)); FE baute teils auch die Regeln (Logbuch #66, #67).

**Doku hinkte nach.** Das Logbuch war seit M1 nicht nachgeführt und wurde nach M3 nachgetragen (Logbuch #60). Die Anleitung stimmte nach einer Änderung am Duell nicht mehr (Logbuch #71).

**Wiederkehrende Stolperfallen.** Ein Formatierer ohne Projekteinstellung formatierte mehrfach fremde Dateien um (Logbuch #27, #17, #70). Ein Commit enthielt einen Link auf eine private Sitzung und wurde vor dem Hochladen bereinigt (Logbuch #31).

## Was offen ist

**Nicht gebaut** ([Roadmap](anforderungen/roadmap.md)):

- Soll: native App und Anmeldung mit Apple oder Google (#19), Docker und Android (#20), Logging und Backup (#21), Lasttest und Lighthouse (#32).
- Kann: als App auf den Startbildschirm (#33), Ausprobieren im Browser ohne Installation (#34), CSV-Export (#35).

**Nicht bereit fürs Internet:** kein HTTPS, kein Backup, keine Datenschutzerklärung ([Sicherheitsbericht](sicherheit/reviews/2026-12-28-asvs-level-1.md), [Qualitätsbericht](qa/berichte/2026-12-28-gesamtpruefung.md)).

**Offene Mängel:** unkomprimierte Auslieferung durch den Server ([M4](qa/integrationstests/m4.md#mängel)), Einladungscode läuft nicht ab, keine Obergrenze für Einträge (im Sicherheitsbericht die Mängel „M1“ und „M3“), drei CodeQL-Meldungen für Philipp zur Entscheidung (Sicherheitsbericht).

**Nicht geprüft:** echte Handys, Safari und WebKit, Firefox, native App, Apple und Google mit echten Konten, Lighthouse, Vorlesehilfen, Docker und Capacitor, HTTPS, Backup. Die Anleitung wurde unter Windows und macOS nicht von Hand durchgegangen.

## Was wir beim nächsten Mal anders machen

Vorschläge des DOKU-Agenten aus den Learnings, noch nicht beschlossen:

1. **Aussehen früh zeigen.** Erst Bilder mehrerer Richtungen, dann bauen (Logbuch #74).
2. **Zusammenspiel früh prüfen.** Zwei Personen, offene Fenster, veraltete Anzeigen schon in der ersten Aufgabe mit Oberfläche, nicht erst im Integrationstest (Logbuch #51, #62).
3. **Formatierer festlegen.** Eine Prettier-Einstellung ins Repo legen und in der CI prüfen (Logbuch #17, #70).
4. **Betrieb früher angehen.** HTTPS und Backup vor den Zusatzfunktionen planen (Sicherheitsbericht).
5. **Logbuch je Pull Request** nachführen statt gesammelt (Logbuch #60).
6. **Koordination und Modellvorgabe** vorab klären und das Modell des Koordinators je Meilenstein festhalten. Für M0 bis M2 fehlt es.
7. **Prüfberichte im Repo ablegen**, damit die Funde nicht nur zusammengefasst belegt sind.
8. **Nutzungslimit einplanen:** kleine Schritte, oft committen (Logbuch „Vorgehen bei den Minispielen“).
