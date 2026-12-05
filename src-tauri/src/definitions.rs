//! Keyboard definition files (.json) saved per vendor/product id in the app
//! data folder, e.g. %APPDATA%\com.switchy.app\definitions\36b0-31c1.json.
//!
//! Kept here rather than in the webview's localStorage because localStorage
//! is separate per origin: `pnpm tauri dev` (http://localhost:1420) and the
//! built app (http://tauri.localhost) would each see their own copy.

use flate2::read::GzDecoder;
use std::fs::{self, File};
use std::io::{BufRead, BufReader, ErrorKind};
use std::path::PathBuf;
use tauri::path::BaseDirectory;
use tauri::{AppHandle, Manager};

/// Definitions bundled with the app (see scripts/build-definitions.mjs and
/// resources/definitions/NOTICE.md).
const BUILTIN_PATH: &str = "resources/definitions/definitions.tsv.gz";

/// Definitions are small; anything bigger is not a keyboard definition.
const MAX_SIZE: usize = 4 * 1024 * 1024;

fn definition_path(app: &AppHandle, vendor_id: u16, product_id: u16) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?.join("definitions");
    Ok(dir.join(format!("{vendor_id:04x}-{product_id:04x}.json")))
}

/// Returns the saved definition JSON, or None if there is none.
#[tauri::command(async)]
pub fn definition_load(app: AppHandle, vendor_id: u16, product_id: u16) -> Result<Option<String>, String> {
    match fs::read_to_string(definition_path(&app, vendor_id, product_id)?) {
        Ok(json) => Ok(Some(json)),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

/// Saves the definition JSON (written to a temp file first, so a crash never
/// leaves a half-written definition behind).
#[tauri::command(async)]
pub fn definition_save(app: AppHandle, vendor_id: u16, product_id: u16, json: String) -> Result<(), String> {
    if json.len() > MAX_SIZE {
        return Err("definition file is too large".into());
    }
    serde_json::from_str::<serde_json::Value>(&json).map_err(|e| format!("invalid JSON: {e}"))?;
    let path = definition_path(&app, vendor_id, product_id)?;
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, json).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &path).map_err(|e| e.to_string())
}

/// Finds the line for `vendor_id:product_id` in the bundled definitions
/// (`#` comment lines, then `<vvvvpppp>\t<json>` per keyboard).
fn find_builtin(reader: impl BufRead, vendor_id: u16, product_id: u16) -> std::io::Result<Option<String>> {
    let key = format!("{vendor_id:04x}{product_id:04x}\t");
    for line in reader.lines() {
        if let Some(json) = line?.strip_prefix(&key) {
            return Ok(Some(json.to_owned()));
        }
    }
    Ok(None)
}

/// Returns the bundled definition JSON for this keyboard, or None if it isn't in the list.
#[tauri::command(async)]
pub fn definition_builtin(app: AppHandle, vendor_id: u16, product_id: u16) -> Result<Option<String>, String> {
    let path = app.path().resolve(BUILTIN_PATH, BaseDirectory::Resource).map_err(|e| e.to_string())?;
    let file = File::open(&path).map_err(|e| format!("{}: {e}", path.display()))?;
    find_builtin(BufReader::new(GzDecoder::new(file)), vendor_id, product_id).map_err(|e| e.to_string())
}

/// Deletes the saved definition, if any.
#[tauri::command(async)]
pub fn definition_forget(app: AppHandle, vendor_id: u16, product_id: u16) -> Result<(), String> {
    match fs::remove_file(definition_path(&app, vendor_id, product_id)?) {
        Err(e) if e.kind() != ErrorKind::NotFound => Err(e.to_string()),
        _ => Ok(()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const DATA: &str = "# header\n00070007\t{\"name\":\"a\"}\n36b031c1\t{\"name\":\"b\"}\n";

    #[test]
    fn finds_by_vendor_and_product_id() {
        assert_eq!(find_builtin(DATA.as_bytes(), 0x36b0, 0x31c1).unwrap().as_deref(), Some("{\"name\":\"b\"}"));
        assert_eq!(find_builtin(DATA.as_bytes(), 0x0007, 0x0007).unwrap().as_deref(), Some("{\"name\":\"a\"}"));
        assert_eq!(find_builtin(DATA.as_bytes(), 0x36b0, 0x0000).unwrap(), None);
    }

    #[test]
    fn reads_the_bundled_file() {
        let open = || {
            let path = concat!(env!("CARGO_MANIFEST_DIR"), "/", "resources/definitions/definitions.tsv.gz");
            BufReader::new(GzDecoder::new(File::open(path).unwrap()))
        };
        let mut count = 0;
        let mut last = None;
        for line in open().lines().map(Result::unwrap).filter(|l| !l.starts_with('#')) {
            let (key, json) = line.split_once('\t').expect("<id>\\t<json>");
            let def: serde_json::Value = serde_json::from_str(json).unwrap();
            assert!(def["matrix"]["rows"].is_u64() && def["layouts"]["keymap"].is_array(), "{key}");
            count += 1;
            last = Some((u32::from_str_radix(key, 16).unwrap(), json.to_owned()));
        }
        assert!(count > 1000, "only {count} definitions");
        let (id, json) = last.unwrap();
        assert_eq!(find_builtin(open(), (id >> 16) as u16, id as u16).unwrap(), Some(json));
    }
}
