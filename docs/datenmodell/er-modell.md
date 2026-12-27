# ER-Modell

Stand: 27.12.2026 · Migrationen `001_auth.sql` (SEC), `002_wg_plan_tausch.sql` und `003_duell.sql` (BE).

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
  wgs ||--o{ absences : "kennt"
  users ||--o{ absences : "ist weg"
  wgs ||--o{ undo_operations : "merkt sich"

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
    text challenger_moves "3 Züge, verdeckt; weg ohne Spiel"
    text opponent_moves "3 Züge"
    text status "open, finished, declined, withdrawn, expired"
    text resolved_at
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
    text kind "task_delete, task_complete, member_remove"
    int target_id
    int actor_id FK
    text snapshot "JSON mit IDs und alten Werten"
    text undone_at
  }
```

## Was man wissen muss

- **Ehemalige:** Austritt und Entfernen löschen keine Mitgliedschaft, sie setzen `left_at`. Je Person gibt es höchstens eine aktive Mitgliedschaft. Die Mitgliederreihenfolge (Rotation, Zuteilung, Restcents) ist `joined_at`, dann `id`.
- **Keine Namenskopien:** Verläufe speichern nur die Nutzer-ID. Wer nicht mehr zur WG gehört, erscheint beim Lesen als „Ehemaliges Mitglied“.
- **Offene Aufgabe:** nicht gelöscht und nicht pausiert.
- **Rückgängig (R10):** `undo_operations` hält 10 Minuten lang fest, was wiederhergestellt werden muss. `tasks.revision` zeigt, ob sich die Aufgabe seitdem geändert hat.
- **Verfall (R5):** offene Angebote und Duelle bekommen `status = 'expired'`. Nur das Rückgängig eines Abhakens holt Angebote zurück; Duelle bleiben verfallen, ihre verdeckten Züge sind gelöscht.
- **WG löschen:** Geht die letzte Person, verschwinden alle Daten der WG über `ON DELETE CASCADE`. Konten bleiben.
- **Zeit:** Zeitpunkte als ISO 8601 in UTC, Kalendertage als `JJJJ-MM-TT` in Europe/Berlin.

## Noch offen

Gelöschte Aufgaben, als gelöscht markierte Abwesenheiten (auch die von Entfernten) und abgelaufene `undo_operations` werden noch nicht endgültig entfernt (Datenschutzkonzept: tägliches Aufräumen).

## Geplante Tabellen späterer Meilensteine

Ausgaben mit Beteiligten, Ausgleichszahlungen und Einkaufsartikel samt Abrechnungen. Sie kommen mit eigenen Migrationen. Die Tabelle `absences` gibt es schon, weil Tausch und Zuteilung sie brauchen; ihre Funktionen folgen.
