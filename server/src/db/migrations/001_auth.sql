-- Konten, Anmeldeverknüpfungen, Sitzungen und Nonces (docs/sicherheit/login-konzept.md).
-- WG-Zugehörigkeit und Rolle folgen in 002.

CREATE TABLE users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  -- Der Server speichert klein geschrieben; NOCASE sichert die Eindeutigkeit zusätzlich ab.
  email         TEXT UNIQUE COLLATE NOCASE CHECK (length(email) BETWEEN 3 AND 254),
  display_name  TEXT NOT NULL
                CHECK (length(display_name) BETWEEN 1 AND 30 AND display_name = trim(display_name)),
  -- Farbe des Avatars (Anfangsbuchstabe auf Farbkreis), Palette aus dem Prototyp.
  color         TEXT NOT NULL DEFAULT '#2f7d6a'
                CHECK (color IN ('#2f7d6a', '#b35f0e', '#6d50bd', '#2468b3', '#b23a5e', '#4d6b1f')),
  -- NULL bei Konten, die nur Apple oder Google nutzen.
  password_hash TEXT,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at    TEXT,
  -- Lebende Konten haben eine E-Mail, gelöschte weder E-Mail noch Passwort.
  CHECK (deleted_at IS NOT NULL OR email IS NOT NULL),
  CHECK (deleted_at IS NULL OR (email IS NULL AND password_hash IS NULL))
);

CREATE TABLE identities (
  id         INTEGER PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  provider   TEXT NOT NULL CHECK (provider IN ('apple', 'google')),
  subject    TEXT NOT NULL CHECK (length(subject) > 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (provider, subject),
  UNIQUE (user_id, provider)
);

-- Zeiten setzt der Service (injizierbare Uhr), ISO-8601 UTC.
CREATE TABLE sessions (
  id           INTEGER PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  -- SHA-256 (hex) des Tokens. Das Token selbst wird nie gespeichert.
  token_hash   TEXT NOT NULL UNIQUE CHECK (length(token_hash) = 64),
  client       TEXT NOT NULL CHECK (client IN ('web', 'native')),
  created_at   TEXT NOT NULL,
  last_used_at TEXT NOT NULL,
  expires_at   TEXT NOT NULL
);

CREATE INDEX sessions_user_id ON sessions (user_id);
CREATE INDEX sessions_expires_at ON sessions (expires_at);

-- Einmalwerte für die Anmeldung mit Apple und Google.
CREATE TABLE auth_nonces (
  nonce_hash TEXT PRIMARY KEY CHECK (length(nonce_hash) = 64),
  expires_at TEXT NOT NULL
);
