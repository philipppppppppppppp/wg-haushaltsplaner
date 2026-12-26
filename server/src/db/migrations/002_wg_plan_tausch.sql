-- WG, Mitgliedschaften, Haushaltsplan, Tausch, Rückgängig und Abwesenheiten (docs/datenmodell/er-modell.md).
-- Zeitpunkte setzt der Service (injizierbare Uhr): ISO-8601 UTC. Kalendertage: JJJJ-MM-TT in Europe/Berlin.
-- Keine Tabelle kopiert Namen: Ehemalige werden beim Lesen zu „Ehemaliges Mitglied“.

CREATE TABLE wgs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 40),
  invite_code TEXT NOT NULL UNIQUE,
  created_at  TEXT NOT NULL
);

-- Austritt und Entfernen löschen nichts: left_at markiert „ehemalig“, joined_at bleibt für immer
-- (Mitgliederreihenfolge: joined_at, dann id).
CREATE TABLE memberships (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  wg_id     INTEGER NOT NULL REFERENCES wgs (id) ON DELETE CASCADE,
  user_id   INTEGER NOT NULL REFERENCES users (id),
  role      TEXT NOT NULL CHECK (role IN ('admin', 'member')),
  joined_at TEXT NOT NULL,
  left_at   TEXT,
  UNIQUE (wg_id, user_id)
);
-- Höchstens eine aktive WG je Person.
CREATE UNIQUE INDEX memberships_active_user ON memberships (user_id) WHERE left_at IS NULL;

CREATE TABLE tasks (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  wg_id         INTEGER NOT NULL REFERENCES wgs (id) ON DELETE CASCADE,
  title         TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 60),
  interval_days INTEGER NOT NULL CHECK (interval_days IN (1, 2, 3, 7, 14, 30)),
  due_date      TEXT NOT NULL CHECK (due_date GLOB '????-??-??'),
  assignee_id   INTEGER NOT NULL REFERENCES users (id),
  paused        INTEGER NOT NULL DEFAULT 0 CHECK (paused IN (0, 1)),
  -- Zählt jede Änderung. Rückgängig gilt nur, solange die Zahl gleich geblieben ist.
  revision      INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL,
  deleted_at    TEXT
);
CREATE INDEX tasks_wg_open ON tasks (wg_id, paused, due_date, id) WHERE deleted_at IS NULL;
CREATE INDEX tasks_wg_assignee ON tasks (wg_id, assignee_id) WHERE deleted_at IS NULL;

-- Verlauf „erledigt“. Der Titel wird mitgespeichert, damit er das Löschen der Aufgabe übersteht.
CREATE TABLE completions (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  wg_id     INTEGER NOT NULL REFERENCES wgs (id) ON DELETE CASCADE,
  task_id   INTEGER REFERENCES tasks (id) ON DELETE SET NULL,
  title     TEXT NOT NULL,
  user_id   INTEGER NOT NULL REFERENCES users (id),
  done_on   TEXT NOT NULL CHECK (done_on GLOB '????-??-??'),
  created_at TEXT NOT NULL,
  undone_at TEXT
);
CREATE INDEX completions_wg_recent ON completions (wg_id, done_on DESC, id DESC) WHERE undone_at IS NULL;
CREATE INDEX completions_wg_person ON completions (wg_id, user_id, done_on) WHERE undone_at IS NULL;
CREATE INDEX completions_task ON completions (task_id, done_on);

CREATE TABLE swaps (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  wg_id           INTEGER NOT NULL REFERENCES wgs (id) ON DELETE CASCADE,
  from_user_id    INTEGER NOT NULL REFERENCES users (id),
  to_user_id      INTEGER NOT NULL REFERENCES users (id),
  task_id         INTEGER NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
  counter_task_id INTEGER REFERENCES tasks (id) ON DELETE CASCADE,
  status          TEXT NOT NULL DEFAULT 'open'
                  CHECK (status IN ('open', 'accepted', 'declined', 'withdrawn', 'expired')),
  created_at      TEXT NOT NULL,
  resolved_at     TEXT,
  -- Eine beteiligte Person ist ausgetreten: kein Rückgängig holt das Angebot zurück (R5).
  party_left      INTEGER NOT NULL DEFAULT 0 CHECK (party_left IN (0, 1)),
  CHECK (from_user_id <> to_user_id),
  CHECK ((status = 'open') = (resolved_at IS NULL))
);
CREATE INDEX swaps_wg_open ON swaps (wg_id, status);
CREATE INDEX swaps_wg_resolved ON swaps (wg_id, resolved_at DESC, id DESC) WHERE status <> 'open';
CREATE INDEX swaps_task ON swaps (task_id);
CREATE INDEX swaps_counter_task ON swaps (counter_task_id);

CREATE TABLE absences (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  wg_id      INTEGER NOT NULL REFERENCES wgs (id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  from_date  TEXT NOT NULL CHECK (from_date GLOB '????-??-??'),
  to_date    TEXT NOT NULL CHECK (to_date GLOB '????-??-??'),
  reason     TEXT NOT NULL DEFAULT 'Abwesend' CHECK (length(reason) BETWEEN 1 AND 40),
  created_at TEXT NOT NULL,
  deleted_at TEXT,
  CHECK (to_date >= from_date)
);
CREATE INDEX absences_wg_range ON absences (wg_id, to_date, from_date) WHERE deleted_at IS NULL;
CREATE INDEX absences_user ON absences (user_id);

-- Rückgängig-Vorgänge (R10). kind ist bewusst ohne CHECK: spätere Meilensteine ergänzen Arten.
-- snapshot enthält als JSON nur IDs und Werte zum Zurücksetzen, keine Namen.
CREATE TABLE undo_operations (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  wg_id      INTEGER NOT NULL REFERENCES wgs (id) ON DELETE CASCADE,
  kind       TEXT NOT NULL,
  target_id  INTEGER NOT NULL,
  actor_id   INTEGER NOT NULL REFERENCES users (id),
  snapshot   TEXT NOT NULL,
  created_at TEXT NOT NULL,
  undone_at  TEXT
);
CREATE INDEX undo_operations_target ON undo_operations (wg_id, kind, target_id, id DESC);
