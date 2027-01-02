use std::time::{SystemTime, UNIX_EPOCH};

use rusqlite::{OptionalExtension, Params, Row, params};
use serde::Serialize;
use serde_json::Value;
use tauri::State;

use super::{Db, cards::CardData};

const OVERDUE_AFTER: i64 = 86_400;

fn now() -> Result<i64, String> {
    let elapsed = SystemTime::now().duration_since(UNIX_EPOCH).map_err(err)?;
    Ok(elapsed.as_secs() as i64)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Dictionary {
    id: i64,
    code: String,
    title: String,
    source_lang: String,
    target_lang: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Section {
    id: i64,
    dictionary_id: i64,
    key: String,
    title: String,
    total: i64,
    tracked: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EntrySummary {
    id: i64,
    label: String,
    card_id: Option<i64>,
    /// "none" (untracked or not due yet), "new", "due" or "overdue"
    status: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Entry {
    id: i64,
    key: String,
    kind: String,
    label: String,
    data: Value,
    card_id: Option<i64>,
}

fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}

fn list<T>(
    db: &Db,
    sql: &str,
    args: impl Params,
    map: impl FnMut(&Row) -> rusqlite::Result<T>,
) -> Result<Vec<T>, String> {
    let conn = db.0.lock().map_err(err)?;
    let mut stmt = conn.prepare(sql).map_err(err)?;
    let rows = stmt.query_map(args, map).map_err(err)?;
    rows.collect::<rusqlite::Result<_>>().map_err(err)
}

#[tauri::command]
pub async fn dict_list(db: State<'_, Db>) -> Result<Vec<Dictionary>, String> {
    list(
        &db,
        "SELECT id, code, title, source_lang, target_lang FROM dictionaries ORDER BY title",
        [],
        |r| {
            Ok(Dictionary {
                id: r.get(0)?,
                code: r.get(1)?,
                title: r.get(2)?,
                source_lang: r.get(3)?,
                target_lang: r.get(4)?,
            })
        },
    )
}

#[tauri::command]
pub async fn dict_sections(db: State<'_, Db>, dictionary_id: i64) -> Result<Vec<Section>, String> {
    list(
        &db,
        "SELECT s.id, s.dictionary_id, s.key, s.title, COUNT(e.id),
                COUNT(CASE WHEN e.card_id IS NOT NULL OR se.entry_id IS NOT NULL THEN 1 END)
         FROM sections s
         LEFT JOIN entries e ON e.section_id = s.id
         LEFT JOIN skip_entries se ON se.entry_id = e.id
         WHERE s.dictionary_id = ?1
         GROUP BY s.id
         ORDER BY s.position, s.id",
        [dictionary_id],
        |r| {
            Ok(Section {
                id: r.get(0)?,
                dictionary_id: r.get(1)?,
                key: r.get(2)?,
                title: r.get(3)?,
                total: r.get(4)?,
                tracked: r.get(5)?,
            })
        },
    )
}

#[tauri::command]
pub async fn dict_entries(db: State<'_, Db>, section_id: i64) -> Result<Vec<EntrySummary>, String> {
    list(
        &db,
        "SELECT e.id, e.label, e.card_id,
            CASE
                WHEN e.card_id IS NULL AND se.entry_id IS NOT NULL THEN 'skip'
                WHEN e.card_id IS NULL THEN 'none'
                WHEN COALESCE(s.reps, 0) = 0 THEN 'new'
                WHEN s.due <= ?2 - ?3 THEN 'overdue'
                WHEN s.due < ?2 + ?3 THEN 'soon'      -- due now or within 24h
                ELSE 'later'
            END
        FROM entries e
        LEFT JOIN card_states s ON s.card_id = e.card_id
        LEFT JOIN skip_entries se ON se.entry_id = e.id
        WHERE e.section_id = ?1
        ORDER BY e.id",
        params![section_id, now()?, OVERDUE_AFTER],
        |r| {
            Ok(EntrySummary {
                id: r.get(0)?,
                label: r.get(1)?,
                card_id: r.get(2)?,
                status: r.get(3)?,
            })
        },
    )
}

#[tauri::command]
pub async fn dict_entry(db: State<'_, Db>, entry_id: i64) -> Result<Entry, String> {
    let conn = db.0.lock().map_err(err)?;
    let (key, kind, label, data, card_id): (String, String, String, String, Option<i64>) = conn
        .query_row(
            "SELECT key, kind, label, data, card_id FROM entries WHERE id = ?1",
            [entry_id],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?)),
        )
        .map_err(err)?;
    Ok(Entry {
        id: entry_id,
        key,
        kind,
        label,
        data: serde_json::from_str(&data).map_err(err)?,
        card_id,
    })
}

// Maps a dictionary entry onto one of the app's card kinds.
fn card_data(
    kind: &str,
    label: String,
    data: &Value,
    source_lang: String,
    target_lang: String,
) -> Result<CardData, String> {
    match kind {
        "pair" => {
            let translations = data["translations"]
                .as_array()
                .ok_or("entry has no translations")?
                .iter()
                .filter_map(Value::as_str)
                .map(String::from)
                .collect();
            Ok(CardData::Translation {
                source_text: label,
                source_lang,
                target_lang,
                translations,
                note: data["reading"].as_str().map(String::from),
            })
        }
        other => Err(format!("unsupported entry kind: {other}")),
    }
}

// Creates the card for an entry, or returns the one it already has.
#[tauri::command]
pub async fn dict_track(db: State<'_, Db>, entry_id: i64) -> Result<i64, String> {
    let mut conn = db.0.lock().map_err(err)?;
    let tx = conn.transaction().map_err(err)?;

    let (kind, label, data, card_id, source_lang, target_lang): (
        String,
        String,
        String,
        Option<i64>,
        String,
        String,
    ) = tx
        .query_row(
            "SELECT e.kind, e.label, e.data, e.card_id, d.source_lang, d.target_lang
             FROM entries e
             JOIN sections s ON s.id = e.section_id
             JOIN dictionaries d ON d.id = s.dictionary_id
             WHERE e.id = ?1",
            [entry_id],
            |r| {
                Ok((
                    r.get(0)?,
                    r.get(1)?,
                    r.get(2)?,
                    r.get(3)?,
                    r.get(4)?,
                    r.get(5)?,
                ))
            },
        )
        .optional()
        .map_err(err)?
        .ok_or("entry not found")?;

    if let Some(id) = card_id {
        return Ok(id);
    }

    let data: Value = serde_json::from_str(&data).map_err(err)?;
    let card = card_data(&kind, label, &data, source_lang, target_lang)?;
    card.validate()?;

    tx.execute(
        "INSERT INTO cards (data, created_at) VALUES (?1, unixepoch())",
        params![card],
    )
    .map_err(err)?;
    let id = tx.last_insert_rowid();
    tx.execute(
        "UPDATE entries SET card_id = ?1 WHERE id = ?2",
        params![id, entry_id],
    )
    .map_err(err)?;
    tx.commit().map_err(err)?;
    Ok(id)
}

// Opts a word out of recommendations, or back in.
#[tauri::command]
pub async fn dict_set_skip(db: State<'_, Db>, entry_id: i64, skipped: bool) -> Result<(), String> {
    let conn = db.0.lock().map_err(err)?;
    let sql = if skipped {
        "INSERT OR IGNORE INTO skip_entries (entry_id) VALUES (?1)"
    } else {
        "DELETE FROM skip_entries WHERE entry_id = ?1"
    };
    conn.execute(sql, [entry_id]).map_err(err)?;
    Ok(())
}

// An entry in a study queue, with what the review screen needs.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct QueueEntry {
    id: i64,
    label: String,
    card_id: Option<i64>,
    status: String,
    source_lang: String,
    target_lang: String,
}

