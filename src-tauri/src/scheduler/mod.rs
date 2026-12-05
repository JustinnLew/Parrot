use fsrs::FSRS;
use tauri::{AppHandle, Manager};

pub const DESIRED_RETENTION: f32 = 0.9;

pub fn init(app: &AppHandle) -> Result<(), String> {
    // Can add params later for customization
    let fsrs = FSRS::default();

    app.manage::<FSRS>(fsrs);
    Ok(())
}
