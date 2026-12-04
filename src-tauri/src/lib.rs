mod hid;

use std::time::Duration;
use tauri::{AppHandle, Manager};

/// Closes the splash screen and shows the main window.
fn finish_splash(app: &AppHandle) -> tauri::Result<()> {
    if let Some(splash) = app.get_webview_window("splashscreen") {
        splash.close()?;
    }
    if let Some(main) = app.get_webview_window("main") {
        if !main.is_visible()? {
            main.show()?;
            main.set_focus()?;
        }
    }
    Ok(())
}

/// Called by the frontend once it has rendered.
#[tauri::command]
fn close_splashscreen(app: AppHandle) -> Result<(), String> {
    finish_splash(&app).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(hid::HidState::default())
        .setup(|app| {
            // Safety net: never leave the user with only a splash screen
            // if the frontend fails to load.
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                std::thread::sleep(Duration::from_secs(10));
                let h = handle.clone();
                let _ = handle.run_on_main_thread(move || {
                    let _ = finish_splash(&h);
                });
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            close_splashscreen,
            hid::list_devices,
            hid::connect,
            hid::disconnect,
            hid::via_send
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
