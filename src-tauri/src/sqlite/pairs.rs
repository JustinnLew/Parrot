use tauri::{AppHandle, Emitter};

use crate::translate::TranslationPair;

pub fn add_translation_pairs(app: &AppHandle, pairs: &[TranslationPair]) -> Result<(), String> {
    if !pairs.is_empty() {
        app.emit("translations-added", &pairs)
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}
