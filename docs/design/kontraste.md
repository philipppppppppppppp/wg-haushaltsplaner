# Kontraste (WCAG 2.2 AA)

Erzeugt von `node docs/design/kontrast.mjs` aus `client/src/styles/tokens.css`. Nicht von Hand ändern.

Mindestwerte: Text 4,5:1; große Schrift, Ränder von Bedienelementen und grafische Zeichen 3:1.

**Ergebnis: 52 Paare je Modus, 0 unter dem Mindestwert.**

| Paar | Hell | Dunkel | Mindestens | Erfüllt |
|---|---|---|---|---|
| Text ink auf bg | 17,80 | 16,00 | 4,50 | ja |
| Text ink auf surface | 17,80 | 14,35 | 4,50 | ja |
| Text ink auf surface-2 | 16,02 | 12,80 | 4,50 | ja |
| Text ink auf primary-soft | 15,05 | 11,24 | 4,50 | ja |
| Nebentext muted auf bg | 5,99 | 8,12 | 4,50 | ja |
| Nebentext muted auf surface | 5,99 | 7,29 | 4,50 | ja |
| Nebentext muted auf surface-2 | 5,39 | 6,50 | 4,50 | ja |
| Primärknopf | 17,80 | 16,00 | 4,50 | ja |
| Primärknopf (Hover) | 12,01 | 12,68 | 4,50 | ja |
| Heller Knopf | 15,05 | 11,24 | 4,50 | ja |
| Filter aktiv, Toast, Apple-Knopf | 17,80 | 16,00 | 4,50 | ja |
| Rückgängig im Toast | 17,80 | 16,00 | 4,50 | ja |
| Signal: überfällig, Duell-Etikett auf bg | 5,10 | 6,25 | 4,50 | ja |
| Signal: überfällig, Duell-Etikett auf surface | 5,10 | 5,60 | 4,50 | ja |
| Signal: überfällig, Duell-Etikett auf surface-2 | 4,59 | 5,00 | 4,50 | ja |
| Zähler | 5,10 | 6,30 | 4,50 | ja |
| Duell: gewählter Zug | 4,45 | 4,99 | 3,00 | ja |
| Positiv auf bg | 6,49 | 9,95 | 4,50 | ja |
| Positiv auf surface | 6,49 | 8,92 | 4,50 | ja |
| Positiv auf surface-2 | 5,85 | 7,96 | 4,50 | ja |
| Positiv auf ok-soft | 5,62 | 7,29 | 4,50 | ja |
| Negativ / Fehler auf bg | 5,77 | 7,74 | 4,50 | ja |
| Negativ / Fehler auf surface | 5,77 | 6,94 | 4,50 | ja |
| Negativ / Fehler auf surface-2 | 5,20 | 6,19 | 4,50 | ja |
| Negativ / Fehler auf bad-soft | 5,04 | 6,19 | 4,50 | ja |
| Warnung auf bg | 7,27 | 10,44 | 4,50 | ja |
| Warnung auf surface | 7,27 | 9,37 | 4,50 | ja |
| Warnung auf surface-2 | 6,54 | 8,35 | 4,50 | ja |
| Haken im erledigten Kreis | 6,49 | 9,95 | 3,00 | ja |
| Rand von Feld, Umrissknopf und Kreis zum Abhaken auf bg | 3,53 | 5,10 | 3,00 | ja |
| Rand von Feld, Umrissknopf und Kreis zum Abhaken auf surface | 3,53 | 4,58 | 3,00 | ja |
| Rand von Feld, Umrissknopf und Kreis zum Abhaken auf surface-2 | 3,18 | 4,08 | 3,00 | ja |
| Fokusrahmen auf bg | 5,82 | 9,08 | 3,00 | ja |
| Fokusrahmen auf surface | 5,82 | 8,14 | 3,00 | ja |
| Fokusrahmen auf surface-2 | 5,24 | 7,26 | 3,00 | ja |
| Gewählte Säule auf der Fläche | 16,02 | 12,80 | 3,00 | ja |
| Balken auf der Spur | 14,23 | 10,61 | 3,00 | ja |
| Saldo-Balken plus auf der Spur | 5,19 | 6,60 | 3,00 | ja |
| Saldo-Balken minus auf der Spur | 4,62 | 5,14 | 3,00 | ja |
| Abwesend-Streifen | 3,18 | 4,08 | 3,00 | ja |
| Initiale auf Personenfarbe 1 | 7,84 | 7,84 | 4,50 | ja |
| Initiale auf Personenfarbe 2 | 7,63 | 7,63 | 4,50 | ja |
| Initiale auf Personenfarbe 3 | 7,85 | 7,85 | 4,50 | ja |
| Initiale auf Personenfarbe 4 | 7,98 | 7,98 | 4,50 | ja |
| Initiale auf Personenfarbe 5 | 7,49 | 7,49 | 4,50 | ja |
| Initiale auf Personenfarbe 6 | 9,97 | 9,97 | 4,50 | ja |
| Initiale auf Personenfarbe former | 9,30 | 9,30 | 4,50 | ja |
| Foto: WG-Name und Knopf oben | 5,08 | 5,08 | 4,50 | ja |
| Foto: Gruß, Zahlen, Satz zur App | 4,74 | 4,74 | 4,50 | ja |
| Foto: Überschrift (große Schrift) | 3,10 | 3,10 | 3,00 | ja |
| Foto: Fokusrahmen | 3,10 | 3,10 | 3,00 | ja |
| Fläche unter dem Foto, solange es lädt | 17,80 | 17,80 | 4,50 | ja |

## Schrift über dem Foto

Die Zeilen „Foto: …“ rechnen die Abdunklung über einem rein weißen Bildpunkt. Sie gelten damit für jedes Foto. Im Dunkeln liegt zusätzlich eine zweite Abdunklung über dem ganzen Bild, dort sind die Werte höher.

Nachgemessen am 28.12.2026 an Bildschirmfotos mit unsichtbarem Text (hellster Bildpunkt hinter jedem Textblock gegen Weiß), Breiten 320, 390, 820 und 1440 px, hell und dunkel:

| Stelle | Kleinster Messwert | Mindestens |
|---|---|---|
| Überschrift auf „Mein Plan“ und „Anmelden“ | 3,60 | 3,00 |
| Gruß, Satz und Zahlen | 5,35 | 4,50 |
| WG-Name oben (Handy) | 5,27 | 4,50 |

Nicht bewertet (von WCAG ausgenommen): deaktivierte Knöpfe (45 % Deckkraft), Trennlinien (`line`), die nicht gewählten Säulen und die Spuren der Balken (der Wert steht als Text daneben) sowie reine Zierde (Initialen auf dem Foto, Personenfarben neben ausgeschriebenen Namen, Schatten).
