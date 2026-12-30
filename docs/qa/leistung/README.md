# Leistung: Messung vor und nach der Optimierung (#96)

## Ergebnis

Die App ist auf dem gedrosselten Handy deutlich schneller: „/“ zeigt beim ersten Besuch seinen Inhalt nach 3478 statt 6454 ms, und die Lighthouse-Leistung der acht Seiten liegt bei 98 bis 100 statt 86 bis 93.
Seitenwechsel, Datenmenge und Spielstarts sind überwiegend besser geworden, einige Werte aber nicht (siehe [Nicht besser geworden](#nicht-besser-geworden)).
Im Durchgang am 30.12.2026 wurde kein Fehler der App gefunden.

## So wurde gemessen

- Vorher: Stand `524ed36`, gemessen am 28.12.2026. Nachher: Stand `b9286ac`, gemessen am 30.12.2026.
- Gleiches Skript auf gleichem Rechner: 4 Kerne (Intel Xeon, 2,1 GHz), Linux, Node 24.24.0, Chrome, frische Datenbank mit Demo-Daten.
- Zur Kontrolle wurde der alte Stand am 30.12. noch einmal gemessen: „/“ 6450 ms beim ersten und 4366 ms beim zweiten Besuch, der Server ähnlich wie am 28.12. Der Rechner misst also gleich.
- Je Wert 3 Läufe, angegeben ist der Median. Ausnahme Server: je Route 100 Abrufe, p50 und p95.
- Lighthouse 13.9.1, Profil „mobil“ mit seiner eigenen simulierten Drosselung.
- Laden und Seitenwechsel: Handyformat 390 x 844, Netz „Fast 3G“ (562 ms Umlauf, 180 kB/s), Prozessor 4x gebremst.
- Spiele: Laden mit derselben Drosselung, ab dem Tippen auf die Kachel. Die Bildrate wird nur mit 4x gebremstem Prozessor gemessen.
- Server: ohne Drosselung, auf demselben Rechner.
- kB sind hier 1024 Byte. In den Tabellen steht immer „vorher / nachher“.

Wiederholen, im Projektordner (Lighthouse landet in einem Ordner außerhalb des Projekts):

```sh
npm ci && npm run build && npm install --prefix ../messwerkzeug lighthouse@13.9.1 && LIGHTHOUSE_DIR=../messwerkzeug node docs/qa/leistung/messen.mjs . ergebnis.json
```

Unter Windows die Variable vorher setzen (PowerShell: `$env:LIGHTHOUSE_DIR="../messwerkzeug"`). Mit `CHROME_PATH` lässt sich ein installiertes Chrome nutzen.
Die Rohwerte stehen in [`vorher.json`](vorher.json) und [`nachher.json`](nachher.json).

## Lighthouse mobil

Leistung und Barrierefreiheit in Punkten von 100.

| Seite | Leistung | Barriere­freiheit | FCP ms | LCP ms | TBT ms | CLS | Speed Index | kB | Anfragen |
|---|---|---|---|---|---|---|---|---|---|
| `/anmelden` | 93 / 99 | 100 / 100 | 1205 / 964 | 3204 / 2211 | 0 / 35 | 0 / 0 | 1205 / 964 | 573 / 319 | 11 / 12 |
| `/` | 90 / 98 | 100 / 100 | 1206 / 957 | 3536 / 2089 | 4 / 37 | 0,063 / 0,063 | 1206 / 957 | 623 / 289 | 26 / 19 |
| `/wg-plan` | 89 / 100 | 100 / 100 | 1207 / 958 | 3728 / 1911 | 9 / 0 | 0 / 0 | 1207 / 958 | 428 / 148 | 23 / 14 |
| `/kosten` | 86 / 99 | 100 / 100 | 1206 / 951 | 4210 / 2151 | 15 / 22 | 0,007 / 0,007 | 1206 / 951 | 445 / 154 | 24 / 15 |
| `/einkauf` | 90 / 99 | 100 / 100 | 1208 / 959 | 3660 / 1948 | 11 / 33 | 0,006 / 0,006 | 1208 / 959 | 422 / 149 | 21 / 14 |
| `/anwesenheit` | 88 / 100 | 100 / 100 | 1206 / 955 | 3887 / 1908 | 3 / 0 | 0 / 0 | 1206 / 955 | 422 / 150 | 20 / 14 |
| `/duelle` | 92 / 99 | 100 / 100 | 1206 / 958 | 3278 / 2149 | 2 / 12 | 0 / 0 | 1206 / 1047 | 624 / 282 | 29 / 26 |
| `/mehr` | 90 / 99 | 100 / 100 | 1204 / 909 | 3661 / 2160 | 8 / 0 | 0 / 0 | 1204 / 909 | 425 / 149 | 20 / 13 |

## Erster Besuch

| Seite | Inhalt da ms | Foto da ms | kB | Anfragen |
|---|---|---|---|---|
| `/anmelden` | 4514 / 2783 | 6035 / 3423 | 573 / 319 | 11 / 12 |
| `/` | 6454 / 3478 | 7809 / 4639 | 623 / 321 | 26 / 28 |
| `/kosten` | 5968 / 3414 | kein Foto | 445 / 156 | 24 / 16 |
| `/duelle` | 6371 / 3393 | kein Foto | 624 / 315 | 29 / 35 |

## Zweiter Besuch

| Seite | Inhalt da ms | Foto da ms | kB | Anfragen |
|---|---|---|---|---|
| `/anmelden` | 2597 / 1931 | 3145 / 1294 | 9 / 4 | 11 / 12 |
| `/` | 4388 / 2151 | 4912 / 1317 | 26 / 7 | 26 / 19 |
| `/kosten` | 3870 / 2126 | kein Foto | 33 / 11 | 24 / 15 |
| `/duelle` | 3859 / 2040 | kein Foto | 32 / 10 | 29 / 26 |

## Minispiele

| Spiel | spielbar ms | kB | Anfragen | Bildabstand Median ms | Bildabstand p95 ms | Bilder über 34 ms in % |
|---|---|---|---|---|---|---|
| Setzkasten | 2574 / 2588 | 336 / 290 | 5 / 13 | nicht gemessen | nicht gemessen | nicht gemessen |
| Endspiel | 2435 / 2023 | 314 / 233 | 3 / 11 | nicht gemessen | nicht gemessen | nicht gemessen |
| Fallobst | 4205 / 3180 | 537 / 369 | 7 / 15 | 16,7 / 16,7 | 50,1 / 33,4 | 21,1 / 1,5 |
| Überschlag | 5430 / 3283 | 608 / 353 | 22 / 17 | 33,3 / 16,7 | 33,4 / 33,4 | 3,3 / 0,5 |
| Trödelschlacht | 3864 / 2854 | 495 / 301 | 8 / 16 | 16,7 / 16,7 | 16,8 / 16,7 | 0 / 0 |

Ein Bildabstand von 16,7 ms entspricht 60 Bildern je Sekunde. Setzkasten und Endspiel haben keine laufende Bewegung, dort misst das Skript keine Bildrate.

## Seitenwechsel

Der erste Block sind erste Aufrufe, „zurück“ ist der zweite Aufruf derselben Seite.

| Wechsel | Zeit ms | kB | Anfragen |
|---|---|---|---|
| `/wg-plan` erstes Mal | 1337 / 684 | 19 / 5 | 7 / 4 |
| `/kosten` erstes Mal | 1440 / 672 | 37 / 7 | 7 / 5 |
| `/einkauf` erstes Mal | 1300 / 651 | 16 / 5 | 5 / 4 |
| `/wg-plan` zurück | 689 / 88 | 10 / 5 | 4 / 4 |
| `/kosten` zurück | 736 / 72 | 17 / 7 | 5 / 5 |
| `/einkauf` zurück | 665 / 81 | 8 / 5 | 4 / 4 |

## Server

| Route | p50 ms | p95 ms | Byte auf der Leitung | Kodierung nachher |
|---|---|---|---|---|
| `/api/overview` | 3,21 / 3,73 | 5,22 / 7,96 | 3508 / 835 | br |
| `/api/tasks` | 1,63 / 2,21 | 2,69 / 3,65 | 3276 / 469 | br |
| `/api/expenses` | 1,87 / 2,62 | 3,8 / 3,8 | 7959 / 776 | br |
| `/api/wg` | 1,42 / 1,54 | 1,99 / 2,36 | 510 / 510 | keine |
| `/api/auth/me` | 1,31 / 1,35 | 1,77 / 1,76 | 136 / 136 | keine |

## Nicht besser geworden

| Was | Vorher / nachher | Grund |
|---|---|---|
| CLS auf `/` | 0,063 / 0,063 | Die Kopfzeile nimmt erst 52 px ein. Sobald der Kopf mit dem Küchenfoto da ist, liegt sie am Handy durchsichtig darüber und der Inhalt rückt nach oben (`plan.css`). Unter 0,1 gilt als gut. Nicht geändert. |
| CLS auf `/kosten` und `/einkauf` | 0,007 / 0,007 und 0,006 / 0,006 | Sehr klein, nicht bearbeitet. |
| TBT auf `/anmelden`, `/`, `/kosten`, `/einkauf` und `/duelle` (auf den anderen drei Seiten besser) | zum Beispiel `/` 4 / 37 ms, `/anmelden` 0 / 35 ms | Vermutlich, weil jetzt mehr gleichzeitig startet. Nicht einzeln nachgemessen. Weit unter 200 ms. |
| Barrierefreiheit | 100 / 100 | War schon voll. |
| Setzkasten spielbar | 2574 / 2588 ms | Praktisch gleich. Die kleineren Bilder wirken sich hier nicht aus, die Ursache wurde nicht untersucht. |
| Anfragen je Spielstart | zum Beispiel Setzkasten 5 / 13, Trödelschlacht 8 / 16 (nur Überschlag sinkt: 22 / 17) | Spielcode liegt in eigenen Dateien, und während des Starts werden andere Seiten vorab geladen. Die Datenmenge ist trotzdem kleiner. |
| Anfragen beim ersten Besuch | `/` 26 / 28, `/duelle` 29 / 35, `/anmelden` 11 / 12 (dort auch beim zweiten Besuch) | Vorabladen und aufgeteilte Dateien. |
| Server p50 und p95 | zum Beispiel `/api/overview` p95 5,22 / 7,96 ms | Der Server komprimiert jetzt (3508 auf 835 Byte). Das kostet Rechenzeit, bleibt aber weit unter 300 ms. Kleine Antworten ohne Komprimierung schwanken nur. |
| Bildrate Fallobst und Überschlag | Median 16,7 ms, aber p95 33,4 ms | Bei 4x gebremstem Prozessor fällt ab und zu ein Bild aus (1,5 % und 0,5 % über 34 ms), also knapp unter 60 Bildern je Sekunde. Vorher waren es 21,1 % und 3,3 %. |
| Bildabstand Trödelschlacht | Median 16,7 / 16,7 ms | War schon flüssig. |

Zwei Punkte aus den Aufgaben selbst: In schmalen Fenstern mit einfacher Pixeldichte ist das Küchenfoto größer als früher (Handys mit hoher Dichte laden weniger). Die früher angeforderte Schrift ist ein Tausch: Sie ist etwas früher da, das erste Bild dafür etwas später.

## Was welche Aufgabe gebracht hat

Die Tabellen oben zeigen alles zusammen. Die Zuordnung stützt sich auf die Messungen in den einzelnen Pull Requests.

| Aufgabe | Pull Request | Wirkung |
|---|---|---|
| #93 Server | 99 | Seite, Skripte, Stile und große API-Antworten komprimiert, Dateien bleiben im Browser, Verbindungen bleiben offen. Weniger Byte, schnellerer zweiter Besuch. |
| #94 Start | 103 | Anmeldeprüfung, Code, Daten und Foto laden gleichzeitig, Dialoge und Spiele später, andere Bereiche vorab. Schnellerer erster Besuch, Seitenwechsel zurück fast sofort. |
| #95 Bilder | 105 | Spielbilder, Vorschaufotos und das Küchenfoto am Handy als AVIF, Überschlag lädt weniger Bilddateien, kein Sprung mehr auf „Mehr“. Kleinere und schnellere Spielstarts. |
| #98 Spiele flüssig | 100 | Fallobst und Überschlag zeichnen sparsamer. Deutlich weniger ausgelassene Bilder. |

## Durchgang aller Seiten

Am 30.12.2026 auf Stand `b9286ac`, automatisch gesteuert mit Playwright und danach an Bildschirmfotos angesehen: Handy 390 x 844 (dunkel gestartet, gebremstes Netz) und PC 1280 x 800 (hell gestartet).

| Schritt | Handy | PC |
|---|---|---|
| Anmelden | bestanden | bestanden |
| Aufgabe erledigen, rückgängig, erneut erledigen, Neuladen | bestanden | bestanden |
| Aufgabe anlegen | bestanden | bestanden |
| Artikel eintragen und in den Korb | bestanden | bestanden |
| Ausgabe erfassen | bestanden | bestanden |
| Abwesenheit eintragen | bestanden | bestanden |
| Tausch anbieten | bestanden | bestanden |
| Minispiel aus dem Duell-Dialog starten (Fallobst am Handy, Trödelschlacht am PC) | bestanden | bestanden |
| Duell mit Schere, Stein, Papier schicken | bestanden | bestanden |
| Design umstellen | bestanden | bestanden |
| Datenauskunft öffnen | bestanden | bestanden |
| Alle Bereiche über die Navigation | bestanden | bestanden |
| Abmelden, dreimal Zurück | keine Daten sichtbar | keine Daten sichtbar |

Jede Eingabe stand auch nach dem Neuladen da. Kein Bereich ließ sich waagerecht schieben. Beim erneuten Besuch einer Seite ist der alte Stand kurz gesperrt, am Handy 545 bis 575 ms (so lange wie ein Umlauf im Netz), am PC höchstens 15 ms.

Außerdem wurden je 68 Bildschirmfotos aller Seiten und Spielstarts (Handy und PC, hell und dunkel, feste Uhr) vorher und nachher Punkt für Punkt verglichen. Kein sichtbarer Unterschied: Der Anteil abweichender Bildpunkte liegt in jedem Bild unter 0,001 % (Schwelle 24 von 255). Alle automatischen Tests liefen für `b9286ac` auf GitHub grün.

### Warum die 401 beim Anmelden kein Fehler ist

Auf den Seiten Anmelden und Registrieren fragt die App mit `GET /api/auth/me`, ob schon jemand angemeldet ist. Ohne Anmeldung antwortet der Server richtig mit 401, und Chrome schreibt das als Meldung in die Konsole. Das war vorher genauso und ist die einzige Meldung auf diesen Seiten im Bildervergleich.

## Offene Punkte und Mängel

Kein Mangel, der die Nutzung stört. Beobachtet:

- CLS 0,063 auf `/` am Handy (siehe oben). Abhilfe wäre, den Platz der Kopfzeile schon beim Laden so zu behandeln wie später.
- Am PC meldete Chrome im automatischen Durchgang beim Anmelden einmal je Lauf, ein vorab geladenes Foto sei nicht verwendet worden („cross-world“). In einem einfachen Nachstellversuch erschien die Meldung nicht. Ursache offen.
- Wer „Abmelden“ tippt, während „Mehr“ noch nachlädt, kann zwei 401 in der Konsole sehen. Die Anzeige bleibt richtig. In einem von mehreren Versuchen aufgetreten.
- Am langsamen Netz war die Aufgabenauswahl im Dialog „Tausch anbieten“ direkt nach dem Öffnen einmal noch leer und füllte sich danach. Nicht mit dem alten Stand verglichen.
- Eine Anmeldung ohne WG wird anderen offenen Tabs nicht gemeldet (bekannt aus der Prüfung zu #94, wie vorher).
- Lasttest und dauerhafte Prüfung mit Lighthouse bleiben in #32.

## Nicht getestet

Safari, Firefox, echte Handys und die native App. Gemessen und geprüft wurde nur mit Chrome, das Handy war nachgestellt. AVIF braucht Chrome, Firefox oder Safari ab 16.4.
