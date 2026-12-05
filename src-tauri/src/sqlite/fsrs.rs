use chrono::Utc;
use fsrs::MemoryState;
use rusqlite::{Connection, OptionalExtension, params};

pub struct CardState {
    pub stability: f32,
    pub stability_fast: f32,
    pub difficulty: f32,
    pub scheduled_days: f32,
    pub last_review: i64,
    pub due: i64,
}

pub fn get_card_state(
    conn: &Connection,
    card_id: i64,
) -> Result<(Option<MemoryState>, u32), String> {
    let row = conn
        .query_row(
            "SELECT stability, stability_fast, difficulty, last_review
             FROM card_states
             WHERE card_id = ?1",
            params![card_id],
            |r| {
                Ok((
                    r.get::<_, f32>(0)?,
                    r.get::<_, f32>(1)?,
                    r.get::<_, f32>(2)?,
                    r.get::<_, i64>(3)?,
                ))
            },
        )
        .optional()
        .map_err(|e| e.to_string())?;

    match row {
        Some((stability, stability_fast, difficulty, last_review)) => {
            let days_elapsed = (Utc::now().timestamp() - last_review) / 86400;

            let memory = Some(MemoryState {
                stability,
                stability_fast,
                difficulty,
            });

            Ok((memory, days_elapsed.try_into().unwrap_or(0)))
        }
        _ => Ok((None, 0)),
    }
}

pub fn update_card_state(
    conn: &Connection,
    card_id: i64,
    new_state: CardState,
) -> Result<(), String> {
    conn.execute(
        "INSERT INTO card_states
            (card_id, stability, stability_fast, difficulty, scheduled_days, last_review, due, reps)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 1)
         ON CONFLICT(card_id) DO UPDATE SET
            stability = EXCLUDED.stability,
            stability_fast = EXCLUDED.stability_fast,
            difficulty = EXCLUDED.difficulty,
            scheduled_days = EXCLUDED.scheduled_days,
            last_review = EXCLUDED.last_review,
            due = EXCLUDED.due,
            reps = card_states.reps + 1",
        params![
            card_id,
            new_state.stability,
            new_state.stability_fast,
            new_state.difficulty,
            new_state.scheduled_days,
            new_state.last_review,
            new_state.due,
        ],
    )
    .map_err(|e| e.to_string())?;

    Ok(())
}
