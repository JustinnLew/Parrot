use rusqlite::{Connection, OptionalExtension, Row, params};
use serde::Serialize;
use std::collections::HashSet;
use tauri::State;

use crate::sqlite::{
    Db,
    cards::{CARD_SELECT, Card, card_from_pair, get_card, insert_card, row_to_card},
};

const PAGE_SIZE: i64 = 5;

#[derive(Serialize)]
pub struct DeckSummary {
    pub id: i64,
    pub title: String,
    pub description: Option<String>,
    pub created_at: i64,
    pub card_count: i64,
}

/// What the "add cards" commands return: the updated deck plus the new cards.
#[derive(Serialize)]
pub struct DeckCardsAdded {
    pub deck: DeckSummary,
    pub cards: Vec<Card>,
}

const DECK_SELECT: &str = "SELECT d.id, d.title, d.description, d.created_at,
        (SELECT COUNT(*) FROM card_decks cd WHERE cd.deck_id = d.id) AS card_count
     FROM decks d";

fn row_to_deck(r: &Row<'_>) -> rusqlite::Result<DeckSummary> {
    Ok(DeckSummary {
        id: r.get("id")?,
        title: r.get("title")?,
        description: r.get("description")?,
        created_at: r.get("created_at")?,
        card_count: r.get("card_count")?,
    })
}

/// Takes a connection so callers inside a transaction can read their own writes.
fn get_deck(conn: &Connection, deck_id: i64) -> Result<DeckSummary, String> {
    conn.prepare_cached(&format!("{DECK_SELECT} WHERE d.id = ?1"))
        .map_err(|e| e.to_string())?
        .query_row(params![deck_id], row_to_deck)
        .optional()
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Deck not found".to_string())
}

fn get_deck_cards(conn: &Connection, deck_id: i64) -> Result<Vec<Card>, String> {
    let mut stmt = conn
        .prepare(&format!(
            "{CARD_SELECT}
             JOIN card_decks cd ON cd.card_id = c.id
             WHERE cd.deck_id = ?1
             ORDER BY cd.position"
        ))
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map(params![deck_id], row_to_card)
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;
    Ok(rows)
}

#[tauri::command]
pub async fn deck_create(
    db: State<'_, Db>,
    title: String,
    description: Option<String>,
) -> Result<DeckSummary, String> {
    let title = title.trim();
    if title.is_empty() {
        return Err("Deck title can't be empty".into());
    }

    let description = description
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty());

    let conn = db.0.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO decks (title, description, created_at) VALUES (?1, ?2, unixepoch())",
        params![title, description],
    )
    .map_err(|e| e.to_string())?;
    get_deck(&conn, conn.last_insert_rowid())
}

/// Deletes the deck. Its cards survive; only the membership rows cascade.
#[tauri::command]
pub async fn deck_delete(db: State<'_, Db>, deck_id: i64) -> Result<(), String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    let changed = conn
        .execute("DELETE FROM decks WHERE id = ?1", params![deck_id])
        .map_err(|e| e.to_string())?;
    if changed == 0 {
        return Err("Deck not found".into());
    }
    Ok(())
}

/// Snapshots each pair into a `translation` card at the end of the deck.
#[tauri::command]
pub async fn deck_add_pairs(
    db: State<'_, Db>,
    deck_id: i64,
    pair_ids: Vec<i64>,
) -> Result<DeckCardsAdded, String> {
    let mut conn = db.0.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;

    let mut new_ids = Vec::with_capacity(pair_ids.len());
    for pair_id in pair_ids {
        let data = card_from_pair(&tx, pair_id)?;
        new_ids.push(insert_card(&tx, deck_id, &data)?);
    }

    let cards = new_ids
        .into_iter()
        .map(|id| get_card(&tx, id))
        .collect::<Result<Vec<_>, _>>()?;
    let deck = get_deck(&tx, deck_id)?;

    tx.commit().map_err(|e| e.to_string())?;
    Ok(DeckCardsAdded { deck, cards })
}

