import type { CSSProperties } from "react";
import { themes } from "../lib/palette";
import { MONTHS, expandByKey, listSort, todayKey } from "../lib/dates";
import { dowLetters, monthCells } from "../lib/monthGrid";
import { useStore } from "../state/store";
import { EventModal } from "./EventModal";
import { NotifBanner } from "./NotifBanner";
import { GoogleAuthChip, SettingsPopover } from "./SettingsPopover";
import { ItemRow } from "./ItemRow";

/** Style "2a" — compact 404px stacked layout with tiny chips per day. */
export function Style2a() {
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

  const todayItems = (byKey[tk] || []).slice().sort(listSort);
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
        color: t.fg, position: "relative",
        display: "flex", flexDirection: "column",
        ["--bg" as string]: t.bg, ["--card" as string]: t.card,
        ["--acc" as string]: acc, ["--accsoft" as string]: t.accSoft,
        ["--fg" as string]: t.fg,
      }}
    >
      <NotifBanner t={t} />
      <EventModal t={t} />

      {/* clock header (drag region) */}
      <div
        data-tauri-drag-region
        style={{
          display: "flex", alignItems: "flex-start",
          justifyContent: "space-between", padding: "16px 16px 6px", flex: "none",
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
              color: t.mut, fontSize: 10, fontWeight: 600, padding: "4px 9px",
              borderRadius: 99, cursor: "pointer",
            }}>
            {settings.dark ? "Light" : "Dark"}
          </button>
          <SettingsPopover t={t} />
        </div>
      </div>

      {/* month row */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "6px 14px 4px", flex: "none",
      }}>
        <div style={{
          fontSize: 12.5, fontWeight: 600, color: t.fg, paddingLeft: 4,
        }}>{MONTHS[ui.m]} {ui.y}</div>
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

      {/* dow letters */}
      <div style={{
        display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 3,
        padding: "2px 14px 0", flex: "none",
      }}>
        {dows.map((w, i) => (
          <div key={i} style={{
            textAlign: "center", fontSize: 9.5, fontWeight: 600,
            color: t.faint, padding: "3px 0", letterSpacing: "0.04em",
          }}>{w}</div>
        ))}
      </div>

      {/* grid with tiny chips */}
      <div style={{
        display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 3,
        padding: "0 14px 10px", flex: "none",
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

      {/* Today dropdown */}
      <div style={{
        borderTop: `1px solid ${t.line}`, flex: 1, minHeight: 0,
        display: "flex", flexDirection: "column",
      }}>
        <button
          className="hv-card"
          onClick={() => setUI({ open: !ui.open })}
          style={{
            width: "100%", display: "flex", alignItems: "center",
            justifyContent: "space-between", padding: "11px 16px",
            background: "transparent", border: "none", cursor: "pointer",
            flex: "none",
          }}
        >
          <span style={{ fontSize: 12, fontWeight: 600, color: t.fg }}>Today</span>
          <span style={{
            display: "flex", alignItems: "center", gap: 8,
            fontSize: 10.5, color: t.mut,
          }}>
            {todayItems.length} {todayItems.length === 1 ? "item" : "items"}
            <span style={{ color: t.faint }}>{ui.open ? "▾" : "▴"}</span>
          </span>
        </button>
        {ui.open && (
          <div style={{
            padding: "0 12px 12px", display: "flex", flexDirection: "column",
            gap: 6, flex: 1, minHeight: 0, overflowY: "auto",
          }}>
            {todayItems.map((it) => (
              <ItemRow key={it.id} it={it} t={t} bg={t.card} compact />
            ))}
            {todayItems.length === 0 && (
              <div style={{
                fontSize: 11.5, color: t.faint, textAlign: "center",
                padding: "10px 0 4px",
              }}>Nothing scheduled today</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
