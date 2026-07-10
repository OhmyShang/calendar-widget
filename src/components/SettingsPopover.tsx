import type { CSSProperties } from "react";
import type { Theme } from "../lib/palette";
import { useStore } from "../state/store";
import type { StyleId } from "../types";
import { disconnect } from "../sync/googleAuth";
import { useConnectGoogle } from "../sync/useConnectGoogle";
import { effectiveClientSecret } from "../sync/config";

const STYLES: { id: StyleId; label: string; desc: string }[] = [
  { id: "3a", label: "3a · Pastel", desc: "Full calendar, Month/Week/Day" },
  { id: "2a", label: "2a · Compact", desc: "Stacked, tiny chips" },
  { id: "2b", label: "2b · Split", desc: "Calendar + Today panel" },
];

export function SyncDot({ t }: { t: Theme }) {
  const { syncStatus, syncMeta } = useStore();
  if (!syncMeta.connected) return null;
  const color =
    syncStatus === "synced" ? "#7BA05B"
    : syncStatus === "syncing" ? "#D2A23C"
    : "#C96B85";
  const label =
    syncStatus === "synced" ? "synced"
    : syncStatus === "syncing" ? "syncing"
    : "offline";
  return (
    <span title={`Google Calendar: ${label}`} style={{
      display: "inline-flex", alignItems: "center", gap: 4,
      fontSize: 9.5, fontWeight: 800, color: t.mut, flex: "none",
    }}>
      <span style={{
        width: 7, height: 7, borderRadius: "50%", background: color,
        animation: syncStatus === "syncing" ? "cw-pulse 1.2s ease infinite" : "none",
      }} />
      {label}
    </span>
  );
}

/**
 * Header chip: "Sign in" button when disconnected, live sync dot once
 * connected. One click runs the whole Google login + first sync.
 */
export function GoogleAuthChip({ t }: { t: Theme }) {
  const { syncMeta, settings, setUI } = useStore();
  const { connectNow, busy, error } = useConnectGoogle();
  if (syncMeta.connected) return <SyncDot t={t} />;
  // Without a client secret the token exchange can't succeed — send the
  // user to settings where the field lives instead of failing silently.
  const needSecret = !effectiveClientSecret(settings);
  return (
    <button
      onClick={needSecret ? () => setUI({ settingsOpen: true }) : connectNow}
      disabled={busy}
      title={error || "Sign in with Google to sync your calendar"}
      style={{
        display: "inline-flex", alignItems: "center", gap: 5,
        border: `1px solid ${error ? "#C24A3A" : t.line}`,
        background: "transparent",
        color: error ? "#C24A3A" : t.mut,
        fontSize: 10, fontWeight: 800, fontFamily: "inherit",
        padding: "5px 10px", borderRadius: 99,
        cursor: busy ? "wait" : "pointer", opacity: busy ? 0.6 : 1,
        flex: "none",
      }}
    >
      <span style={{ color: t.acc, fontWeight: 900 }}>G</span>
      {busy ? "Signing in…" : error ? "Retry sign-in" : "Sign in"}
    </button>
  );
}

