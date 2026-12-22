use rusqlite::{
    Connection, OptionalExtension, Row, ToSql, params,
    types::{FromSql, FromSqlError, FromSqlResult, ToSqlOutput, ValueRef},
};
use serde::{Deserialize, Serialize};
use tauri::State;

use crate::sqlite::Db;

const PAGE_SIZE: i64 = 5;

/// The kind-specific part of a card. Stored as JSON in `cards.data
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum CardData {
    Translation {
        source_text: String,
        source_lang: String,
        target_lang: String,
        translations: Vec<String>,
        note: Option<String>,
    },
    Custom {
        front: String,
        back: String,
    },
}

impl FromSql for CardData {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        let s = value.as_str()?;
        serde_json::from_str(s).map_err(|e| FromSqlError::Other(Box::new(e)))
    }
}

impl ToSql for CardData {
    fn to_sql(&self) -> rusqlite::Result<ToSqlOutput<'_>> {
        let s = serde_json::to_string(self)
            .map_err(|e| rusqlite::Error::ToSqlConversionFailure(Box::new(e)))?;
        Ok(ToSqlOutput::from(s))
    }
}

impl CardData {
    /// Must match the serde tag. Only used to stop an edit from changing a card's kind.
    pub fn kind(&self) -> &'static str {
        match self {
            CardData::Translation { .. } => "translation",
            CardData::Custom { .. } => "custom",
        }
    }

    pub fn validate(&self) -> Result<(), String> {
        match self {
            CardData::Translation {
                source_text,
                translations,
                ..
            } => {
                if source_text.trim().is_empty() {
                    return Err("Card needs source text".into());
                }
                if translations.iter().all(|t| t.trim().is_empty()) {
                    return Err("Card needs at least one translation".into());
                }
            }
            CardData::Custom { front, back } => {
                if front.trim().is_empty() || back.trim().is_empty() {
                    return Err("Both sides of the card need text".into());
                }
            }
        }
        Ok(())
    }
}

#[derive(Serialize)]
pub struct Card {
    pub id: i64,
    pub created_at: i64,
    pub due: i64,
    pub reps: u32,
    pub last_review: i64,
    pub scheduled_days: f64,
    #[serde(flatten)]
    pub data: CardData,
}

pub const CARD_SELECT: &str = "SELECT c.id, c.data, c.created_at,
    COALESCE(cs.due, c.created_at)  AS due,
    COALESCE(cs.reps, 0)            AS reps,
    COALESCE(cs.last_review, 0)     AS last_review,
    COALESCE(cs.scheduled_days, 0)  AS scheduled_days
 FROM cards c LEFT JOIN card_states cs ON cs.card_id = c.id";

pub fn row_to_card(r: &Row<'_>) -> rusqlite::Result<Card> {
    Ok(Card {
        id: r.get("id")?,
        data: r.get("data")?,
        created_at: r.get("created_at")?,
        due: r.get("due")?,
        reps: r.get("reps")?,
        last_review: r.get("last_review")?,
        scheduled_days: r.get("scheduled_days")?,
    })
}

/// Loads one full card. Takes the connection, so callers that already hold the
/// lock can reuse it.
pub fn get_card(conn: &Connection, card_id: i64) -> Result<Card, String> {
    conn.prepare_cached(&format!("{CARD_SELECT} WHERE c.id = ?1"))
        .map_err(|e| e.to_string())?
        .query_row(params![card_id], row_to_card)
        .optional()
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Card {card_id} not found"))
}

/// Appends a card to the end of a deck.
pub fn insert_card(conn: &Connection, deck_id: i64, data: &CardData) -> Result<i64, String> {
    data.validate()?;
    let payload = serde_json::to_string(data).map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO cards (data, created_at) VALUES (?1, unixepoch())",
        params![payload],
    )
    .map_err(|e| e.to_string())?;
    let card_id = conn.last_insert_rowid();

    conn.execute(
        "INSERT INTO card_decks (card_id, deck_id, position)
         VALUES (?1, ?2, (SELECT COALESCE(MAX(position), -1) + 1
                          FROM card_decks WHERE deck_id = ?2))",
        params![card_id, deck_id],
    )
    .map_err(|e| e.to_string())?;
    Ok(card_id)
}

