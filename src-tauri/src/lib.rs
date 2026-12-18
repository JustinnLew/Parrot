use std::sync::Mutex;

use crate::settings::AppSettings;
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
            sqlite::pairs::get_translation_pairs,
            sqlite::pairs::delete_translation_pairs,
            sqlite::decks::deck_add_pairs,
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
            settings::settings_set_source_lang,
            settings::settings_set_target_lang,
            settings::settings_get,
            scheduler::submit_rating
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

fn do_capture(app: &AppHandle, settings: State<'_, Mutex<AppSettings>>) {
    let (source, target) = {
        let s = settings.lock().unwrap();
        (s.source_lang.clone(), s.target_lang.clone())
    };
    match app.clipboard().read_text() {
        Ok(text) => {
            println!("{text}");
            let app = app.clone();
            tauri::async_runtime::spawn(async move {
                match translate(&app, vec![text.as_str()], &source, &target).await {
                    Ok(pairs) => println!("{pairs:?}"),
                    Err(e) => eprintln!("translate failed: {e}"),
                }
            });
        }
        Err(e) => eprintln!("Failed to read clipboard: {e}"),
    }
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
                    do_capture(app, app.state::<Mutex<AppSettings>>());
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
