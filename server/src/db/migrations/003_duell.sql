-- Duelle: Schere-Stein-Papier um Aufgaben (US-F3-1 bis US-F3-3, docs/datenmodell/er-modell.md).
-- Züge: 3 Zeichen, r = Stein, p = Papier, s = Schere. Sie bleiben nur bei offenen und gespielten
-- Duellen gespeichert. Wer abgelehnt, zurückgezogen oder verfallen ist, hat keine Züge mehr.

CREATE TABLE duels (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  wg_id              INTEGER NOT NULL REFERENCES wgs (id) ON DELETE CASCADE,
  challenger_id      INTEGER NOT NULL REFERENCES users (id),
  opponent_id        INTEGER NOT NULL REFERENCES users (id),
  challenger_task_id INTEGER NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
  -- Der Einsatz der herausgeforderten Person steht erst beim Spielen fest.
  opponent_task_id   INTEGER REFERENCES tasks (id) ON DELETE CASCADE,
  challenger_moves   TEXT CHECK (challenger_moves GLOB '[rps][rps][rps]'),
  opponent_moves     TEXT CHECK (opponent_moves GLOB '[rps][rps][rps]'),
  status             TEXT NOT NULL DEFAULT 'open'
                     CHECK (status IN ('open', 'finished', 'declined', 'withdrawn', 'expired')),
  created_at         TEXT NOT NULL,
  resolved_at        TEXT,
  CHECK (challenger_id <> opponent_id),
  CHECK (challenger_task_id <> opponent_task_id),
  CHECK ((status = 'open') = (resolved_at IS NULL)),
  CHECK ((status IN ('open', 'finished')) = (challenger_moves IS NOT NULL)),
  CHECK ((status = 'finished') = (opponent_moves IS NOT NULL)),
  CHECK ((status = 'finished') = (opponent_task_id IS NOT NULL))
);
CREATE INDEX duels_wg_open ON duels (wg_id, status);
CREATE INDEX duels_wg_resolved ON duels (wg_id, resolved_at DESC, id DESC) WHERE status <> 'open';
CREATE INDEX duels_challenger_task ON duels (challenger_task_id);
CREATE INDEX duels_opponent_task ON duels (opponent_task_id);

-- Kein Weg öffnet ein beendetes Duell wieder, auch kein Rückgängig (R5, R10).
CREATE TRIGGER duels_closed_stay_closed
BEFORE UPDATE OF status ON duels
WHEN OLD.status <> 'open'
BEGIN
  SELECT RAISE(ABORT, 'Ein beendetes Duell ändert seinen Status nicht mehr');
END;
