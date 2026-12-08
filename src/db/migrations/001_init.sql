CREATE TABLE cases (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL,
  species TEXT NOT NULL,
  patient_name TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  owner_phone TEXT NOT NULL,
  findings TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft','final')),
  created_at TEXT NOT NULL
);
CREATE INDEX idx_cases_clinic ON cases (clinic_id, status, created_at DESC);

CREATE TABLE summaries (
  case_id TEXT PRIMARY KEY REFERENCES cases(id),
  clinic_id TEXT NOT NULL,
  summary TEXT NOT NULL,
  follow_up_recommended INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE model_calls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  case_id TEXT NOT NULL,
  clinic_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  latency_ms INTEGER NOT NULL,
  input_tokens INTEGER NOT NULL,
  output_tokens INTEGER NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('ok','invalid_reply','error')),
  created_at TEXT NOT NULL
);