/** Gear button + popover: style switcher, widget behavior, Google sync. */
export function SettingsPopover({ t }: { t: Theme }) {
  const store = useStore();
  const { ui, setUI, settings, updateSettings, syncMeta, setSyncMeta, setSyncStatus } = store;
  const { connectNow, busy, error } = useConnectGoogle();

  const rowSt: CSSProperties = {
    display: "flex", alignItems: "center", justifyContent: "space-between",
    gap: 10, fontSize: 12, fontWeight: 700, color: t.fg,
  };
  const toggleSt = (on: boolean): CSSProperties => ({
    width: 34, height: 20, borderRadius: 99, border: "none",
    background: on ? t.acc : t.faint, cursor: "pointer",
    position: "relative", padding: 0, flex: "none",
    transition: "background .15s ease",
  });
  const knobSt = (on: boolean): CSSProperties => ({
    position: "absolute", top: 2, left: on ? 16 : 2, width: 16, height: 16,
    borderRadius: "50%", background: "#FFF", transition: "left .15s ease",
    boxShadow: "0 1px 3px rgba(0,0,0,0.25)",
  });

  const Toggle = ({ on, set }: { on: boolean; set: (v: boolean) => void }) => (
    <button onClick={() => set(!on)} style={toggleSt(on)}>
      <span style={knobSt(on)} />
    </button>
  );

  const doDisconnect = async () => {
    await disconnect();
    setSyncMeta({
      connected: false, email: undefined,
      eventsSyncToken: undefined, tasksUpdatedMin: undefined,
    });
    setSyncStatus("disconnected");
  };

  return (
    <>
      <button
        onClick={() => setUI({ settingsOpen: !ui.settingsOpen })}
        title="Settings"
        style={{
          width: 32, height: 32, border: `1px solid ${t.line}`,
          borderRadius: 12, background: ui.settingsOpen ? t.card : "transparent",
          color: t.mut, cursor: "pointer", fontSize: 14, lineHeight: 1, padding: 0,
        }}
      >⚙</button>
      {ui.settingsOpen && (
        <div style={{
          position: "absolute", top: 54, right: 14, zIndex: 30, width: 268,
          background: t.bg, border: `1px solid ${t.line}`, borderRadius: 16,
          boxShadow: "0 18px 44px rgba(30,18,8,0.30)",
          padding: 14, display: "flex", flexDirection: "column", gap: 12,
        }}>
          <div style={{
            fontSize: 10.5, fontWeight: 800, letterSpacing: "0.08em",
            color: t.mut, textTransform: "uppercase",
          }}>Widget style</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {STYLES.map((s) => (
              <button
                key={s.id}
                onClick={() => updateSettings({ style: s.id })}
                style={{
                  display: "flex", alignItems: "baseline", gap: 8,
                  width: "100%", textAlign: "left", padding: "8px 10px",
                  border: "none", borderRadius: 10, cursor: "pointer",
                  fontFamily: "inherit",
                  background: settings.style === s.id ? t.accSoft : "transparent",
                  color: settings.style === s.id ? t.acc : t.fg,
                }}
              >
                <span style={{ fontSize: 12, fontWeight: 800, flex: "none" }}>{s.label}</span>
                <span style={{ fontSize: 10.5, fontWeight: 600, color: t.mut }}>{s.desc}</span>
              </button>
            ))}
          </div>

          <div style={{ borderTop: `1px solid ${t.line}` }} />
          <div style={rowSt}>
            Always on top
            <Toggle on={settings.alwaysOnTop} set={(v) => updateSettings({ alwaysOnTop: v })} />
          </div>
          <div style={rowSt}>
            Start with Windows
            <Toggle on={settings.autostart} set={(v) => updateSettings({ autostart: v })} />
          </div>
          <div style={rowSt}>
            Week starts Monday
            <Toggle
              on={settings.weekStart === "mon"}
              set={(v) => updateSettings({ weekStart: v ? "mon" : "sun" })}
            />
          </div>
          <div style={rowSt}>
            12-hour clock
            <Toggle on={settings.hour12} set={(v) => updateSettings({ hour12: v })} />
          </div>

          <div style={{ borderTop: `1px solid ${t.line}` }} />
          <div style={{
            fontSize: 10.5, fontWeight: 800, letterSpacing: "0.08em",
            color: t.mut, textTransform: "uppercase",
            display: "flex", justifyContent: "space-between", alignItems: "center",
          }}>
            Google Calendar <SyncDot t={t} />
          </div>
          {syncMeta.connected ? (
            <>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: t.fg,
                overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {syncMeta.email ?? "connected"}
              </div>
              <button onClick={doDisconnect} style={{
                border: `1px solid ${t.line}`, background: "transparent",
                color: t.mut, fontSize: 11.5, fontWeight: 800,
                fontFamily: "inherit", padding: "7px 12px", borderRadius: 10,
                cursor: "pointer",
              }}>Disconnect</button>
            </>
          ) : (
            <>
              {!effectiveClientSecret(settings) && (
                <>
                  <input
                    type="password"
                    value={settings.googleClientSecret}
                    onChange={(e) => updateSettings({ googleClientSecret: e.target.value })}
                    placeholder="Client secret (GOCSPX-…)"
                    style={{
                      border: `1px solid ${t.line}`, background: t.card,
                      color: t.fg, fontSize: 10.5, fontWeight: 600,
                      fontFamily: "inherit", padding: "7px 9px", borderRadius: 9,
                      width: "100%", boxSizing: "border-box", outline: "none",
                    }}
                  />
                  <div style={{ fontSize: 10, fontWeight: 600, color: t.mut, lineHeight: 1.4 }}>
                    Google requires the Desktop-app client secret: Cloud Console →
                    APIs &amp; Services → Credentials → open your OAuth client →
                    copy <b>Client secret</b>.
                  </div>
                </>
              )}
              <button
                onClick={connectNow}
                disabled={busy || !effectiveClientSecret(settings)}
                style={{
                  border: "none", background: t.acc, color: "#FFF",
                  fontSize: 11.5, fontWeight: 800, fontFamily: "inherit",
                  padding: "8px 12px", borderRadius: 10,
                  cursor: busy ? "wait" : "pointer",
                  opacity: busy || !effectiveClientSecret(settings) ? 0.6 : 1,
                }}
              >{busy ? "Waiting for Google…" : "Sign in with Google"}</button>
              <div style={{ fontSize: 10, fontWeight: 600, color: t.mut, lineHeight: 1.4 }}>
                Opens your browser to log in with your Google account.
                Events &amp; tasks then sync automatically.
              </div>
            </>
          )}
          {error && (
            <div style={{ fontSize: 10.5, fontWeight: 700, color: "#C24A3A" }}>{error}</div>
          )}
        </div>
      )}
    </>
  );
}
