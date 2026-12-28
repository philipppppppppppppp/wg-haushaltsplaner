# Migrationen

| Datei | Wer | Inhalt |
|---|---|---|
| `001_auth.sql` | SEC | Konten, Anmeldeverknüpfungen, Sitzungen, Nonces |
| `002_wg_plan_tausch.sql` | BE | WG, Mitgliedschaften, Aufgaben, Erledigtes, Tausch, Abwesenheiten, Rückgängig-Vorgänge |
| `003_duell.sql` | BE | Duelle mit verdeckten Zügen; ein beendetes Duell ändert seinen Status nicht mehr |
| `004_kosten_einkauf.sql` | BE | Ausgaben mit Anteilen, Ausgleichszahlungen, Einkaufsartikel und Abrechnungen |
| `005_minispiele.sql` | BE | Baut `duels` neu auf (Spiel, Startlage, Protokolle, Punkte; alte Duelle bleiben als `ssp`) und legt `duel_runs` für Startlagen und ihr festes Ergebnis an |
