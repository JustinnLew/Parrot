use rusqlite::{Connection, OptionalExtension, params};
use serde::{Deserialize, Serialize};
use tauri::State;

use crate::sqlite::Db;

/// The kind-specific part of a card. Stored as JSON in `cards.data`; the serde
/// tag puts `"kind"` inside that JSON, which is the only place the type is stored.
///
/// To add a card type: add a variant here, a line in `kind()` and `validate()`,
/// and a renderer/editor on the frontend.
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
            CardData::Translation { source_text, translations, .. } => {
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
    pub deck_id: i64,
    pub position: i64,
    pub created_at: i64,
    #[serde(flatten)]
    pub data: CardData,
}

/// Appends a card to the end of a deck.
pub fn insert_card(conn: &Connection, deck_id: i64, data: &CardData) -> Result<i64, String> {
    data.validate()?;
    let payload = serde_json::to_string(data).map_err(|e| e.to_string())?;
    conn.prepare_cached(
        "INSERT INTO cards (deck_id, data, position, created_at)
            VALUES (?1, ?2,
                (SELECT COALESCE(MAX(position) + 1, 0) FROM cards WHERE deck_id = ?1),
                unixepoch())",
    )
    .map_err(|e| e.to_string())?
    .execute(params![deck_id, payload])
    .map_err(|e| e.to_string())?;
    Ok(conn.last_insert_rowid())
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

    Ok(CardData::Translation { source_text, source_lang, target_lang, translations, note })
}

/// Replaces a card's payload. The kind can't change: a mismatch is rejected.
#[tauri::command]
pub async fn card_edit(
    db: State<'_, Db>,
    card_id: i64,
    data: CardData,
) -> Result<(), String> {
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
    Ok(())
}