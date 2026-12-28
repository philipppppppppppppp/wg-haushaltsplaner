# Abläufe und Fehlertexte

Stand: 26.12.2026 · Stories: [user-stories.md](../anforderungen/user-stories.md) · Bausteine: [komponenten.md](komponenten.md)

## Navigation

```mermaid
flowchart TD
  A[Anmeldung] -->|ohne WG| O[Onboarding: beitreten oder gründen]
  A -->|mit WG| P[Mein Plan]
  O --> P
  P --- W[WG-Plan] --- K[Kosten] --- E[Einkauf] --- M[Mehr]
  M --> AN[Anwesenheit]
  M --> D[Duelle]
  M --> T[Tausch]
  M --> DS[Datenschutz]
```

| Breite | Navigation |
|---|---|
| unter 760 px | Tab-Leiste unten: Mein Plan, WG-Plan, Kosten, Einkauf, Mehr. Anwesenheit, Duelle, Tausch über „Mehr“, dort mit „‹ Mehr“ zurück. |
| 760 bis 1119 px | schmale Leiste links mit 8 Bereichen |
| ab 1120 px | Seitenleiste mit Beschriftung |

Zähler (offene Anfragen an mich): „Mein Plan“ (Tausch und Duell), „Duelle“, „Tausch“.

## Aufgabe abhaken (Q-IA-3, AK-F1-3f)

1. App starten: „Mein Plan“ ist die Startseite (0 Taps).
2. Haken links an der Aufgabe antippen (**1 Tap**). Kein Bestätigungsdialog.
3. Die Zeile gleitet weg, der Toast nennt, wer wann dran ist, mit „Rückgängig“ (**2. Tap**, nur bei Bedarf).

Von jeder anderen Seite: Tab „Mein Plan“, dann Haken (2 Taps).

## Hauptabläufe

| Ablauf | Schritte | Ergebnis |
|---|---|---|
| Registrieren | „Konto anlegen“ · Name, E-Mail, Passwort · absenden | Onboarding |
| Anmelden mit Apple oder Google | Knopf · Anbieter-Fenster · beim ersten Mal Anzeigename | Onboarding oder Mein Plan |
| WG gründen | Name · „WG gründen“ · Code kopieren · „Los geht's“ | Mein Plan, leer |
| Aufgabe anlegen | WG-Plan · „Aufgabe“ · Titel, Intervall, Fälligkeit, Person · „Aufgabe anlegen“ | Toast: wer anfängt |
| Tausch anbieten | Tausch-Symbol an der Aufgabe · Person, Gegenleistung · „Angebot senden“ | Liste „Von dir“ |
| Tausch annehmen | Anfrage auf „Mein Plan“ · „Annehmen“ | Toast |
| Herausfordern | Duell-Symbol · Gegner, Einsatz · 3 Züge (oder „Zufällig wählen“) · „Herausfordern“ | Züge bleiben verdeckt |
| Duell spielen | „Spielen“ · Einsatz, 3 Züge · „Spielen“ | Ergebnisdialog Runde für Runde |
| Ausgabe erfassen | Kosten · „Ausgabe“ · Betrag, Kategorie, Zahler, Beteiligte · „Speichern“ | Liste und Salden neu |
| Ausgleichen | Kosten · Ausgleich · „Bezahlt“ | Toast mit „Rückgängig“ |
| Einkaufen | Artikel abhaken (in den Korb) · „Einkauf abrechnen“ · Betrag | Ausgabe „Einkauf: …“, Toast mit „Rückgängig“ |
| Abwesenheit | Anwesenheit · „Abwesenheit“ · Von, Bis, Grund · „Eintragen“ | Toast: Anzahl umverteilter Aufgaben |

## Löschen und Rückgängig (Q-SA-1, R10)

Jedes Löschen: Bestätigungsdialog, dann Toast mit „Rückgängig“ (mindestens 6 Sekunden). Ausnahmen ohne Rückgängig, die das im Dialog sagen: Konto löschen und WG verlassen.

## Zustände jeder Datenansicht

Laden (Skeleton oder Spinner) · Inhalt · leer (erklärt den nächsten Schritt) · Fehler („Erneut versuchen“, Eingaben bleiben erhalten, AK-M-1d).

## Fehlertexte (Q-IA-4)

Regeln:

1. Sagen, **was zu tun ist**, nicht nur, was schief ging.
2. Deutsch, Du-Form, kurze Sätze, keine Fehlernummern oder Fachwörter.
3. Ein Beispiel zeigen, wenn ein Format verlangt ist.
4. Keine Schuldzuweisung („Ungültige Eingabe“, „Du hast falsch …“ vermeiden).
5. Am Feld, wenn es ein Feld betrifft; sonst über den Knöpfen (`wg-alert`) oder als Zustand auf der Seite.
6. Nichts verraten: bei der Anmeldung nicht sagen, ob die E-Mail existiert (AK-A-1e).
7. Meldet der Server eine Meldung (`error.message`, `error.fields`), zeigt die App diese. Die Texte unten gelten für Server und Client.

| Situation | Nicht so | So |
|---|---|---|
| Betrag falsch | „Invalid amount“ | „Gib einen Betrag größer 0 ein, zum Beispiel 12,50.“ |
| Zu viele Nachkommastellen | „Format falsch“ | „Höchstens 2 Stellen nach dem Komma, zum Beispiel 12,50.“ |
| Titel leer | „Pflichtfeld“ | „Gib der Aufgabe einen Namen, zum Beispiel „Bad putzen“.“ |
| Passwort kurz | „Passwort ungültig“ | „Das Passwort braucht mindestens 8 Zeichen.“ |
| Anmeldung | „User not found“ | „E-Mail oder Passwort stimmt nicht.“ |
| Zu viele Versuche | „429“ | „Zu viele Versuche. Probiere es in 15 Minuten wieder.“ (Zeit vom Server) |
| Code unbekannt | „Nicht gefunden“ | „Diesen Einladungscode kennen wir nicht. Frag in deiner WG nach dem aktuellen Code.“ |
| Angebot verfallen | „Conflict“ | „Dieses Angebot gilt nicht mehr. Die Ansicht wurde neu geladen.“ (die App lädt selbst neu) |
| Person abwesend | „Nicht möglich“ | „Ben ist gerade weg. Das geht erst wieder, wenn Ben zurück ist.“ |
| Keine Verbindung | „Network Error“ | „Keine Verbindung zum Server. Prüfe dein Netz und versuche es erneut.“ |