/// Adds existing cards to the end of a deck. Cards already in the deck are skipped.
#[tauri::command]
pub async fn deck_add_cards(
    db: State<'_, Db>,
    deck_id: i64,
    card_ids: Vec<i64>,
) -> Result<DeckCardsAdded, String> {
    let mut conn = db.0.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;

    let mut added = Vec::new();
    {
        let mut stmt = tx
            .prepare(
                "INSERT OR IGNORE INTO card_decks (card_id, deck_id, position)
                 VALUES (?1, ?2, (SELECT COALESCE(MAX(position), -1) + 1
                                  FROM card_decks WHERE deck_id = ?2))",
            )
            .map_err(|e| e.to_string())?;
        for card_id in &card_ids {
            if stmt
                .execute(params![card_id, deck_id])
                .map_err(|e| e.to_string())?
                == 1
            {
                added.push(*card_id);
            }
        }
    }

    let cards = added
        .into_iter()
        .map(|id| get_card(&tx, id))
        .collect::<Result<Vec<_>, _>>()?;
    let deck = get_deck(&tx, deck_id)?;

    tx.commit().map_err(|e| e.to_string())?;
    Ok(DeckCardsAdded { deck, cards })
}

/// Removes a card from one deck. Returns the deck with its new count.
#[tauri::command]
pub async fn deck_remove_card(
    db: State<'_, Db>,
    deck_id: i64,
    card_id: i64,
) -> Result<i64, String> {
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

    let count: i64 = tx
        .query_row(
            "SELECT COUNT(*) FROM card_decks WHERE deck_id = ?1",
            params![deck_id],
            |r| r.get(0),
        )
        .map_err(|e| e.to_string())?;
    tx.commit().map_err(|e| e.to_string())?;
    Ok(count)
}

/// `card_ids`: full deck in its new order. Returns the deck's cards in that order.
#[tauri::command]
pub async fn deck_rearrange_cards(
    db: State<'_, Db>,
    deck_id: i64,
    card_ids: Vec<i64>,
) -> Result<Vec<Card>, String> {
    let mut conn = db.0.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;

    let total: i64 = tx
        .query_row(
            "SELECT COUNT(*) FROM card_decks WHERE deck_id = ?1",
            params![deck_id],
            |r| r.get(0),
        )
        .map_err(|e| e.to_string())?;
    let unique: HashSet<_> = card_ids.iter().collect();
    if total != card_ids.len() as i64 || unique.len() != card_ids.len() {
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

    let cards = get_deck_cards(&tx, deck_id)?;
    tx.commit().map_err(|e| e.to_string())?;
    Ok(cards)
}

#[tauri::command]
pub async fn deck_edit_description(
    db: State<'_, Db>,
    deck_id: i64,
    description: String,
) -> Result<DeckSummary, String> {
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
    get_deck(&conn, deck_id)
}

#[tauri::command]
pub async fn deck_edit_title(
    db: State<'_, Db>,
    deck_id: i64,
    title: String,
) -> Result<DeckSummary, String> {
    let title = title.trim();
    if title.is_empty() {
        return Err("Title cannot be empty".to_string());
    };
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    let changed = conn
        .execute(
            "UPDATE decks SET title = ?1 WHERE id = ?2",
            params![title, deck_id],
        )
        .map_err(|e| e.to_string())?;
    if changed == 0 {
        return Err("Deck not found".into());
    }
    get_deck(&conn, deck_id)
}


#[tauri::command]
pub async fn deck_list(db: State<'_, Db>, cursor: Option<i64>) -> Result<Vec<DeckSummary>, String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(&format!(
            "{DECK_SELECT}
             WHERE (?1 IS NULL OR d.id < ?1)
             ORDER BY d.id DESC
             LIMIT ?2"
        ))
        .map_err(|e| e.to_string())?;

    let decks = stmt
        .query_map(params![cursor, PAGE_SIZE], row_to_deck)
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;
    Ok(decks)
}

#[tauri::command]
pub async fn deck_cards_list(db: State<'_, Db>, deck_id: i64) -> Result<Vec<Card>, String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    get_deck_cards(&conn, deck_id)
}
