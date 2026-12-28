# ER-Modell

Stand: 28.12.2026 · Migrationen `001_auth.sql` (SEC), `002_wg_plan_tausch.sql`, `003_duell.sql`, `004_kosten_einkauf.sql` und `005_minispiele.sql` (BE).

```mermaid
erDiagram
  users ||--o{ identities : "meldet sich an mit"
  users ||--o{ sessions : "hat"
  users ||--o{ memberships : "war oder ist in"
  wgs ||--o{ memberships : "hat"
  wgs ||--o{ tasks : "plant"
  users ||--o{ tasks : "ist zuständig"
  tasks |o--o{ completions : "wurde erledigt"
  users ||--o{ completions : "hat erledigt"
  wgs ||--o{ swaps : "hat"
  tasks ||--o{ swaps : "wird angeboten"
  tasks |o--o{ swaps : "ist Gegenaufgabe"
  users ||--o{ swaps : "bietet an / wird gefragt"
  wgs ||--o{ duels : "hat"
  tasks ||--o{ duels : "ist Einsatz"
  tasks |o--o{ duels : "ist Gegeneinsatz"
  users ||--o{ duels : "fordert heraus / wird gefordert"
  wgs ||--o{ duel_runs : "hat"
  users ||--o{ duel_runs : "hat Startlage"
  wgs ||--o{ absences : "kennt"
  users ||--o{ absences : "ist weg"
  wgs ||--o{ undo_operations : "merkt sich"
  wgs ||--o{ expenses : "rechnet ab"
  users ||--o{ expenses : "hat bezahlt"
  expenses ||--|{ expense_shares : "wird geteilt in"
  users ||--o{ expense_shares : "schuldet Anteil"
  wgs ||--o{ payments : "gleicht aus"
  users ||--o{ payments : "zahlt / erhält"
  wgs ||--o{ shopping_items : "will kaufen"
  users ||--o{ shopping_items : "hat eingetragen"
  wgs ||--o{ shopping_checkouts : "hat abgerechnet"
  users ||--o{ shopping_checkouts : "rechnet ab"
  expenses ||--o| shopping_checkouts : "entstand aus"
  shopping_checkouts |o--o{ shopping_items : "enthält"

  users {
    int id PK
    text email
    text display_name
    text color
    text deleted_at
  }
  identities {
    int user_id FK
    text provider
    text subject
  }
  sessions {
    int user_id FK
    text token_hash
    text expires_at
  }
  wgs {
    int id PK
    text name
    text invite_code UK
  }
  memberships {
    int wg_id FK
    int user_id FK
    text role "admin oder member"
    text joined_at "bleibt beim Wiederbeitritt"
    text left_at "gesetzt heißt ehemalig"
  }
  tasks {
    int id PK
    int wg_id FK
    text title
    int interval_days "1, 2, 3, 7, 14, 30"
    text due_date
    int assignee_id FK
    int paused
    int revision "zählt Änderungen"
    text deleted_at "Soft-Delete"
  }
  completions {
    int id PK
    int task_id FK
    text title "Kopie, übersteht das Löschen"
    int user_id FK
    text done_on
    text undone_at
  }
  swaps {
    int id PK
    int from_user_id FK
    int to_user_id FK
    int task_id FK
    int counter_task_id FK "optional"
    text status "open, accepted, declined, withdrawn, expired"
    text resolved_at
    int party_left "1 heißt: lebt nie wieder auf"
  }
  duels {
    int id PK
    int challenger_id FK
    int opponent_id FK
    int challenger_task_id FK "Einsatz"
    int opponent_task_id FK "erst beim Spielen"
    text game "ssp oder Kennung aus spiele/"
    int seed "Startlage; leer bei ssp"
    text challenger_log "Protokoll, verdeckt; weg ohne Spiel"
    text opponent_log "Protokoll"
    int challenger_score "vom Server gerechnet, verdeckt"
    int opponent_score
    text challenger_moves "3 Züge, verdeckt; weg ohne Spiel"
    text opponent_moves "3 Züge"
    text status "open, finished, declined, withdrawn, expired"
    text resolved_at
  }
  duel_runs {
    int id PK
    int wg_id FK
    int user_id FK
    text game "je Person, WG und Spiel höchstens eine"
    int seed
    text log "nach dem Abschicken, verdeckt"
    int score "ganze Zahl, nur für die eigene Person"
  }
  absences {
    int id PK
    int user_id FK
    text from_date
    text to_date
    text reason
    text deleted_at
  }
  undo_operations {
    int id PK
    text kind "task_delete, task_complete, member_remove, expense_delete, item_remove, absence_delete"
    int target_id
    int actor_id FK
    text snapshot "JSON mit IDs und alten Werten"
    text undone_at
  }
  expenses {
    int id PK
    int wg_id FK
    text title "Zweck, ohne Eingabe der Kategoriename"
    text category "rent, utilities, groceries, household, leisure, other"
    text date
    int amount_cents "1 bis 10.000.000"
    int payer_id FK
    int revision "zählt Änderungen"
    text deleted_at "Soft-Delete"
  }
  expense_shares {
    int expense_id PK
    int user_id PK
    int amount_cents "Anteil nach R7"
  }
  payments {
    int id PK
    int from_user_id FK
    int to_user_id FK
    int amount_cents
    text date
    int created_by FK
    text undone_at
  }
  shopping_items {
    int id PK
    text name
    text quantity
    int in_cart
    int added_by FK
    text deleted_at "entfernt oder abgerechnet"
    int checkout_id FK "gesetzt heißt abgerechnet"
  }
  shopping_checkouts {
    int id PK
    int expense_id FK
    int actor_id FK
    text undone_at
  }
```

