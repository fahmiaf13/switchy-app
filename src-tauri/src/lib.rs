mod definitions;
mod hid;
mod settings;

use std::time::Duration;
use tauri::{AppHandle, LogicalSize, Manager, WebviewWindow};

/// Closes the splash screen and shows the main window.
fn finish_splash(app: &AppHandle) -> tauri::Result<()> {
    if let Some(splash) = app.get_webview_window("splashscreen") {
        splash.close()?;
    }
    if let Some(main) = app.get_webview_window("main")
        && !main.is_visible()?
    {
        main.show()?;
        main.set_focus()?;
    }
    Ok(())
}

/// Shrinks the window to the monitor's work area (screen minus taskbar) when the
/// default size does not fit, e.g. on 1366×768 laptops, then centres it.
fn fit_to_work_area(window: &WebviewWindow) -> tauri::Result<()> {
    let Some(monitor) = window.current_monitor()? else {
        return Ok(());
    };
    let scale = monitor.scale_factor();
    let area = monitor.work_area().size.to_logical::<f64>(scale);
    let inner = window.inner_size()?.to_logical::<f64>(scale);
    let outer = window.outer_size()?.to_logical::<f64>(scale);
    // Title bar and borders.
    let chrome_w = (outer.width - inner.width).max(0.0);
    let chrome_h = (outer.height - inner.height).max(0.0);

    let width = inner.width.min(area.width - chrome_w).max(MIN_WIDTH);
    let height = inner.height.min(area.height - chrome_h).max(MIN_HEIGHT);
    if width < inner.width || height < inner.height {
        window.set_size(LogicalSize::new(width, height))?;
        window.center()?;
    }
    Ok(())
}

/// Same as minWidth / minHeight in tauri.conf.json.
const MIN_WIDTH: f64 = 800.0;
const MIN_HEIGHT: f64 = 560.0;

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
            if let Some(main) = app.get_webview_window("main") {
                // Not fatal: worst case the window keeps its default size.
                let _ = fit_to_work_area(&main);
            }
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
            hid::hid_send,
            definitions::definition_load,
            definitions::definition_save,
            definitions::definition_forget,
            settings::setting_get,
            settings::setting_set
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
