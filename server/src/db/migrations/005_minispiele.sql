-- Minispiele im Duell (US-F3-4, US-F3-5, docs/entscheidungen/0004-minispiele-im-duell.md).
-- duels wird neu aufgebaut, weil SQLite die CHECKs aus 003 nicht ändern kann. Alle Zeilen, die
-- Zählung der IDs, die Indizes und der Trigger bleiben. Keine andere Tabelle verweist auf duels.
-- game ist 'ssp' oder eine Kennung aus dem Paket spiele/. Die Liste steht absichtlich nicht im
-- CHECK: Ein neues Spiel braucht keine Migration.

CREATE TABLE duels_new (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  wg_id              INTEGER NOT NULL REFERENCES wgs (id) ON DELETE CASCADE,
  challenger_id      INTEGER NOT NULL REFERENCES users (id),
  opponent_id        INTEGER NOT NULL REFERENCES users (id),
  challenger_task_id INTEGER NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
  -- Der Einsatz der herausgeforderten Person steht erst beim Spielen fest.
  opponent_task_id   INTEGER REFERENCES tasks (id) ON DELETE CASCADE,
  game               TEXT NOT NULL DEFAULT 'ssp' CHECK (length(game) BETWEEN 1 AND 32),
  -- Startlage eines Minispiels, für beide Seiten dieselbe.
  seed               INTEGER CHECK (seed BETWEEN 0 AND 4294967295),
  challenger_moves   TEXT CHECK (challenger_moves GLOB '[rps][rps][rps]'),
  opponent_moves     TEXT CHECK (opponent_moves GLOB '[rps][rps][rps]'),
  challenger_log     TEXT CHECK (length(challenger_log) <= 20000),
  opponent_log       TEXT CHECK (length(opponent_log) <= 20000),
  -- Vom Server aus dem Protokoll gerechnet, immer ganze Zahlen.
  challenger_score   INTEGER CHECK (challenger_score IS NULL OR
                     (typeof(challenger_score) = 'integer' AND challenger_score BETWEEN 0 AND 99999)),
  opponent_score     INTEGER CHECK (opponent_score IS NULL OR
                     (typeof(opponent_score) = 'integer' AND opponent_score BETWEEN 0 AND 99999)),
  status             TEXT NOT NULL DEFAULT 'open'
                     CHECK (status IN ('open', 'finished', 'declined', 'withdrawn', 'expired')),
  created_at         TEXT NOT NULL,
  resolved_at        TEXT,
  CHECK (challenger_id <> opponent_id),
  CHECK (challenger_task_id <> opponent_task_id),
  CHECK ((status = 'open') = (resolved_at IS NULL)),
  CHECK ((game = 'ssp') = (seed IS NULL)),
  -- Verdecktes gibt es nur bei offenen und gespielten Duellen, je nach Spiel Züge oder Protokoll.
  CHECK ((game = 'ssp' AND status IN ('open', 'finished')) = (challenger_moves IS NOT NULL)),
  CHECK ((game = 'ssp' AND status = 'finished') = (opponent_moves IS NOT NULL)),
  CHECK ((game <> 'ssp' AND status IN ('open', 'finished')) = (challenger_log IS NOT NULL)),
  CHECK ((game <> 'ssp' AND status = 'finished') = (opponent_log IS NOT NULL)),
  CHECK ((challenger_log IS NULL) = (challenger_score IS NULL)),
  CHECK ((opponent_log IS NULL) = (opponent_score IS NULL)),
  CHECK ((status = 'finished') = (opponent_task_id IS NOT NULL))
);

INSERT INTO duels_new (id, wg_id, challenger_id, opponent_id, challenger_task_id, opponent_task_id,
                       challenger_moves, opponent_moves, status, created_at, resolved_at)
SELECT id, wg_id, challenger_id, opponent_id, challenger_task_id, opponent_task_id,
       challenger_moves, opponent_moves, status, created_at, resolved_at
FROM duels;

-- Schon gelöschte IDs werden auch nach dem Umbau nicht neu vergeben.
DELETE FROM sqlite_sequence WHERE name = 'duels_new';
INSERT INTO sqlite_sequence (name, seq) SELECT 'duels_new', seq FROM sqlite_sequence
WHERE name = 'duels';

DROP TABLE duels;
ALTER TABLE duels_new RENAME TO duels;

CREATE INDEX duels_wg_open ON duels (wg_id, status);
CREATE INDEX duels_wg_resolved ON duels (wg_id, resolved_at DESC, id DESC) WHERE status <> 'open';
CREATE INDEX duels_challenger_task ON duels (challenger_task_id);
CREATE INDEX duels_opponent_task ON duels (opponent_task_id);
-- Je Person und Spiel höchstens ein offenes Minispiel-Duell.
CREATE UNIQUE INDEX duels_open_game ON duels (wg_id, challenger_id, game)
  WHERE status = 'open' AND game <> 'ssp';

-- Kein Weg öffnet ein beendetes Duell wieder, auch kein Rückgängig (R5, R10).
CREATE TRIGGER duels_closed_stay_closed
BEFORE UPDATE OF status ON duels
WHEN OLD.status <> 'open'
BEGIN
  SELECT RAISE(ABORT, 'Ein beendetes Duell ändert seinen Status nicht mehr');
END;

-- Startlagen: höchstens eine je Person, WG und Spiel. Mit dem Abschicken kommen Protokoll und
-- Punkte dazu und gelten endgültig. Die Zeile verschwindet erst, wenn jemand dagegen gespielt oder
-- abgelehnt hat; Zurückziehen und Verfall lassen sie stehen.
CREATE TABLE duel_runs (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  wg_id      INTEGER NOT NULL REFERENCES wgs (id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  game       TEXT NOT NULL CHECK (length(game) BETWEEN 1 AND 32),
  seed       INTEGER NOT NULL CHECK (seed BETWEEN 0 AND 4294967295),
  log        TEXT CHECK (length(log) <= 20000),
  score      INTEGER CHECK (score IS NULL OR
             (typeof(score) = 'integer' AND score BETWEEN 0 AND 99999)),
  created_at TEXT NOT NULL,
  UNIQUE (wg_id, user_id, game),
  CHECK ((log IS NULL) = (score IS NULL))
);
