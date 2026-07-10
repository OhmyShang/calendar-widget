mod oauth;
mod secrets;
mod storage;
mod tray;

use tauri::{Manager, WindowEvent};
use tauri_plugin_autostart::MacosLauncher;

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            // A second launch just brings the existing widget back.
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.show();
                let _ = win.set_focus();
            }
        }))
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--hidden"]),
        ))
        .invoke_handler(tauri::generate_handler![
            storage::load_data,
            storage::save_data,
            storage::log_line,
            secrets::secret_set,
            secrets::secret_get,
            secrets::secret_delete,
            oauth::oauth_authorize,
            show_main_window,
        ])
        .setup(|app| {
            tray::create_tray(app.handle())?;
            Ok(())
        })
        .on_window_event(|window, event| {
            // Closing the widget hides it to the tray instead of quitting.
            if let WindowEvent::CloseRequested { api, .. } = event {
                let _ = window.hide();
                api.prevent_close();
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running calendar widget");
}

/// Called by the frontend once the UI has hydrated, so the window never
/// flashes unstyled. Launches with `--hidden` (autostart) stay in the tray.
#[tauri::command]
fn show_main_window(app: tauri::AppHandle) {
    let hidden = std::env::args().any(|a| a == "--hidden");
    if hidden {
        return;
    }
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.show();
    }
}
