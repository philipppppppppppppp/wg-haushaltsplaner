# Datenschutz (SEC)

Stand: 28.12.2026 (geprüft in #23) · Technisches Konzept, **keine Rechtsberatung**. Vor öffentlichem Betrieb oder Store-Veröffentlichung Datenschutzerklärung und Impressum prüfen lassen.

## In Alltagssprache

Die App merkt sich, wie du heißt, deine E-Mail-Adresse und was ihr in der WG eintragt: Aufgaben, Tausch, Duelle, Ausgaben, Einkauf und wann jemand weg ist. Das sehen nur die Leute aus deiner WG, deine E-Mail-Adresse sehen sie nicht. Dein Passwort kann niemand lesen, auch wir nicht. Es gibt keine Werbung und kein Tracking. Du kannst dir alles ansehen und dein Konto löschen. Ausgaben bleiben dann ohne deinen Namen stehen, damit die Rechnung der anderen stimmt. Wer den Server betreibt, kann technisch auf die Datenbank zugreifen.

## Daten, Zweck, Speicherdauer

| Daten | Zweck | Wer sieht sie | Gespeichert bis |
|---|---|---|---|
| E-Mail | Anmeldung | nur du | Kontolöschung |
| Anzeigename, Farbe | Anzeige in der WG | deine WG | Kontolöschung |
| Passwort-Hash | Anmeldung | niemand (nur Server) | Kontolöschung |
| Apple-/Google-Kennung (`sub`) | Wiedererkennen | niemand (nur Server) | Kontolöschung |
| Sitzungen (nur Hash), Art `web`/`native`, Zeiten | angemeldet bleiben | niemand | Abmelden, sonst Ablauf (höchstens 180 Tage) |
| Nonce (nur Hash) | Apple/Google absichern | niemand | 10 Minuten |
| Mitgliedschaft (Beitritt, Austritt), Rolle | Rechte, Abrechnung, Reihenfolge der Restcents | deine WG | Ende der WG; bei Austritt oder Kontolöschung bleibt sie als „ehemalig“, weil Abrechnungen darauf verweisen |
| Aufgaben, Erledigtes, Tausch, Duelle, Einkauf | Kernfunktionen | deine WG (offene Duelle: zwei Beteiligte) | Ende der WG |
| Ausgaben, Zahlungen | Abrechnung | deine WG | Ende der WG |
| Ergebnisse gespielter Minispiele (`duel_runs`): Startwert, Spielprotokoll, Punkte deiner Startlage | faires Duell, nur ein Versuch | Punkte nur du, Protokoll niemand (nur Server) | jemand dagegen gespielt oder das Duell abgelehnt hat; sonst (auch nach Zurückziehen, Verfall oder Austritt) bis Kontolöschung oder Ende der WG |
| Abwesenheiten mit Grund | Aufgaben verteilen | deine WG | Löschen, Austritt, Kontolöschung |
| IP-Adresse (bei IPv6 das /56-Netz) | Versuchsgrenzen | niemand | nur im Arbeitsspeicher, höchstens 2 Stunden (bis zum Neustart des Servers, falls früher). Die Zähler werden in zwei Runden gelöscht: je nach Grenze nach höchstens 2 Minuten, 30 Minuten oder 2 Stunden |
| E-Mail bei Anmeldeversuchen | Versuchsgrenze je IP und E-Mail | niemand | nur im Arbeitsspeicher, höchstens 30 Minuten |

Gelöschte Einträge, die noch wiederherstellbar sind (R10), werden nach Ablauf der 10 Minuten endgültig entfernt, spätestens beim nächsten täglichen Aufräumen. Ausnahme: Aufgaben, zu denen es einen Tausch oder ein Duell gibt, bleiben als Teil des Verlaufs bis zum Ende der WG. Die Vorgänge für „Rückgängig“ (keine Namen, nur Nummern, Termine und Rolle) werden nach 30 Tagen entfernt, damit ein zu spätes „Rückgängig“ eine passende Meldung bekommt. In der Datenbankdatei wird Gelöschtes überschrieben (`PRAGMA secure_delete`). In der Zusatzdatei `wg.db-wal` kann es stehen bleiben, bis SQLite sie neu beschreibt oder der Server sauber beendet wird. In Backups bleiben gelöschte Daten, bis das Backup überschrieben wird; die Dauer soll `docs/betrieb/` festlegen (noch nicht beschrieben).

Nicht erhoben: Telefon, Adresse, Geburtsdatum, Standort, Kontakte, Kontodaten, Werbe-ID. Keine Analytics, keine Schriften oder Skripte von Dritten. Ausnahme: Die Anmeldeskripte von Apple bzw. Google, wenn der Betreiber den Anbieter einschaltet. Von ihnen übernimmt die App nur Kennung, E-Mail und Name; kein Foto.

## Deine Rechte

| Recht | Wie |
|---|---|
| Auskunft und Mitnahme | „Datenschutz“ → Datenauskunft als JSON (AK-D-1a) |
| Berichtigen | Name im Profil; andere Einträge in der App |
| Löschen | „Datenschutz“ → Konto löschen (AK-D-2a bis 2d) |
| Fragen, Widerspruch | an die Person, die den Server betreibt |

**Datenauskunft:** nur eigene Daten aus dem Konto und der WG, in der du gerade bist. Einträge aus früheren WGs sind nicht enthalten; dafür musst du dich an die Person wenden, die den Server betreibt. Nie enthalten: Passwort-Hash, Token, Nonces, `sub`, E-Mails anderer, Züge offener Duelle (auch die eigenen nicht). Andere Personen erscheinen nur mit Anzeigenamen.

## Konto löschen

Vorher sagt die App, dass das nicht rückgängig geht. Bestätigung: Passwort, bei reinen Apple-/Google-Konten das Wort „LÖSCHEN“. In **einer** Transaktion:

1. WG verlassen: Aufgaben nach R2 verteilen (R5), Admin-Nachfolge (AK-A-6b), Mitgliedschaft als „ehemalig“ markieren (nicht löschen); letzte Person löscht die WG samt Daten (AK-A-6c).
2. Löschen: Sitzungen, Identitäten, Abwesenheiten.
3. Konto-Zeile anonymisieren: `email = NULL`, `password_hash = NULL`, `display_name = 'Ehemaliges Mitglied'`, `deleted_at = jetzt`.

**Gemeinsame Kosten und Verläufe:** Ausgaben, Zahlungen, Erledigtes, Tausch und Duellverlauf bleiben und zeigen „Ehemaliges Mitglied“. Deshalb speichern diese Tabellen nur die Nutzer-ID, nie eine Kopie des Namens. Die Salden der anderen bleiben richtig (R8). Freitext, den jemand selbst geschrieben hat (Titel, Zweck), wird nicht durchsucht oder geändert.

**Austritt und Entfernen:** Wer die WG verlässt oder entfernt wird, behält das Konto. Die Mitgliedschaft wird nicht gelöscht, sondern mit Austrittszeitpunkt als „ehemalig“ gespeichert und gibt keinen Zugriff mehr. Die WG sieht die Person als „Ehemaliges Mitglied“; in der Abrechnung steht sie, solange ihr Saldo nicht null ist (R8, AK-F5-1b). Sie behält ihren Platz in der Reihenfolge der Restcents (R7). „Entfernen rückgängig“ (AK-A-5e) und ein erneuter Beitritt (AK-A-6d) nutzen denselben Eintrag.

**Offen vor einer Store-Veröffentlichung:** Apple erwartet bei „Mit Apple anmelden“ zusätzlich den Widerruf der Apple-Tokens beim Löschen. Die App speichert keine solchen Tokens. Bis das gebaut ist, zeigt sie den Hinweis, den Zugriff in den Einstellungen des Apple-Kontos zu entfernen; ob das für die Prüfung reicht, ist ungeklärt.

## Logs ohne Personendaten

**Stand heute:** Der Server schreibt nur Start, Stopp, Migrationen und unerwartete Fehler (Methode, Pfad, Stacktrace). Anfragen und Anmeldeversuche werden nicht protokolliert. Die folgenden Regeln gelten, falls mehr dazukommt.

- **Erlaubt:** Zeit, Methode, Pfad ohne Query, Statuscode, Dauer, Ereignisname (z. B. `login_failed`), Nutzer-ID.
- **Verboten:** E-Mail, Name, IP-Adresse, Header, Cookies, Token, Passwort, ID-Token, Nonce, Einladungscode, Anfrage-Inhalte, Freitext.
- Fehlerprotokolle mit Stacktrace dürfen keine Eingabewerte enthalten.
- Aufbewahrung höchstens 14 Tage. Ein vorgeschalteter Proxy darf IP-Adressen loggen; dann gilt dort dieselbe Frist.
