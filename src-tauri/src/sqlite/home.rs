use std::time::{SystemTime, UNIX_EPOCH};

use rusqlite::{Params, Row, params};
use serde::Serialize;
use tauri::State;

use super::Db;

// Seconds. Same rules as dict_due: "due" reaches 24h ahead, "overdue" is 24h late.
const DAY: i64 = 86_400;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DueCard {
    card_id: i64,
    status: String,
}

#[derive(Serialize)]
pub struct DictSummary {
    id: i64,
    title: String,
    total: i64,
    tracked: i64,
    due: i64,
    overdue: i64,
}

fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}

fn now() -> Result<i64, String> {
    let elapsed = SystemTime::now().duration_since(UNIX_EPOCH).map_err(err)?;
    Ok(elapsed.as_secs() as i64)
}

fn query<T>(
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

/// Every card that needs reviewing, dictionary or not. Longest overdue first,
/// never-reviewed last.
#[tauri::command]
pub async fn cards_due(db: State<'_, Db>) -> Result<Vec<DueCard>, String> {
    query(
        &db,
        "SELECT c.id,
                CASE
                    WHEN COALESCE(s.reps, 0) = 0 THEN 'new'
                    WHEN s.due <= ?1 - ?2 THEN 'overdue'
                    ELSE 'soon'
                END
         FROM cards c
         LEFT JOIN card_states s ON s.card_id = c.id
         WHERE s.card_id IS NULL OR s.due < ?1 + ?2
         ORDER BY s.due IS NULL, s.due, c.id",
        params![now()?, DAY],
        |r| {
            Ok(DueCard {
                card_id: r.get(0)?,
                status: r.get(1)?,
            })
        },
    )
}

/// Counts per dictionary, so Home can show them without loading any queue.
#[tauri::command]
pub async fn dict_summary(db: State<'_, Db>) -> Result<Vec<DictSummary>, String> {
    query(
        &db,
        "SELECT d.id, d.title,
                COUNT(e.id),
                COUNT(CASE WHEN e.card_id IS NOT NULL OR se.entry_id IS NOT NULL THEN 1 END),
                COUNT(CASE WHEN e.card_id IS NOT NULL
                            AND (s.card_id IS NULL OR s.due < ?1 + ?2) THEN 1 END),
                COUNT(CASE WHEN e.card_id IS NOT NULL
                            AND s.reps > 0 AND s.due <= ?1 - ?2 THEN 1 END)
         FROM dictionaries d
         LEFT JOIN sections sec ON sec.dictionary_id = d.id
         LEFT JOIN entries e ON e.section_id = sec.id
         LEFT JOIN card_states s ON s.card_id = e.card_id
         LEFT JOIN skip_entries se ON se.entry_id = e.id
         GROUP BY d.id
         ORDER BY d.title",
        params![now()?, DAY],
        |r| {
            Ok(DictSummary {
                id: r.get(0)?,
                title: r.get(1)?,
                total: r.get(2)?,
                tracked: r.get(3)?,
                due: r.get(4)?,
                overdue: r.get(5)?,
            })
        },
    )
}
