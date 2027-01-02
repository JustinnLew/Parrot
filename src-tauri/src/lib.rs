use std::sync::Mutex;

use crate::settings::AppSettings;
use crate::sqlite::pairs::add_translation_pairs;
use crate::translate::translation_init;
use crate::{ocr::ocr_init, translate::translate};
use tauri::{AppHandle, Manager, State};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
use tauri_plugin_positioner::{Position, WindowExt};

mod ocr;
mod scheduler;
mod settings;
mod sqlite;
mod translate;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_positioner::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .setup(|app: &mut tauri::App| {
            let win = app.get_webview_window("main").unwrap();
            let _ = win.as_ref().window().move_window(Position::RightCenter);

            scheduler::init(app.handle())?;
            settings::settings_init(app.handle())?;
            sqlite::init(app.handle())?;
            ocr_init(app.handle())?;
            translation_init(app.handle())?;

            #[cfg(desktop)]
            register_hotkeys(app.handle())?;
            Ok(())
        })
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            ocr::snip_cancel,
            ocr::snip_process,
            ocr::snip_confirm,
            sqlite::decks::deck_create,
            sqlite::decks::deck_delete,
            sqlite::decks::deck_remove_card,
            sqlite::decks::deck_edit_description,
            sqlite::decks::deck_edit_title,
            sqlite::decks::deck_add_cards,
            sqlite::decks::deck_rearrange_cards,
            sqlite::decks::deck_list,
            sqlite::decks::deck_cards_list,
            sqlite::cards::card_edit,
            sqlite::cards::card_list,
            sqlite::cards::card_delete,
            sqlite::cards::card_create,
            sqlite::cards::card_get,
            sqlite::dictionaries::dict_entries,
            sqlite::dictionaries::dict_entry,
            sqlite::dictionaries::dict_list,
            sqlite::dictionaries::dict_sections,
            sqlite::dictionaries::dict_track,
            sqlite::dictionaries::dict_due,
            sqlite::dictionaries::dict_recommend,
            sqlite::dictionaries::dict_set_skip,
            sqlite::home::cards_due,
            sqlite::home::dict_summary,
            translate::translate_text,
            settings::settings_set_source_lang,
            settings::settings_set_target_lang,
            settings::settings_get,
            scheduler::submit_rating
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

fn do_capture(
    app: &AppHandle,
    settings: State<'_, Mutex<AppSettings>>,
) -> Result<(), Box<dyn std::error::Error>> {
    let (source, target) = {
        let s = settings.lock().map_err(|e| e.to_string())?;
        (s.source_lang.clone(), s.target_lang.clone())
    };

    let text = app.clipboard().read_text()?;
    if text.trim().is_empty() {
        return Ok(());
    }

    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let result = async {
            let pairs = translate(vec![text.as_str()], &source, &target).await?;
            add_translation_pairs(&app, &pairs)?;
            Ok::<_, Box<dyn std::error::Error>>(())
        }
        .await;

        if let Err(e) = result {
            eprintln!("capture failed: {e}");
        }
    });

    Ok(())
}

fn register_hotkeys(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    let mods = Modifiers::CONTROL | Modifiers::ALT;
    let capture_key = Shortcut::new(Some(mods), Code::KeyC);
    let snip_key = Shortcut::new(Some(mods), Code::KeyS);

    app.plugin(
        tauri_plugin_global_shortcut::Builder::new()
            .with_handler(move |app, shortcut, event| {
                if event.state() != ShortcutState::Released {
                    return;
                }

                if shortcut == &capture_key {
                    if let Err(e) = do_capture(app, app.state::<Mutex<AppSettings>>()) {
                        eprintln!("capture failed: {e}");
                    }
                } else if shortcut == &snip_key {
                    if let Err(e) = ocr::do_snip(app) {
                        eprintln!("snip failed: {e}");
                    }
                }
                if let Some(win) = app.get_webview_window("main") {
                    let _ = win.set_focus();
                }
            })
            .build(),
    )?;

    app.global_shortcut().register(capture_key)?;
    app.global_shortcut().register(snip_key)?;
    Ok(())
}
