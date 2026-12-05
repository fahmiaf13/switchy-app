//! Switchy backend: a thin layer between the web UI and the keyboard.
//!
//! - `hid`: raw HID transport to the keyboard
//! - `backup`: Save/Open dialogs for backup files
//! - `definitions`: keyboard definition files in the app data folder
//! - `settings`: small app settings (e.g. language) in the app data folder
//! - `window`: main window sizing and the splash screen
//!
//! App updates use the official updater plugin (checks the latest GitHub
//! release, verifies its signature, installs) and the process plugin (restart).

mod backup;
mod definitions;
mod hid;
mod settings;
mod window;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .manage(hid::HidState::default())
        .setup(|app| {
            window::setup(app);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            window::close_splashscreen,
            hid::list_devices,
            hid::connect,
            hid::disconnect,
            hid::hid_send,
            definitions::definition_load,
            definitions::definition_save,
            definitions::definition_forget,
            definitions::definition_builtin,
            settings::setting_get,
            settings::setting_set,
            backup::backup_save,
            backup::backup_open
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
