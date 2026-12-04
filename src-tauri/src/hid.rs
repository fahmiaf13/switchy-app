//! Raw HID transport for VIA-compatible (QMK) keyboards.
//!
//! VIA talks to keyboards over the Raw HID interface (usage page 0xFF60,
//! usage 0x61) using fixed 32-byte reports.

use hidapi::{HidApi, HidDevice};
use serde::Serialize;
use std::ffi::CString;
use std::sync::Mutex;

pub const VIA_USAGE_PAGE: u16 = 0xFF60;
pub const VIA_USAGE: u16 = 0x61;
pub const REPORT_SIZE: usize = 32;
const READ_TIMEOUT_MS: i32 = 1000;

#[derive(Default)]
pub struct HidState {
    api: Mutex<Option<HidApi>>,
    device: Mutex<Option<HidDevice>>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceInfo {
    path: String,
    vendor_id: u16,
    product_id: u16,
    product_name: String,
    manufacturer: String,
}

fn with_api<T>(state: &HidState, f: impl FnOnce(&mut HidApi) -> Result<T, String>) -> Result<T, String> {
    let mut guard = state.api.lock().map_err(|e| e.to_string())?;
    if guard.is_none() {
        *guard = Some(HidApi::new().map_err(|e| e.to_string())?);
    }
    f(guard.as_mut().unwrap())
}

#[tauri::command]
pub fn list_devices(state: tauri::State<HidState>) -> Result<Vec<DeviceInfo>, String> {
    with_api(&state, |api| {
        api.refresh_devices().map_err(|e| e.to_string())?;
        Ok(api
            .device_list()
            .filter(|d| d.usage_page() == VIA_USAGE_PAGE && d.usage() == VIA_USAGE)
            .map(|d| DeviceInfo {
                path: d.path().to_string_lossy().into_owned(),
                vendor_id: d.vendor_id(),
                product_id: d.product_id(),
                product_name: d.product_string().unwrap_or("Unknown keyboard").to_string(),
                manufacturer: d.manufacturer_string().unwrap_or("").to_string(),
            })
            .collect())
    })
}

#[tauri::command]
pub fn connect(state: tauri::State<HidState>, path: String) -> Result<(), String> {
    let device = with_api(&state, |api| {
        let c_path = CString::new(path).map_err(|e| e.to_string())?;
        api.open_path(&c_path).map_err(|e| e.to_string())
    })?;
    *state.device.lock().map_err(|e| e.to_string())? = Some(device);
    Ok(())
}

#[tauri::command]
pub fn disconnect(state: tauri::State<HidState>) -> Result<(), String> {
    *state.device.lock().map_err(|e| e.to_string())? = None;
    Ok(())
}

/// Sends one VIA command (up to 32 bytes) and returns the 32-byte response.
#[tauri::command]
pub fn via_send(state: tauri::State<HidState>, data: Vec<u8>) -> Result<Vec<u8>, String> {
    if data.is_empty() || data.len() > REPORT_SIZE {
        return Err(format!("command must be 1..={REPORT_SIZE} bytes"));
    }
    let guard = state.device.lock().map_err(|e| e.to_string())?;
    let device = guard.as_ref().ok_or("no keyboard connected")?;

    // Byte 0 is the HID report ID (0 = none), followed by the 32-byte payload.
    let mut report = [0u8; REPORT_SIZE + 1];
    report[1..=data.len()].copy_from_slice(&data);
    device.write(&report).map_err(|e| e.to_string())?;

    let mut buf = [0u8; REPORT_SIZE];
    let n = device
        .read_timeout(&mut buf, READ_TIMEOUT_MS)
        .map_err(|e| e.to_string())?;
    if n == 0 {
        return Err("keyboard did not respond (timeout)".into());
    }
    Ok(buf.to_vec())
}
