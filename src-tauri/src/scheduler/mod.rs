use crate::sqlite::{
    Db,
    cards::{Card, get_card},
    fsrs::{CardState, get_card_state, update_card_state},
};
use chrono::Utc;
use fsrs::FSRS;
use serde::Deserialize;
use tauri::State;
use tauri::{AppHandle, Manager};

pub const DESIRED_RETENTION: f32 = 0.9;

pub fn init(app: &AppHandle) -> Result<(), String> {
    // Can add params later for customization
    let fsrs = FSRS::default();

    app.manage::<FSRS>(fsrs);
    Ok(())
}

#[derive(Clone, Copy, Deserialize)]
pub enum Rating {
    Again,
    Hard,
    Good,
    Easy,
}

#[tauri::command]
pub fn submit_rating(
    db: State<'_, Db>,
    scheduler: State<'_, FSRS>,
    card_id: i64,
    rating: Rating,
) -> Result<Card, String> {
    let mut conn = db.0.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;
    let (memory, days_elapsed) = get_card_state(&tx, card_id)?;

    let states = scheduler
        .next_states(memory, DESIRED_RETENTION, days_elapsed)
        .map_err(|e| e.to_string())?;

    let next_state = match rating {
        Rating::Again => states.again,
        Rating::Hard => states.hard,
        Rating::Good => states.good,
        Rating::Easy => states.easy,
    };
    let now = Utc::now().timestamp();
    let due = now + (next_state.interval * 86400.0) as i64;

    let new_card_state = CardState {
        stability: next_state.memory.stability,
        stability_fast: next_state.memory.stability_fast,
        difficulty: next_state.memory.difficulty,
        scheduled_days: next_state.interval,
        last_review: now,
        due,
    };

    update_card_state(&tx, card_id, new_card_state)?;

    tx.commit()
        .map_err(|e| e.to_string())
        .map_err(|e| e.to_string()).map_err(|e| e.to_string());
    get_card(&conn, card_id)
}
