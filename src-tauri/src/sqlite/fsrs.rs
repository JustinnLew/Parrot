use fsrs::NextStates;
use tauri::State;

use crate::sqlite::Db;

enum Rating {
    AGAIN,
    HARD,
    GOOD,
    EASY,
}

// // On Review start, get all of the states + next_states
// #[tauri::command]
// pub async fn get_card_state(db: State<'_, Db>, card_id: i64) -> Result<NextStates, String> {
//     let conn = db.0.lock().map_err(|e| e.to_string())?;

//     let mut stmt = conn.prepare("
//         SELECT * FROM card_states
//         WHERE id == ?1
//     ")?;
//     stmt.query_row([])

// }

// #[tauri::command]
// pub async fn review_answer(db: State<'_ , Db>, rating: Rating, card_id: i64) -> Result<(), String> {

// }
