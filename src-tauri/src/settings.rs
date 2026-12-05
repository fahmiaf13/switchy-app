//! Small app settings (e.g. the UI language) in the app data folder:
//! %APPDATA%\com.switchy.app\settings.json, a flat JSON object of strings.
//!
//! Like keyboard definitions, settings live here rather than in localStorage
//! so `tauri dev` and the built app share them.

use serde_json::{Map, Value};
use std::fs;
use std::io::ErrorKind;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{AppHandle, Manager};

/// Serialises read-modify-write of the settings file.
static LOCK: Mutex<()> = Mutex::new(());

const MAX_KEY: usize = 64;
const MAX_VALUE: usize = 4096;

fn settings_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_data_dir().map_err(|e| e.to_string())?.join("settings.json"))
}

fn read_all(path: &PathBuf) -> Result<Map<String, Value>, String> {
    match fs::read_to_string(path) {
        // A damaged file is treated as empty rather than blocking the app.
        Ok(text) => Ok(serde_json::from_str::<Map<String, Value>>(&text).unwrap_or_default()),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(Map::new()),
        Err(e) => Err(e.to_string()),
    }
}

/// Returns one setting, or None if it was never set.
#[tauri::command(async)]
pub fn setting_get(app: AppHandle, key: String) -> Result<Option<String>, String> {
    let _guard = LOCK.lock().map_err(|e| e.to_string())?;
    let all = read_all(&settings_path(&app)?)?;
    Ok(all.get(&key).and_then(Value::as_str).map(str::to_owned))
}

/// Stores one setting (the file is rewritten atomically).
#[tauri::command(async)]
pub fn setting_set(app: AppHandle, key: String, value: String) -> Result<(), String> {
    if key.is_empty() || key.len() > MAX_KEY || value.len() > MAX_VALUE {
        return Err("setting key or value is too long".into());
    }
    let _guard = LOCK.lock().map_err(|e| e.to_string())?;
    let path = settings_path(&app)?;
    let mut all = read_all(&path)?;
    all.insert(key, Value::String(value));
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    let tmp = path.with_extension("json.tmp");
    let text = serde_json::to_string_pretty(&all).map_err(|e| e.to_string())?;
    fs::write(&tmp, text).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &path).map_err(|e| e.to_string())
}
