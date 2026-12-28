-- Ausgaben, Anteile, Ausgleichszahlungen, Einkaufsartikel und Abrechnungen (US-F4-1 bis US-F6-2,
-- docs/datenmodell/er-modell.md). Geld immer in ganzen Cent. Keine Namenskopien: Ehemalige werden
-- beim Lesen zu „Ehemaliges Mitglied“.

CREATE TABLE expenses (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  wg_id        INTEGER NOT NULL REFERENCES wgs (id) ON DELETE CASCADE,
  title        TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 60),
  category     TEXT NOT NULL
               CHECK (category IN ('rent', 'utilities', 'groceries', 'household', 'leisure', 'other')),
  date         TEXT NOT NULL CHECK (date GLOB '????-??-??'),
  amount_cents INTEGER NOT NULL
               CHECK (typeof(amount_cents) = 'integer' AND amount_cents BETWEEN 1 AND 10000000),
  payer_id     INTEGER NOT NULL REFERENCES users (id),
  -- Zählt jede Änderung. „Abrechnen rückgängig“ gilt nur, solange die Ausgabe unverändert ist.
  revision     INTEGER NOT NULL DEFAULT 1,
  created_at   TEXT NOT NULL,
  deleted_at   TEXT
);
CREATE INDEX expenses_wg_date ON expenses (wg_id, date DESC, id DESC) WHERE deleted_at IS NULL;

-- Beteiligte mit ihrem Anteil nach R7. Die Summe je Ausgabe ist genau amount_cents.
CREATE TABLE expense_shares (
  expense_id   INTEGER NOT NULL REFERENCES expenses (id) ON DELETE CASCADE,
  user_id      INTEGER NOT NULL REFERENCES users (id),
  amount_cents INTEGER NOT NULL CHECK (typeof(amount_cents) = 'integer' AND amount_cents >= 0),
  PRIMARY KEY (expense_id, user_id)
);

CREATE TABLE payments (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  wg_id        INTEGER NOT NULL REFERENCES wgs (id) ON DELETE CASCADE,
  from_user_id INTEGER NOT NULL REFERENCES users (id),
  to_user_id   INTEGER NOT NULL REFERENCES users (id),
  amount_cents INTEGER NOT NULL CHECK (typeof(amount_cents) = 'integer' AND amount_cents >= 1),
  date         TEXT NOT NULL CHECK (date GLOB '????-??-??'),
  created_by   INTEGER NOT NULL REFERENCES users (id),
  created_at   TEXT NOT NULL,
  undone_at    TEXT,
  CHECK (from_user_id <> to_user_id)
);
CREATE INDEX payments_wg_recent ON payments (wg_id, date DESC, id DESC) WHERE undone_at IS NULL;

CREATE TABLE shopping_checkouts (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  wg_id      INTEGER NOT NULL REFERENCES wgs (id) ON DELETE CASCADE,
  expense_id INTEGER NOT NULL REFERENCES expenses (id) ON DELETE CASCADE,
  actor_id   INTEGER NOT NULL REFERENCES users (id),
  created_at TEXT NOT NULL,
  undone_at  TEXT
);

-- deleted_at: entfernt oder abgerechnet (dann zeigt checkout_id auf die Abrechnung).
CREATE TABLE shopping_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  wg_id       INTEGER NOT NULL REFERENCES wgs (id) ON DELETE CASCADE,
  name        TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 40),
  quantity    TEXT NOT NULL DEFAULT '' CHECK (length(quantity) <= 12),
  in_cart     INTEGER NOT NULL DEFAULT 0 CHECK (in_cart IN (0, 1)),
  added_by    INTEGER NOT NULL REFERENCES users (id),
  created_at  TEXT NOT NULL,
  deleted_at  TEXT,
  checkout_id INTEGER REFERENCES shopping_checkouts (id) ON DELETE SET NULL
);
CREATE INDEX shopping_items_wg ON shopping_items (wg_id, created_at DESC, id DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX shopping_items_checkout ON shopping_items (checkout_id);
