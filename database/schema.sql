-- Aman dijalankan ulang pada database PT14. Pertahankan data dan key lama.
BEGIN;
CREATE TABLE IF NOT EXISTS mahasiswa (
    nim VARCHAR(20) PRIMARY KEY,
    nama VARCHAR(100) NOT NULL,
    no_hp VARCHAR(20) NOT NULL
);

CREATE TABLE IF NOT EXISTS akun (
    id SERIAL PRIMARY KEY,
    username VARCHAR(32) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS api_key (
    no SERIAL PRIMARY KEY,
    api_key VARCHAR(255) NOT NULL UNIQUE
);

ALTER TABLE api_key ADD COLUMN IF NOT EXISTS akun_id INTEGER REFERENCES akun(id) ON DELETE CASCADE;
CREATE UNIQUE INDEX IF NOT EXISTS api_key_per_akun ON api_key (akun_id);
COMMIT;
