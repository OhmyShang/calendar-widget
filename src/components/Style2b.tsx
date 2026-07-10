import type { CSSProperties } from "react";
import { themes } from "../lib/palette";
import { MONTHS, expandByKey, listSort, todayKey } from "../lib/dates";
import { dowLetters, monthCells } from "../lib/monthGrid";
import { useStore } from "../state/store";
import type { Filter } from "../types";
import { EventModal } from "./EventModal";
import { NotifBanner } from "./NotifBanner";
import { GoogleAuthChip, SettingsPopover } from "./SettingsPopover";
import { ItemRow } from "./ItemRow";

const FILTERS: [Filter, string][] = [
  ["all", "All"],
  ["events", "Events"],
  ["tasks", "Tasks"],
];

/** Style "2b" — 672×470 split layout: calendar left, Today list + filter right. */
export function Style2b() {
  const {
    items, ui, setUI, settings, updateSettings, now,
    openBlankForm, shiftMonth, goToday,
  } = useStore();
  const t = themes(settings.accent)[settings.dark ? "dark" : "light"];
  const acc = t.acc;
  const tk = todayKey();
  const byKey = expandByKey(items, ui.y, ui.m);
  const cells = monthCells(byKey, ui.y, ui.m, ui.sel, settings.weekStart);
  const dows = dowLetters(settings.weekStart);

  const todayAll = (byKey[tk] || []).slice().sort(listSort);
  const shown = todayAll.filter(
    (it) =>
      ui.filter === "all" ||
      (ui.filter === "events" ? it.type === "event" : it.type === "task")
  );
  const filterLabel = FILTERS.find(([f]) => f === ui.filter)?.[1] ?? "All";

  const clock = now.toLocaleTimeString("en-US", {
    hour: "numeric", minute: "2-digit", hour12: settings.hour12,
  });
  const dateLine = now.toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric",
  });

  const smallNav: CSSProperties = {
    width: 26, height: 26, border: "none", borderRadius: 8,
    background: t.card, color: t.fg, cursor: "pointer",
    fontSize: 13, lineHeight: 1, padding: 0,
  };

  return (
    <div
      style={{
        width: "100%", height: "100%", background: t.bg, borderRadius: 18,
        boxShadow: "0 10px 30px rgba(40,28,16,0.14)", overflow: "hidden",
        color: t.fg, display: "grid", gridTemplateColumns: "1fr 226px",
        position: "relative",
        ["--bg" as string]: t.bg, ["--card" as string]: t.card,
        ["--acc" as string]: acc, ["--accsoft" as string]: t.accSoft,
        ["--fg" as string]: t.fg,
      }}
    >
      <NotifBanner t={t} />
      <EventModal t={t} />

      {/* left: calendar */}
      <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
        <div
          data-tauri-drag-region
          style={{
            display: "flex", alignItems: "flex-start",
            justifyContent: "space-between", padding: "16px 14px 6px 18px",
          }}
        >
          <div data-tauri-drag-region>
            <div data-tauri-drag-region style={{
              fontSize: 23, fontWeight: 600, lineHeight: 1.05, color: t.fg,
            }}>{clock}</div>
            <div data-tauri-drag-region style={{ fontSize: 11.5, color: t.mut, marginTop: 2 }}>
              {dateLine}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <GoogleAuthChip t={t} />
            <button className="hv-card" onClick={() => updateSettings({ dark: !settings.dark })}
              style={{
                border: `1px solid ${t.line}`, background: "transparent",
                color: t.mut, fontSize: 10, fontWeight: 600,
                padding: "4px 9px", borderRadius: 99, cursor: "pointer",
              }}>
              {settings.dark ? "Light" : "Dark"}
            </button>
            <SettingsPopover t={t} />
          </div>
        </div>
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "6px 14px 4px 18px",
        }}>
          <div style={{ fontSize: 12.5, fontWeight: 600, color: t.fg }}>
            {MONTHS[ui.m]} {ui.y}
          </div>
          <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
            <button className="hv-accsoft" onClick={goToday} style={{
              border: "none", background: "transparent", color: acc,
              fontSize: 10, fontWeight: 600, padding: "4px 6px",
              borderRadius: 7, cursor: "pointer",
            }}>Today</button>
            <button onClick={() => shiftMonth(-1)} style={smallNav}>‹</button>
            <button onClick={() => shiftMonth(1)} style={smallNav}>›</button>
          </div>
        </div>
        <div style={{
          display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 3,
          padding: "4px 14px 0 18px",
        }}>
          {dows.map((w, i) => (
            <div key={i} style={{
              textAlign: "center", fontSize: 9.5, fontWeight: 600,
              color: t.faint, padding: "3px 0", letterSpacing: "0.04em",
            }}>{w}</div>
          ))}
        </div>
        <div style={{
          display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 3,
          padding: "0 14px 14px 18px", alignContent: "start", flex: 1,
          overflowY: "auto", minHeight: 0,
        }}>
          {cells.map((c) => {
            const maxChips = c.items.length > 2 ? 1 : 2;
            return (
              <button
                key={c.key}
                onClick={() => openBlankForm(c.key)}
                style={{
                  position: "relative", height: 52, border: "none",
                  borderRadius: 8, cursor: "pointer", fontFamily: "inherit",
                  display: "flex", flexDirection: "column",
                  alignItems: "stretch", justifyContent: "flex-start",
                  gap: 2, padding: 3, background: "transparent",
                  overflow: "hidden",
                }}
              >
                <span style={{
                  fontSize: 10, fontWeight: c.today ? 700 : 500,
                  color: c.today ? "#FFF" : c.selected ? acc : c.inMonth ? t.fg : t.faint,
                  width: 16, height: 16, borderRadius: "50%",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  background: c.today ? acc : "transparent",
                  lineHeight: 1, flex: "none", margin: "0 0 1px",
                }}>{c.d}</span>
                {c.items.slice(0, maxChips).map((it, j) => (
                  <span key={it.id + j} style={{
                    fontSize: 8.5, fontWeight: 600, lineHeight: 1.35,
                    color: it.type === "task" ? acc : "#FFF",
                    background: it.type === "task" ? t.accSoft : acc,
                    borderRadius: 4, padding: "1.5px 4px",
                    whiteSpace: "nowrap", overflow: "hidden",
                    textOverflow: "ellipsis", textAlign: "left",
                    textDecoration: it.done ? "line-through" : "none",
                    opacity: it.done ? 0.55 : 1, flex: "none",
                  }}>{it.title}</span>
                ))}
                {c.items.length > maxChips && (
                  <span style={{
                    fontSize: 8, fontWeight: 600, color: t.mut,
                    textAlign: "left", padding: "0 3px", lineHeight: 1,
                  }}>+{c.items.length - maxChips} more</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* right: Today panel with filter */}
      <div style={{
        background: t.card, display: "flex", flexDirection: "column",
        minHeight: 0,
      }}>
        <div data-tauri-drag-region style={{
          display: "flex", alignItems: "baseline",
          justifyContent: "space-between", padding: "16px 14px 8px",
        }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: t.fg }}>Today</span>
          <span style={{ fontSize: 10.5, color: t.mut }}>
            {shown.length} {shown.length === 1 ? "item" : "items"}
          </span>
        </div>
        <div style={{
          flex: 1, overflowY: "auto", padding: "0 10px",
          display: "flex", flexDirection: "column", gap: 5, minHeight: 0,
        }}>
          {shown.map((it) => (
            <ItemRow key={it.id} it={it} t={t} bg={t.bg} compact />
          ))}
          {shown.length === 0 && (
            <div style={{
              fontSize: 11.5, color: t.faint, textAlign: "center",
              padding: "10px 0 4px",
            }}>Nothing scheduled today</div>
          )}
        </div>
        {/* filter dropdown pinned to the bottom */}
        <div style={{
          position: "relative", borderTop: `1px solid ${t.line}`, flex: "none",
        }}>
          {ui.ddOpen && (
            <div style={{
              position: "absolute", bottom: 44, left: 10, right: 10,
              background: t.bg, border: `1px solid ${t.line}`,
              borderRadius: 11, boxShadow: "0 10px 26px rgba(30,20,10,0.22)",
              padding: 4, zIndex: 5, display: "flex",
              flexDirection: "column", gap: 2,
            }}>
              {FILTERS.map(([f, label]) => (
                <button
                  key={f}
                  onClick={() => setUI({ filter: f, ddOpen: false })}
                  style={{
                    display: "block", width: "100%", padding: "8px 10px",
                    border: "none", borderRadius: 8,
                    background: ui.filter === f ? t.accSoft : "transparent",
                    color: ui.filter === f ? acc : t.fg,
                    fontSize: 11.5, fontWeight: ui.filter === f ? 600 : 400,
                    cursor: "pointer", fontFamily: "inherit", textAlign: "left",
                  }}
                >{label}</button>
              ))}
            </div>
          )}
          <button
            className="hv-bg"
            onClick={() => setUI({ ddOpen: !ui.ddOpen })}
            style={{
              width: "100%", display: "flex", alignItems: "center",
              justifyContent: "space-between", padding: "11px 14px",
              background: "transparent", border: "none", cursor: "pointer",
            }}
          >
            <span style={{ fontSize: 11, fontWeight: 600, color: t.mut }}>
              Show: <span style={{ color: t.fg }}>{filterLabel}</span>
            </span>
            <span style={{ fontSize: 10, color: t.faint }}>
              {ui.ddOpen ? "▾" : "▴"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
