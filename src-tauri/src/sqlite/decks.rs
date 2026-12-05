use rusqlite::params;
use serde::Serialize;
use tauri::State;

use crate::sqlite::{
    Db,
    cards::{Card, CardData, card_from_pair, insert_card},
};

#[derive(Serialize)]
pub struct DeckSummary {
    pub id: i64,
    pub title: String,
    pub description: Option<String>,
    pub created_at: i64,
    pub card_count: i64,
}

const PAGE_SIZE: i64 = 50;

#[tauri::command]
pub async fn deck_create(
    db: State<'_, Db>,
    title: String,
    description: Option<String>,
) -> Result<i64, String> {
    let title = title.trim();
    if title.is_empty() {
        return Err("Deck title can't be empty".into());
    }
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO decks (title, description, created_at) VALUES (?1, ?2, unixepoch())",
        params![title, description],
    )
    .map_err(|e| e.to_string())?;
    Ok(conn.last_insert_rowid())
}

/// Deletes the deck
#[tauri::command]
pub async fn deck_delete(db: State<'_, Db>, deck_id: i64) -> Result<(), String> {
    let mut conn = db.0.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;
    let changed = tx
        .execute("DELETE FROM decks WHERE id = ?1", params![deck_id])
        .map_err(|e| e.to_string())?;
    if changed == 0 {
        return Err("Deck not found".into());
    }
    tx.commit().map_err(|e| e.to_string())
}

/// Snapshots each pair into a `translation` card at the end of the deck.
#[tauri::command]
pub async fn deck_add_pairs(
    db: State<'_, Db>,
    deck_id: i64,
    pair_ids: Vec<i64>,
) -> Result<(), String> {
    let mut conn = db.0.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;
    for pair_id in pair_ids {
        // returning early drops the transaction, which rolls it back
        let data = card_from_pair(&tx, pair_id)?;
        insert_card(&tx, deck_id, &data)?;
    }
    tx.commit().map_err(|e| e.to_string())
}

/// Adds a card of any kind (e.g. `{ "kind": "custom", "front": "..", "back": ".." }`).
#[tauri::command]
pub async fn deck_add_card(db: State<'_, Db>, deck_id: i64, data: CardData) -> Result<i64, String> {
    let mut conn = db.0.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;
    let id = insert_card(&tx, deck_id, &data)?;
    tx.commit().map_err(|e| e.to_string())?;
    Ok(id)
}

/// Removes a card from one deck.
#[tauri::command]
pub async fn deck_remove_card(db: State<'_, Db>, deck_id: i64, card_id: i64) -> Result<(), String> {
    let mut conn = db.0.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;
    let changed = tx
        .execute(
            "DELETE FROM card_decks WHERE deck_id = ?1 AND card_id = ?2",
            params![deck_id, card_id],
        )
        .map_err(|e| e.to_string())?;
    if changed == 0 {
        return Err(format!("Card {card_id} isn't in this deck"));
    }
    tx.commit().map_err(|e| e.to_string())
}

/// `card_ids`: full deck in its new order.
#[tauri::command]
pub async fn deck_rearrange_cards(
    db: State<'_, Db>,
    deck_id: i64,
    card_ids: Vec<i64>,
) -> Result<(), String> {
    let mut conn = db.0.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;

    let total: i64 = tx
        .query_row(
            "SELECT COUNT(*) FROM card_decks WHERE deck_id = ?1",
            params![deck_id],
            |r| r.get(0),
        )
        .map_err(|e| e.to_string())?;
    if total != card_ids.len() as i64 {
        return Err("card_ids must list every card in the deck exactly once".into());
    }

    {
        let mut stmt = tx
            .prepare("UPDATE card_decks SET position = ?1 WHERE deck_id = ?2 AND card_id = ?3")
            .map_err(|e| e.to_string())?;
        for (i, card_id) in card_ids.iter().enumerate() {
            let changed = stmt
                .execute(params![i as i64, deck_id, card_id])
                .map_err(|e| e.to_string())?;
            if changed == 0 {
                return Err(format!("Card {card_id} isn't in this deck"));
            }
        }
    }
    tx.commit().map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn deck_edit_description(
    db: State<'_, Db>,
    deck_id: i64,
    description: String,
) -> Result<(), String> {
    let description = description.trim();
    let description = if description.is_empty() {
        None
    } else {
        Some(description)
    };
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    let changed = conn
        .execute(
            "UPDATE decks SET description = ?1 WHERE id = ?2",
            params![description, deck_id],
        )
        .map_err(|e| e.to_string())?;
    if changed == 0 {
        return Err("Deck not found".into());
    }
    Ok(())
}

#[tauri::command]
pub async fn deck_list(db: State<'_, Db>, cursor: Option<i64>) -> Result<Vec<DeckSummary>, String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT d.id, d.title, d.description, d.created_at,
                    (SELECT COUNT(*) FROM card_decks cd WHERE cd.deck_id = d.id)
             FROM decks d
             WHERE (?1 IS NULL OR d.id < ?1)
             ORDER BY d.id DESC
             LIMIT ?2",
        )
        .map_err(|e| e.to_string())?;

    let decks = stmt
        .query_map(params![cursor, PAGE_SIZE], |r| {
            Ok(DeckSummary {
                id: r.get(0)?,
                title: r.get(1)?,
                description: r.get(2)?,
                created_at: r.get(3)?,
                card_count: r.get(4)?,
            })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    Ok(decks)
}

#[tauri::command]
pub async fn deck_cards_list(db: State<'_, Db>, deck_id: i64) -> Result<Vec<Card>, String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT c.id, cd.position, c.created_at, c.data
             FROM card_decks cd
             JOIN cards c ON c.id = cd.card_id
             WHERE cd.deck_id = ?1
             ORDER BY cd.position, c.id",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![deck_id], |r| {
            Ok((
                r.get::<_, i64>(0)?,
                r.get::<_, i64>(1)?,
                r.get::<_, i64>(2)?,
                r.get::<_, String>(3)?,
            ))
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    rows.into_iter()
        .map(|(id, position, created_at, payload)| {
            let data = serde_json::from_str::<CardData>(&payload)
                .map_err(|e| format!("Card {id} has unreadable data: {e}"))?;
            Ok(Card {
                id,
                deck_id,
                position,
                created_at,
                data,
            })
        })
        .collect::<Result<Vec<Card>, String>>()
}
