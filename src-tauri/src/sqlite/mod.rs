use std::{fs::create_dir_all, sync::Mutex};

use rusqlite::Connection;
use tauri::{AppHandle, Manager};

use crate::sqlite::importer::import_bundled;

pub mod cards;
pub mod decks;
pub mod dictionaries;
pub mod fsrs;
pub mod home;
pub mod importer;
pub mod pairs;

pub struct Db(pub Mutex<Connection>);

pub fn init(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    let dir = app.path().app_data_dir()?;
    create_dir_all(&dir)?;
    let mut conn = Connection::open(dir.join("parrot.db"))?;
    conn.execute_batch(
        "
        PRAGMA foreign_keys = ON;
        PRAGMA journal_mode = WAL;
        BEGIN;

        CREATE TABLE IF NOT EXISTS decks (
            id              INTEGER PRIMARY KEY,
            title           TEXT NOT NULL,
            description     TEXT,
            created_at      INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS cards (
            id              INTEGER PRIMARY KEY,
            data            TEXT NOT NULL
                            CHECK (json_valid(data) AND json_extract(data, '$.kind') IS NOT NULL),
            created_at      INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS card_decks (
            card_id         INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
            deck_id         INTEGER NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
            position        INTEGER NOT NULL,
            PRIMARY KEY(card_id, deck_id)
        );
        CREATE INDEX IF NOT EXISTS card_decks_deck ON card_decks(deck_id, position);

        CREATE TABLE IF NOT EXISTS card_states (
            card_id         INTEGER PRIMARY KEY REFERENCES cards(id) ON DELETE CASCADE,
            stability       REAL NOT NULL,
            stability_fast  REAL NOT NULL,
            difficulty      REAL NOT NULL,
            due             INTEGER NOT NULL,
            scheduled_days  REAL NOT NULL,
            reps            INTEGER NOT NULL DEFAULT 0,
            last_review     INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS card_states_due ON card_states(due);

        CREATE TABLE IF NOT EXISTS dictionaries (
            id              INTEGER PRIMARY KEY,
            code            TEXT NOT NULL UNIQUE,
            title           TEXT NOT NULL,
            source_lang     TEXT NOT NULL,
            target_lang     TEXT NOT NULL,
            version         TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sections (
            id              INTEGER PRIMARY KEY,
            dictionary_id   INTEGER NOT NULL REFERENCES dictionaries(id) ON DELETE CASCADE,
            key             TEXT NOT NULL,
            title           TEXT NOT NULL,
            position        INTEGER NOT NULL,
            UNIQUE (dictionary_id, key)
        );

        CREATE TABLE IF NOT EXISTS entries (
            id              INTEGER PRIMARY KEY,
            section_id      INTEGER NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
            card_id         INTEGER UNIQUE REFERENCES cards(id) ON DELETE SET NULL,
            key             TEXT NOT NULL,
            kind            TEXT NOT NULL,
            label           TEXT NOT NULL,
            data            TEXT NOT NULL CHECK (json_valid(data)),
            UNIQUE (section_id, key)
        );

        CREATE TABLE IF NOT EXISTS skip_entries (
            entry_id INTEGER PRIMARY KEY REFERENCES entries(id) ON DELETE CASCADE
        );

        COMMIT;",
    )?;

    import_bundled(&mut conn)?;
    app.manage(Db(Mutex::new(conn)));

    Ok(())
}