## Was man wissen muss

- **Ehemalige:** Austritt und Entfernen löschen keine Mitgliedschaft, sie setzen `left_at`. Je Person gibt es höchstens eine aktive Mitgliedschaft. Die Mitgliederreihenfolge (Rotation, Zuteilung, Restcents) ist `joined_at`, dann `id`.
- **Keine Namenskopien:** Verläufe speichern nur die Nutzer-ID. Wer nicht mehr zur WG gehört, erscheint beim Lesen als „Ehemaliges Mitglied“.
- **Offene Aufgabe:** nicht gelöscht und nicht pausiert.
- **Rückgängig (R10):** `undo_operations` hält 10 Minuten lang fest, was wiederhergestellt werden muss. `tasks.revision` zeigt, ob sich die Aufgabe seitdem geändert hat. „Bezahlt“ und „Einkauf abrechnen“ merken sich Urheber und Zeitpunkt in `payments` und `shopping_checkouts`; das Abrechnen lässt sich nur zurücknehmen, solange die Ausgabe unverändert ist (`expenses.revision = 1`).
- **Geld:** immer ganze Cent. Die Anteile stehen in `expense_shares`, ihre Summe ist der Betrag (R7). Salden werden nicht gespeichert, sondern aus Ausgaben, Anteilen und Zahlungen berechnet (R8), Vorschläge daraus (R9).
- **Verfall (R5):** offene Angebote und Duelle bekommen `status = 'expired'`. Nur das Rückgängig eines Abhakens holt Angebote zurück; Duelle bleiben verfallen, ihre verdeckten Züge bzw. Protokolle und Punkte sind im Duell gelöscht. Bei Minispielen bleibt das Ergebnis in `duel_runs`.
- **Startlagen:** `duel_runs` hält die Zahl und nach dem Abschicken auch Protokoll und Punkte fest. Die Zeile verschwindet erst, wenn gegen sie gespielt oder das Duell abgelehnt wurde (in derselben Transaktion). Zurückziehen und Verfall lassen sie stehen. Der eindeutige Index `duels_open_game` erlaubt je Person und Spiel nur ein offenes Minispiel-Duell. Punkte sind ganze Zahlen (`typeof = 'integer'`).
- **WG löschen:** Geht die letzte Person, verschwinden alle Daten der WG über `ON DELETE CASCADE`. Konten bleiben.
- **Zeit:** Zeitpunkte als ISO 8601 in UTC, Kalendertage als `JJJJ-MM-TT` in Europe/Berlin.
- **Konto löschen:** Die Zeile in `users` bleibt anonymisiert (ohne E-Mail und Passwort, Name „Ehemaliges Mitglied“, `deleted_at`), weil Verläufe auf sie verweisen. Sitzungen, Identitäten, Abwesenheiten (auch aus früheren WGs) und Startlagen (`duel_runs`) der Person werden gelöscht.
- **Tägliches Aufräumen:** `server/src/domain/cleanup.ts` läuft beim Serverstart und alle 24 Stunden. Es entfernt weich gelöschte Aufgaben, Ausgaben, Artikel und Abwesenheiten sowie `undo_operations`, die älter als 10 Minuten sind, und abgelaufene Sitzungen und Nonces. Mit Ausgaben gehen ihre Anteile und Abrechnungen (`ON DELETE CASCADE`), in Salden zählten sie nicht mehr. Erledigtes behält den Titel einer entfernten Aufgabe (`task_id` wird leer).

## Noch offen

- Gelöschte Aufgaben, auf die ein Tausch oder Duell verweist, bleiben als Teil des Verlaufs in der Datenbank (sonst löschte `ON DELETE CASCADE` den Verlauf mit).
- Zurückgenommene Zahlungen, Erledigt-Einträge und Abrechnungen bleiben mit Zeitpunkt der Rücknahme gespeichert.