fn queue_entry(r: &Row) -> rusqlite::Result<QueueEntry> {
    Ok(QueueEntry {
        id: r.get(0)?,
        label: r.get(1)?,
        card_id: r.get(2)?,
        status: r.get(3)?,
        source_lang: r.get(4)?,
        target_lang: r.get(5)?,
    })
}

// The next untracked words in level order, skipping ignored ones.
#[tauri::command]
pub async fn dict_recommend(
    db: State<'_, Db>,
    dictionary_id: i64,
    limit: i64,
) -> Result<Vec<QueueEntry>, String> {
    list(
        &db,
        "SELECT e.id, e.label, e.card_id, 'none', d.source_lang, d.target_lang
         FROM entries e
         JOIN sections sec ON sec.id = e.section_id
         JOIN dictionaries d ON d.id = sec.dictionary_id
         WHERE d.id = ?1
           AND e.card_id IS NULL
           AND e.id NOT IN (SELECT entry_id FROM skip_entries)
         ORDER BY sec.position, e.id
         LIMIT ?2",
        params![dictionary_id, limit],
        queue_entry,
    )
}

#[tauri::command]
pub async fn dict_due(
    db: State<'_, Db>,
    dictionary_id: Option<i64>,
) -> Result<Vec<QueueEntry>, String> {
    list(
        &db,
        "SELECT e.id, e.label, e.card_id,
                CASE
                    WHEN COALESCE(s.reps, 0) = 0 THEN 'new'
                    WHEN s.due <= ?2 - ?3 THEN 'overdue'
                    ELSE 'soon'
                END,
                d.source_lang, d.target_lang
         FROM entries e
         JOIN sections sec ON sec.id = e.section_id
         JOIN dictionaries d ON d.id = sec.dictionary_id
         LEFT JOIN card_states s ON s.card_id = e.card_id
         WHERE e.card_id IS NOT NULL
           AND (?1 IS NULL OR d.id = ?1)
           AND (s.card_id IS NULL OR s.due < ?2 + ?3)
           AND (s.card_id IS NULL OR s.due <= ?2
                OR (s.due < ?2 + ?3 AND s.last_review <= ?2 - 3600))
         ORDER BY s.due IS NULL, s.due, e.id",
        params![dictionary_id, now()?, OVERDUE_AFTER],
        queue_entry,
    )
}
