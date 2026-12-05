//! Backup files: the native Save / Open dialogs plus reading and writing the
//! chosen file. File access only ever happens on a path the user picked in a
//! dialog, so the web UI cannot read or write arbitrary files.

use std::fs;
use tauri::{AppHandle, WebviewWindow};
use tauri_plugin_dialog::DialogExt;

/// Backups are small (a few KB to a few hundred KB); refuse anything absurd.
const MAX_SIZE: usize = 8 * 1024 * 1024;

const FILTER_NAME: &str = "Switchy backup";
const FILTER_EXT: &[&str] = &["json"];

/// Asks where to save the backup and writes it. Returns the file name, or None if cancelled.
#[tauri::command(async)]
pub fn backup_save(app: AppHandle, window: WebviewWindow, json: String, file_name: String) -> Result<Option<String>, String> {
    if json.len() > MAX_SIZE {
        return Err("backup is too large".into());
    }
    let Some(path) = app
        .dialog()
        .file()
        .set_parent(&window)
        .add_filter(FILTER_NAME, FILTER_EXT)
        .set_file_name(&file_name)
        .blocking_save_file()
    else {
        return Ok(None);
    };
    let path = path.into_path().map_err(|e| e.to_string())?;
    fs::write(&path, json).map_err(|e| e.to_string())?;
    Ok(path.file_name().map(|n| n.to_string_lossy().into_owned()))
}

/// Asks for a backup file and returns its contents, or None if cancelled.
#[tauri::command(async)]
pub fn backup_open(app: AppHandle, window: WebviewWindow) -> Result<Option<String>, String> {
    let Some(path) = app
        .dialog()
        .file()
        .set_parent(&window)
        .add_filter(FILTER_NAME, FILTER_EXT)
        .blocking_pick_file()
    else {
        return Ok(None);
    };
    let path = path.into_path().map_err(|e| e.to_string())?;
    let size = fs::metadata(&path).map_err(|e| e.to_string())?.len();
    if size > MAX_SIZE as u64 {
        return Err("file is too large to be a backup".into());
    }
    fs::read_to_string(&path).map(Some).map_err(|e| e.to_string())
}
