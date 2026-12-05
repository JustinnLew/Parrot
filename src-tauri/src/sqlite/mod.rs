use std::{fs::create_dir_all, sync::Mutex};

use rusqlite::Connection;
use tauri::{AppHandle, Manager};

pub mod cards;
pub mod decks;
pub mod fsrs;
pub mod pairs;
pub struct Db(Mutex<Connection>);

pub fn init(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    let dir = app.path().app_data_dir()?;
    create_dir_all(&dir)?;
    let conn = Connection::open(dir.join("parrot.db"))?;
    conn.execute_batch(
        "
        PRAGMA foreign_keys = ON;
        PRAGMA journal_mode = WAL;
        BEGIN;


        CREATE TABLE IF NOT EXISTS pairs (
            id              INTEGER PRIMARY KEY,
            source_text     TEXT NOT NULL,
            translations    TEXT NOT NULL,
            source_lang     TEXT NOT NULL,
            target_lang     TEXT NOT NULL,
            created_at      INTEGER NOT NULL,
            note            TEXT
        );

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
            scheduled_days  INTEGER NOT NULL,
            reps            INTEGER NOT NULL DEFAULT 0,
            lapses          INTEGER NOT NULL DEFAULT 0,
            last_review     INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS card_states_due ON card_states(due);

        COMMIT;",
    )?;

    app.manage(Db(Mutex::new(conn)));

    Ok(())
}
