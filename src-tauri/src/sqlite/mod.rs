use std::{fs::create_dir_all, sync::Mutex};

use rusqlite::Connection;
use tauri::{AppHandle, Manager};

pub mod pairs;
pub mod decks;
pub mod cards;
pub struct Db(Mutex<Connection>);

pub fn init(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    let dir = app.path().app_data_dir()?;
    create_dir_all(&dir)?;
    let conn = Connection::open(dir.join("parrot.db"))?;
    conn.execute_batch(
        "
        BEGIN;

        PRAGMA foreign_keys = ON;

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
            id         INTEGER PRIMARY KEY,
            deck_id    INTEGER NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
            data       TEXT NOT NULL
                        CHECK (json_valid(data) AND json_extract(data, '$.kind') IS NOT NULL),
            position   INTEGER NOT NULL,
            created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS cards_deck ON cards(deck_id, position);

        COMMIT;"
    )?;

    app.manage(Db(Mutex::new(conn)));

    Ok(())
}