/// Snapshots a pair into a translation card payload
pub fn card_from_pair(conn: &Connection, pair_id: i64) -> Result<CardData, String> {
    let mut stmt = conn
        .prepare_cached(
            "SELECT source_text, source_lang, target_lang, translations, note
             FROM pairs WHERE id = ?1",
        )
        .map_err(|e| e.to_string())?;
    let (source_text, source_lang, target_lang, translations, note) = stmt
        .query_row(params![pair_id], |r| {
            Ok((
                r.get::<_, String>(0)?,
                r.get::<_, String>(1)?,
                r.get::<_, String>(2)?,
                r.get::<_, String>(3)?,
                r.get::<_, Option<String>>(4)?,
            ))
        })
        .optional()
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Pair {pair_id} not found"))?;

    // `pairs.translations` is stored as a JSON array of strings
    let translations = serde_json::from_str::<Vec<String>>(&translations)
        .map_err(|e| format!("Pair {pair_id} has malformed translations: {e}"))?;

    Ok(CardData::Translation {
        source_text,
        source_lang,
        target_lang,
        translations,
        note,
    })
}

/// Replaces a card's payload. The kind can't change: a mismatch is rejected.
#[tauri::command]
pub async fn card_edit(db: State<'_, Db>, card_id: i64, data: CardData) -> Result<Card, String> {
    data.validate()?;
    let payload = serde_json::to_string(&data).map_err(|e| e.to_string())?;
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    let changed = conn
        .execute(
            "UPDATE cards SET data = ?1 WHERE id = ?2 AND json_extract(data, '$.kind') = ?3",
            params![payload, card_id, data.kind()],
        )
        .map_err(|e| e.to_string())?;
    if changed == 0 {
        return Err("Card not found, or its kind doesn't match the edit".into());
    }
    get_card(&conn, card_id)
}

#[derive(serde::Deserialize)]
pub struct CardCursor {
    due: i64,
    id: i64,
}

#[tauri::command]
pub async fn card_list(db: State<'_, Db>, cursor: Option<CardCursor>) -> Result<Vec<Card>, String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;

    let sql = "
        WITH ranked AS (
            SELECT
                c.id,
                c.data,
                c.created_at,
                COALESCE(cs.due, c.created_at)   AS due,
                COALESCE(cs.reps, 0)             AS reps,
                COALESCE(cs.last_review, 0)      AS last_review,
                COALESCE(cs.scheduled_days, 0)   AS scheduled_days,
                CASE WHEN COALESCE(cs.reps, 0) = 0 THEN 0 ELSE 1 END AS bucket
            FROM cards c
            LEFT JOIN card_states cs ON cs.card_id = c.id
        )
        SELECT id, data, created_at, due, reps, last_review, scheduled_days
        FROM ranked
        WHERE (
            ?1 IS NULL
            OR bucket > (
                SELECT CASE WHEN COALESCE(cs.reps, 0) = 0 THEN 0 ELSE 1 END
                FROM cards c
                LEFT JOIN card_states cs ON cs.card_id = c.id
                WHERE c.id = ?2
            )
            OR (
                bucket = (
                    SELECT CASE WHEN COALESCE(cs.reps, 0) = 0 THEN 0 ELSE 1 END
                    FROM cards c
                    LEFT JOIN card_states cs ON cs.card_id = c.id
                    WHERE c.id = ?2
                )
                AND (due > ?1 OR (due = ?1 AND id > ?2))
            )
        )
        ORDER BY bucket ASC, due ASC, id ASC
        LIMIT ?3
    ";

    let mut stmt = conn.prepare(sql).map_err(|e| e.to_string())?;

    let cards = stmt
        .query_map(
            params![
                cursor.as_ref().map(|c| c.due),
                cursor.as_ref().map(|c| c.id),
                PAGE_SIZE,
            ],
            row_to_card,
        )
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    Ok(cards)
}

#[tauri::command]
pub async fn card_delete(db: State<'_, Db>, card_ids: Vec<i64>) -> Result<(), String> {
    if card_ids.is_empty() {
        return Ok(());
    }
    let mut conn = db.0.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;

    {
        let mut stmt = tx
            .prepare_cached("DELETE FROM cards WHERE id = ?1")
            .map_err(|e| e.to_string())?;
        for id in &card_ids {
            stmt.execute(params![id]).map_err(|e| e.to_string())?;
        }
    }

    tx.commit().map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn card_create(db: State<'_, Db>, data: CardData) -> Result<Card, String> {
    data.validate()?;
    let mut conn = db.0.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;

    tx.execute(
        "INSERT INTO cards (data, created_at) VALUES (?1, unixepoch())",
        params![data],
    )
    .map_err(|e| e.to_string())?;
    let card_id = tx.last_insert_rowid();

    let card = get_card(&tx, card_id)?;
    tx.commit().map_err(|e| e.to_string())?;
    Ok(card)
}
