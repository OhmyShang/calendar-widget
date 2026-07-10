use std::fs;
use std::path::PathBuf;
use tauri::Manager;

fn data_file(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("no app data dir: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("data.json"))
}

/// Returns the persisted app data as a JSON string, or "null" on first run.
#[tauri::command]
pub fn load_data(app: tauri::AppHandle) -> Result<String, String> {
    let path = data_file(&app)?;
    match fs::read_to_string(&path) {
        Ok(s) => Ok(s),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok("null".into()),
        Err(e) => Err(e.to_string()),
    }
}

/// Atomically persists the app data JSON (write temp file, then rename).
#[tauri::command]
pub fn save_data(app: tauri::AppHandle, json: String) -> Result<(), String> {
    let path = data_file(&app)?;
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, json.as_bytes()).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &path).map_err(|e| e.to_string())
}

/// Appends a timestamped line to widget.log next to data.json — the frontend
/// uses this to surface sync/auth errors in release builds.
#[tauri::command]
pub fn log_line(app: tauri::AppHandle, line: String) -> Result<(), String> {
    use std::io::Write;
    let path = data_file(&app)?.with_file_name("widget.log");
    let mut f = fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(path)
        .map_err(|e| e.to_string())?;
    let ts = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    writeln!(f, "[{ts}] {line}").map_err(|e| e.to_string())
}
