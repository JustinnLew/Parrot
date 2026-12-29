//! Imports dictionary files into the database.
//!
//! Required file format (UTF-8 JSON, no comments allowed in the file itself):
//!
//! ```json
//! {
//!   "format": 1,
//!   "dictionary": {
//!     "code": "hsk",
//!     "title": "HSK 3.0",
//!     "source": "zh",
//!     "target": "en",
//!     "version": "1"
//!   },
//!   "sections": [
//!     { "key": "l1", "title": "Level 1", "position": 1 }
//!   ],
//!   "entries": [
//!     {
//!       "key": "爱好",
//!       "section": "l1",
//!       "kind": "pair",
//!       "label": "爱好",
//!       "data": {
//!         "reading": "ài hào",
//!         "translations": ["to like; to be fond of", "interest; hobby"]
//!       }
//!     }
//!   ]
//! }
//! ```
//!
//! All fields shown are required
//!
//! - `format`: version of this file layout. Only 1 is supported.
//! - `code`: identifies the dictionary. Never change it once published.
//! - `version`: any string. The file is imported only when this differs
//!   from the stored value, so change it whenever the contents change.
//! - `sections[].key`: unique within the file, and stable between versions.
//! - `position`: display order of sections, lowest first.
//! - `entries[].key`: unique across the whole file, and stable between
//!   versions. It is how an entry keeps its card.
//! - `section`: the `key` of a section in this file.
//! - `kind`: only "pair" is supported.
//! - `label`: the text shown in the grid.
//! - `data` for "pair": `translations` is an array of strings. Extra fields
//!   (such as `traditional`, `classifiers`, `pos`) are stored as they are.
//!
//! New entries appear in the grid in file order. Entries missing from a new
//! version are deleted, but their cards are kept.

use std::{
    collections::{HashMap, HashSet},
    error::Error,
};

use rusqlite::{Connection, OptionalExtension, params};
use serde::Deserialize;
use serde_json::Value;

/// Dictionaries compiled into the app. Add new files here.
const BUNDLED: &[&str] = &[include_str!("../../resources/hsk.json")];

#[derive(Deserialize)]
struct DictFile {
    format: u32,
    dictionary: Meta,
    sections: Vec<Section>,
    entries: Vec<Entry>,
}

#[derive(Deserialize)]
struct Meta {
    code: String,
    title: String,
    source: String,
    target: String,
    version: String,
}

#[derive(Deserialize)]
struct Section {
    key: String,
    title: String,
    position: i64,
}

#[derive(Deserialize)]
struct Entry {
    key: String,
    section: String,
    kind: String,
    label: String,
    data: Value,
}

pub fn import_bundled(conn: &mut Connection) -> Result<(), Box<dyn Error>> {
    for json in BUNDLED {
        import(conn, json)?;
    }
    Ok(())
}

fn validate(file: &DictFile) -> Result<(), String> {
    if file.format != 1 {
        return Err(format!("unsupported format {}", file.format));
    }
    let sections: HashSet<&str> = file.sections.iter().map(|s| s.key.as_str()).collect();
    let mut keys = HashSet::new();
    for e in &file.entries {
        if !keys.insert(e.key.as_str()) {
            return Err(format!("duplicate entry key: {}", e.key));
        }
        if !sections.contains(e.section.as_str()) {
            return Err(format!("{}: unknown section {}", e.key, e.section));
        }
        if e.kind != "pair" {
            return Err(format!("{}: unsupported kind {}", e.key, e.kind));
        }
        if !e.data["translations"].is_array() {
            return Err(format!("{}: missing translations", e.key));
        }
    }
    Ok(())
}

/// Imports one file, unless this version of it is already in the database.
pub fn import(conn: &mut Connection, json: &str) -> Result<(), Box<dyn Error>> {
    let file: DictFile = serde_json::from_str(json)?;
    let meta = &file.dictionary;

    let stored: Option<String> = conn
        .query_row(
            "SELECT version FROM dictionaries WHERE code = ?1",
            [&meta.code],
            |r| r.get(0),
        )
        .optional()?;
    if stored.as_deref() == Some(meta.version.as_str()) {
        return Ok(());
    }

    validate(&file)?;

    // All or nothing: a failure leaves the old version in place.
    let tx = conn.transaction()?;

    let dict_id: i64 = tx.query_row(
        "INSERT INTO dictionaries (code, title, source_lang, target_lang, version)
         VALUES (?1, ?2, ?3, ?4, ?5)
         ON CONFLICT (code) DO UPDATE SET
             title = excluded.title,
             source_lang = excluded.source_lang,
             target_lang = excluded.target_lang,
             version = excluded.version
         RETURNING id",
        params![
            meta.code,
            meta.title,
            meta.source,
            meta.target,
            meta.version
        ],
        |r| r.get(0),
    )?;

    let mut section_ids: HashMap<&str, i64> = HashMap::new();
    for s in &file.sections {
        let id = tx.query_row(
            "INSERT INTO sections (dictionary_id, key, title, position)
             VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT (dictionary_id, key) DO UPDATE SET
                 title = excluded.title,
                 position = excluded.position
             RETURNING id",
            params![dict_id, s.key, s.title, s.position],
            |r| r.get(0),
        )?;
        section_ids.insert(&s.key, id);
    }

    // Existing entries by key, across all sections, so moved words keep their card.
    let mut existing: HashMap<String, i64> = tx
        .prepare(
            "SELECT e.key, e.id FROM entries e
             JOIN sections s ON s.id = e.section_id
             WHERE s.dictionary_id = ?1",
        )?
        .query_map([dict_id], |r| Ok((r.get(0)?, r.get(1)?)))?
        .collect::<Result<_, _>>()?;

    {
        let mut insert = tx.prepare(
            "INSERT INTO entries (section_id, key, kind, label, data)
             VALUES (?1, ?2, ?3, ?4, ?5)",
        )?;
        // card_id is deliberately not touched.
        let mut update = tx.prepare(
            "UPDATE entries SET section_id = ?1, kind = ?2, label = ?3, data = ?4
             WHERE id = ?5",
        )?;
        for e in &file.entries {
            let section_id = section_ids[e.section.as_str()];
            let data = e.data.to_string();
            match existing.remove(&e.key) {
                Some(id) => update.execute(params![section_id, e.kind, e.label, data, id])?,
                None => insert.execute(params![section_id, e.key, e.kind, e.label, data])?,
            };
        }
    }

    // Whatever is left was removed from the file. Cards themselves are kept.
    for id in existing.into_values() {
        tx.execute("DELETE FROM entries WHERE id = ?1", [id])?;
    }

    // Drop sections the file no longer has, now that they are empty.
    let old: Vec<(i64, String)> = tx
        .prepare("SELECT id, key FROM sections WHERE dictionary_id = ?1")?
        .query_map([dict_id], |r| Ok((r.get(0)?, r.get(1)?)))?
        .collect::<Result<_, _>>()?;
    for (id, key) in old {
        if !section_ids.contains_key(key.as_str()) {
            tx.execute("DELETE FROM sections WHERE id = ?1", [id])?;
        }
    }

    tx.commit()?;
    Ok(())
}
