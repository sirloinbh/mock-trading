-- #10 KakaoTalk "send to me", the chatbot command log and the login state. Final state of money-ledger migrations
-- 029, 039 and 045. Tokens are stored encrypted (AES-256-GCM, backend/src/kakao/crypto.ts), never as plain text.
-- The command log never holds the Kakao user ID or the text the user typed. Safe to re-run.

CREATE TABLE IF NOT EXISTS kakao_connection (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  status text NOT NULL CHECK (status IN ('connected', 'revoked')),
  access_token_enc text NOT NULL,
  access_expires_at timestamptz NOT NULL,
  refresh_token_enc text NOT NULL,
  refresh_expires_at timestamptz NOT NULL,
  connected_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS kakao_login_states (
  state text PRIMARY KEY,
  expires_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS kakao_commands (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  received_at timestamptz NOT NULL DEFAULT now(),
  command text NOT NULL CHECK (
    command IN ('status', 'positions', 'news', 'returns', 'strategy', 'answer', 'unknown')
  ),
  result text NOT NULL CHECK (result IN ('ok', 'unavailable', 'error', 'timeout'))
);

CREATE INDEX IF NOT EXISTS kakao_commands_received_at_idx ON kakao_commands (received_at DESC);
