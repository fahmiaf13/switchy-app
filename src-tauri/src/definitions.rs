//! Keyboard definition files (.json) saved per vendor/product id in the app
//! data folder, e.g. %APPDATA%\com.switchy.app\definitions\36b0-31c1.json.
//!
//! Kept here rather than in the webview's localStorage because localStorage
//! is separate per origin: `pnpm tauri dev` (http://localhost:1420) and the
//! built app (http://tauri.localhost) would each see their own copy.

use std::fs;
use std::io::ErrorKind;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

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

/// Deletes the saved definition, if any.
#[tauri::command(async)]
pub fn definition_forget(app: AppHandle, vendor_id: u16, product_id: u16) -> Result<(), String> {
    match fs::remove_file(definition_path(&app, vendor_id, product_id)?) {
        Err(e) if e.kind() != ErrorKind::NotFound => Err(e.to_string()),
        _ => Ok(()),
    }
}
