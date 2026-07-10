# Calendar Widget

A warm-pastel desktop calendar widget for Windows, built with **Tauri 2**
(Rust shell) + **React / TypeScript** (vanilla Vite frontend). Faithful port
of the `Calendar Widget Options` reference design.

![Calendar widget screenshot](docs/screenshot.png)

## Features

- **Three switchable styles** (settings ⚙ → Widget style), persisted:
  - **3a** (default) — 720px pastel calendar, Nunito font, Month / Week / Day
    views, colored event chips with times, collapsible **Today** dropdown.
  - **2a** — compact 404px stacked layout with tiny chips per day.
  - **2b** — 672×470 split: calendar left, Today list right with an
    **All / Events / Tasks** filter pinned to the bottom.
- **Events & tasks** — tasks have tickable checkboxes with strikethrough;
  events show a colored dot + time range (Google Calendar style).
- **Google-style editor modal** — click any day to add; click a chip or a
  list row's ✎ to edit. Title, Event/Task toggle, date, start–end times,
  All-day, repeat (daily/weekly/monthly), location, description, 6 color
  dots, Delete / Cancel / Save.
- **Recurring items** expand onto every matching day.
- **Reminders** — 10 minutes before a timed event: in-widget banner with
  **Snooze 5m / Dismiss** + a native Windows notification.
- **Widget window** — frameless, rounded, draggable by header, resizable,
  optional always-on-top, remembers position/size between launches.
- **System tray** — left-click toggles the widget; right-click menu has
  *Show / Hide widget* and *Quit*. Closing the window hides it to the tray.
- **Autostart** — "Start with Windows" toggle (launches minimized to tray).
- **Light / Dark** theme, warm orange accent `#E8823E`, 6-color event palette.
- **Google Calendar + Tasks two-way sync** — one-click **Sign in** button in
  the header (OAuth2 PKCE desktop flow in your browser; the app never sees
  your password). Refresh token in Windows Credential Manager, so it
  reconnects automatically on every launch. Incremental sync
  (`syncToken` / `updatedMin`) every 60 s, last-write-wins conflicts,
  offline queue, sync-status dot in the header. A default OAuth Client ID is
  built in (`src/sync/config.ts`); to use your own see
  [GOOGLE_SETUP.md](GOOGLE_SETUP.md).

Local data lives in
`%APPDATA%\com.supakorn.calendar-widget\data.json`.

## Prerequisites (Windows)

| Tool | Install |
|------|---------|
| Node.js ≥ 20 | `winget install OpenJS.NodeJS.LTS` |
| Rust (MSVC) | `winget install Rustlang.Rustup` |
| VS Build Tools + "Desktop development with C++" | `winget install Microsoft.VisualStudio.2022.BuildTools` then add the **C++ workload** in the Visual Studio Installer |
| WebView2 | preinstalled on Windows 10/11 |

## Development

```powershell
cd calendar-widget
npm install
npm run tauri dev     # hot-reload dev build
```

> Tip: `npm run dev` alone opens the UI in a normal browser
> (localStorage persistence, no tray/window features) — handy for UI work.

## Release build

```powershell
npm run tauri build
```

Outputs:

- Portable exe: `src-tauri\target\release\calendar-widget.exe`
- NSIS installer: `src-tauri\target\release\bundle\nsis\Calendar Widget_0.1.0_x64-setup.exe`

## Project layout

```
calendar-widget/
├─ src/                     # React frontend
│  ├─ components/           # Style3a / Style2a / Style2b, modal, banner, settings
│  ├─ lib/                  # dates, palette, month grid, Tauri bridge
│  ├─ state/store.tsx       # app state + persistence
│  └─ sync/                 # Google OAuth (PKCE), API, sync engine
├─ src-tauri/
│  ├─ src/lib.rs            # app wiring, plugins
│  ├─ src/tray.rs           # system tray
│  ├─ src/storage.rs        # data.json load/save
│  ├─ src/secrets.rs        # keychain (Credential Manager)
│  └─ src/oauth.rs          # OAuth loopback listener
└─ public/fonts/            # bundled Nunito subsets
```

## Notes

- The window is transparent + frameless; the 18 px padding around the widget
  hosts its drop shadow. Drag it by the header, resize from any edge.
- Position/size restore is handled by `tauri-plugin-window-state`.
- A second app launch just shows the existing widget
  (`tauri-plugin-single-instance`).
