//! Minimal OAuth2 loopback listener for the Google PKCE desktop flow.
//!
//! The frontend builds the authorization URL (client id, scopes, PKCE
//! challenge, state) and passes it here *without* a redirect_uri. We bind an
//! ephemeral 127.0.0.1 port, append the redirect_uri, open the system
//! browser, and block (on a worker thread) until Google redirects back with
//! `?code=...`.

use serde::Serialize;
use std::io::{BufRead, BufReader, Write};
use std::net::TcpListener;
use std::time::Duration;
use tauri_plugin_opener::OpenerExt;

#[derive(Serialize)]
pub struct OAuthResult {
    pub code: String,
    pub state: String,
    pub redirect_uri: String,
}

const LANDING: &str = "<html><body style=\"font-family:sans-serif;background:#FCF9F5;color:#2B241E;\
display:flex;align-items:center;justify-content:center;height:100vh;margin:0\">\
<div style=\"text-align:center\"><h2>Calendar Widget is connected \u{2713}</h2>\
<p>You can close this tab and return to the widget.</p></div></body></html>";

#[tauri::command]
pub async fn oauth_authorize(app: tauri::AppHandle, auth_url: String) -> Result<OAuthResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| e.to_string())?;
        let port = listener.local_addr().map_err(|e| e.to_string())?.port();
        let redirect_uri = format!("http://127.0.0.1:{port}");

        let full_url = format!(
            "{auth_url}&redirect_uri={}",
            urlencode(&redirect_uri)
        );
        app.opener()
            .open_url(&full_url, None::<&str>)
            .map_err(|e| format!("failed to open browser: {e}"))?;

        listener
            .set_nonblocking(false)
            .map_err(|e| e.to_string())?;

        // Give the user 5 minutes to finish the consent screen.
        let deadline = std::time::Instant::now() + Duration::from_secs(300);
        for stream in listener.incoming() {
            if std::time::Instant::now() > deadline {
                return Err("authorization timed out".into());
            }
            let mut stream = stream.map_err(|e| e.to_string())?;
            stream
                .set_read_timeout(Some(Duration::from_secs(10)))
                .ok();
            let mut reader = BufReader::new(stream.try_clone().map_err(|e| e.to_string())?);
            let mut request_line = String::new();
            if reader.read_line(&mut request_line).is_err() {
                continue;
            }
            // e.g. "GET /?state=..&code=.. HTTP/1.1" — ignore favicon etc.
            let path = request_line.split_whitespace().nth(1).unwrap_or("");
            if !path.starts_with("/?") {
                let _ = stream.write_all(b"HTTP/1.1 404 Not Found\r\n\r\n");
                continue;
            }
            let query = &path[2..];
            let mut code = None;
            let mut state = None;
            let mut error = None;
            for pair in query.split('&') {
                let mut kv = pair.splitn(2, '=');
                match (kv.next(), kv.next()) {
                    (Some("code"), Some(v)) => code = Some(urldecode(v)),
                    (Some("state"), Some(v)) => state = Some(urldecode(v)),
                    (Some("error"), Some(v)) => error = Some(urldecode(v)),
                    _ => {}
                }
            }
            let _ = stream.write_all(
                format!(
                    "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                    LANDING.len(),
                    LANDING
                )
                .as_bytes(),
            );
            if let Some(err) = error {
                return Err(format!("authorization denied: {err}"));
            }
            if let Some(code) = code {
                return Ok(OAuthResult {
                    code,
                    state: state.unwrap_or_default(),
                    redirect_uri,
                });
            }
        }
        Err("listener closed unexpectedly".into())
    })
    .await
    .map_err(|e| e.to_string())?
}

fn urlencode(s: &str) -> String {
    let mut out = String::new();
    for b in s.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(b as char)
            }
            _ => out.push_str(&format!("%{b:02X}")),
        }
    }
    out
}

fn urldecode(s: &str) -> String {
    let bytes = s.as_bytes();
    let mut out = Vec::new();
    let mut i = 0;
    while i < bytes.len() {
        match bytes[i] {
            b'%' if i + 2 < bytes.len() => {
                if let Ok(v) = u8::from_str_radix(&s[i + 1..i + 3], 16) {
                    out.push(v);
                    i += 3;
                    continue;
                }
                out.push(bytes[i]);
                i += 1;
            }
            b'+' => {
                out.push(b' ');
                i += 1;
            }
            b => {
                out.push(b);
                i += 1;
            }
        }
    }
    String::from_utf8_lossy(&out).into_owned()
}
