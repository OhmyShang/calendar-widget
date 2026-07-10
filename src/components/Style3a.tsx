import type { CSSProperties } from "react";
import type { Item } from "../types";
import { palOf, themes, type Theme } from "../lib/palette";
import {
  MONTHS, expandByKey, listSort, parseKey, shortTime, todayKey,
} from "../lib/dates";
import { dowNames, monthCells, weekDays } from "../lib/monthGrid";
import { useStore } from "../state/store";
import { EventModal } from "./EventModal";
import { NotifBanner } from "./NotifBanner";
import { GoogleAuthChip, SettingsPopover } from "./SettingsPopover";
import { ItemRow } from "./ItemRow";

/** Colored chip with time ("9a") + title; all-day chips are solid. */
function Chip({ it, big }: { it: Item; big: boolean; t: Theme }) {
  const { openEditForm, settings } = useStore();
  const pal = palOf(it.color);
  const allDay = !it.time;
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        openEditForm(it);
      }}
      style={{
        display: "flex", alignItems: "center", gap: 4, borderRadius: 7,
        padding: big ? "5px 8px" : "2px 6px",
        background: allDay ? pal.dot : pal.bg,
        cursor: "pointer", overflow: "hidden", border: "none",
        width: "100%", textAlign: "left", fontFamily: "inherit",
        opacity: it.done ? 0.55 : 1, boxSizing: "border-box", flex: "none",
      }}
    >
      {!allDay && (
        <span style={{
          width: 6, height: 6, borderRadius: "50%",
          background: pal.dot, flex: "none",
        }} />
      )}
      {/* month cells are too small — times only on week-view (big) chips */}
      {big && it.time && (
        <span style={{
          fontSize: 11, fontWeight: 800,
          color: pal.dot, flex: "none",
        }}>{shortTime(it.time, settings.hour12)}</span>
      )}
      <span style={{
        fontSize: big ? 11.5 : 9.5, fontWeight: 700,
        // chip backgrounds are always light pastels, so the title needs a
        // fixed dark ink regardless of the app theme
        color: allDay ? "#FFF" : "#2B241E",
        whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
        textDecoration: it.done ? "line-through" : "none",
      }}>{it.title}</span>
    </button>
  );
}

/** Style "3a" — warm pastel 720px calendar, Nunito, Month/Week/Day. */
export function Style3a() {
  const {
    items, ui, setUI, settings, updateSettings, now,
    openBlankForm, nav, goToday,
  } = useStore();
  const t = themes(settings.accent)[settings.dark ? "dark" : "light"];
  const acc = t.acc;
  const tk = todayKey();
  const byKey = expandByKey(items, ui.y, ui.m);
  const cells = monthCells(byKey, ui.y, ui.m, ui.sel, settings.weekStart);
  const week = weekDays(byKey, ui.sel, settings.weekStart);
  const dows = dowNames(settings.weekStart);

  const selDate = parseKey(ui.sel);
  let headerTitle = `${MONTHS[ui.m]} ${ui.y}`;
  if (ui.view === "week") {
    const ws = parseKey(week[0].key);
    const we = parseKey(week[6].key);
    const f = (d: Date) =>
      d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    headerTitle = `${f(ws)} – ${f(we)}`;
  } else if (ui.view === "day") {
    headerTitle = selDate.toLocaleDateString("en-US", {
      weekday: "long", month: "long", day: "numeric",
    });
  }

  const todayItems = (byKey[tk] || []).slice().sort(listSort);
  const todayCount = todayItems.length;
  const dayItems = (byKey[ui.sel] || []).slice().sort(listSort);

  const clock = now.toLocaleTimeString("en-US", {
    hour: "numeric", minute: "2-digit", hour12: settings.hour12,
  });

  const navBtn: CSSProperties = {
    width: 32, height: 32, border: `1px solid ${t.line}`, borderRadius: 12,
    background: "transparent", color: t.fg, cursor: "pointer",
    fontSize: 14, lineHeight: 1, padding: 0,
  };

  const viewBtn = (id: "month" | "week" | "day"): CSSProperties => ({
    border: "none", borderRadius: 10, padding: "6px 14px",
    fontSize: 11.5, fontWeight: 800, cursor: "pointer", fontFamily: "inherit",
    background: ui.view === id ? t.bg : "transparent",
    color: ui.view === id ? acc : t.mut,
    boxShadow: ui.view === id ? "0 1px 3px rgba(60,40,20,0.12)" : "none",
  });

  return (
    <div
      style={{
        width: "100%", height: "100%", background: t.bg, borderRadius: 22,
        boxShadow: "0 12px 34px rgba(90,55,25,0.16)", overflow: "hidden",
        color: t.fg, fontFamily: "'Nunito','Segoe UI',system-ui,sans-serif",
        position: "relative", display: "flex", flexDirection: "column",
        // hover helpers
        ["--bg" as string]: t.bg, ["--card" as string]: t.card,
        ["--acc" as string]: acc, ["--accsoft" as string]: t.accSoft,
        ["--fg" as string]: t.fg,
      }}
    >
      <NotifBanner t={t} />
      <EventModal t={t} />

      {/* header */}
      <div
        data-tauri-drag-region
        style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          gap: 10, padding: "18px 18px 10px", flexWrap: "wrap", flex: "none",
        }}
      >
        <div data-tauri-drag-region>
          <div data-tauri-drag-region style={{
            fontSize: 25, fontWeight: 900, lineHeight: 1.05, color: t.fg,
          }}>{headerTitle}</div>
          <div data-tauri-drag-region style={{
            fontSize: 11.5, fontWeight: 700, color: t.mut, marginTop: 2,
          }}>
            {todayCount} {todayCount === 1 ? "event today" : "events today"}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
          <GoogleAuthChip t={t} />
          <span style={{ fontSize: 12, fontWeight: 800, color: t.mut, marginRight: 2 }}>
            {clock}
          </span>
          <button className="hv-card" onClick={goToday} style={{
            border: `1px solid ${t.line}`, background: "transparent",
            color: t.fg, fontSize: 11.5, fontWeight: 800, padding: "7px 14px",
            borderRadius: 12, cursor: "pointer", fontFamily: "inherit",
          }}>Today</button>
          <button className="hv-card" onClick={() => nav(-1)} style={navBtn}>‹</button>
          <button className="hv-card" onClick={() => nav(1)} style={navBtn}>›</button>
          <div style={{
            display: "flex", background: t.card, borderRadius: 13,
            padding: 3, gap: 2,
          }}>
            {(["month", "week", "day"] as const).map((v) => (
              <button key={v} onClick={() => setUI({ view: v })} style={viewBtn(v)}>
                {v[0].toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
          <button className="hv-card" onClick={() => updateSettings({ dark: !settings.dark })}
            style={{
              border: `1px solid ${t.line}`, background: "transparent",
              color: t.mut, fontSize: 10, fontWeight: 800, padding: "5px 10px",
              borderRadius: 99, cursor: "pointer", fontFamily: "inherit",
            }}>
            {settings.dark ? "Light" : "Dark"}
          </button>
          <SettingsPopover t={t} />
        </div>
      </div>

      {/* month view */}
      {ui.view === "month" && (
        <div style={{
          flex: 1, minHeight: 0, display: "flex", flexDirection: "column",
          padding: "0 18px 14px",
        }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)" }}>
            {dows.map((w, i) => (
              <div key={i} style={{
                textAlign: "center", fontSize: 10, fontWeight: 800,
                letterSpacing: "0.12em", color: t.mut, padding: "8px 0 6px",
              }}>{w}</div>
            ))}
          </div>
          <div style={{
            flex: 1, minHeight: 0,
            borderTop: `1px solid ${t.line}`, borderLeft: `1px solid ${t.line}`,
            display: "grid", gridTemplateColumns: "repeat(7,1fr)",
            gridAutoRows: "1fr",
          }}>
            {cells.map((c) => {
              const maxChips = c.items.length > 3 ? 2 : 3;
              return (
                <button
                  key={c.key}
                  onClick={() => openBlankForm(c.key)}
                  style={{
                    minHeight: 0, border: "none",
                    borderRight: `1px solid ${t.line}`,
                    borderBottom: `1px solid ${t.line}`, padding: 5,
                    display: "flex", flexDirection: "column",
                    alignItems: "stretch", gap: 3, cursor: "pointer",
                    background: "transparent", boxSizing: "border-box",
                    minWidth: 0, overflow: "hidden",
                    fontFamily: "inherit", textAlign: "left",
                  }}
                >
                  <span style={{
                    width: 22, height: 22, borderRadius: "50%",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 12, fontWeight: 800, flex: "none",
                    color: c.today ? "#FFF" : c.inMonth ? t.fg : t.faint,
                    background: c.today ? acc : "transparent",
                  }}>{c.d}</span>
                  {c.items.slice(0, maxChips).map((it, j) => (
                    <Chip key={it.id + j} it={it} big={false} t={t} />
                  ))}
                  {c.items.length > maxChips && (
                    <span style={{
                      fontSize: 9, fontWeight: 700, color: t.mut, padding: "0 4px",
                    }}>+{c.items.length - maxChips} more</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* week view */}
      {ui.view === "week" && (
        <div style={{
          flex: 1, minHeight: 0, display: "grid",
          gridTemplateColumns: "repeat(7,1fr)", gap: 5,
          padding: "4px 18px 14px", overflowY: "auto",
        }}>
          {week.map((wd) => (
            <button
              key={wd.key}
              onClick={() => openBlankForm(wd.key)}
              style={{
                display: "flex", flexDirection: "column", alignItems: "stretch",
                gap: 4, padding: "8px 4px", borderRadius: 12, border: "none",
                background: wd.today ? t.accSoft : "transparent",
                cursor: "pointer", minHeight: 210, minWidth: 0,
                fontFamily: "inherit",
              }}
            >
              <div style={{
                textAlign: "center", fontSize: 9, fontWeight: 800,
                letterSpacing: "0.08em", color: t.mut,
              }}>{wd.dow}</div>
              <span style={{
                width: 24, height: 24, borderRadius: "50%",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 12.5, fontWeight: 800, alignSelf: "center",
                color: wd.today ? "#FFF" : t.fg,
                background: wd.today ? acc : "transparent", margin: "0 0 2px",
              }}>{wd.d}</span>
              {wd.items.map((it, j) => (
                <Chip key={it.id + j} it={it} big t={t} />
              ))}
            </button>
          ))}
        </div>
      )}

      {/* day view */}
      {ui.view === "day" && (
        <div style={{
          flex: 1, minHeight: 180, padding: "4px 18px 14px",
          display: "flex", flexDirection: "column", gap: 6, overflowY: "auto",
        }}>
          {dayItems.map((it) => (
            <ItemRow key={it.id} it={it} t={t} bg={t.card} />
          ))}
          {dayItems.length === 0 && (
            <div style={{
              fontSize: 12, fontWeight: 600, color: t.faint,
              textAlign: "center", padding: "14px 0",
            }}>Nothing scheduled this day</div>
          )}
        </div>
      )}

      {/* collapsible Today dropdown */}
      <div style={{ borderTop: `1px solid ${t.line}`, flex: "none" }}>
        <button
          className="hv-card"
          onClick={() => setUI({ open: !ui.open })}
          style={{
            width: "100%", display: "flex", alignItems: "center",
            justifyContent: "space-between", padding: "12px 18px",
            background: "transparent", border: "none", cursor: "pointer",
            fontFamily: "inherit",
          }}
        >
          <span style={{ fontSize: 12.5, fontWeight: 800, color: t.fg }}>Today</span>
          <span style={{
            display: "flex", alignItems: "center", gap: 8,
            fontSize: 10.5, fontWeight: 700, color: t.mut,
          }}>
            {todayCount} {todayCount === 1 ? "item" : "items"}
            <span style={{ color: t.faint }}>{ui.open ? "▾" : "▴"}</span>
          </span>
        </button>
        {ui.open && (
          <div style={{
            padding: "0 14px 14px", display: "flex", flexDirection: "column",
            gap: 6, maxHeight: 200, overflowY: "auto",
          }}>
            {todayItems.map((it) => (
              <ItemRow key={it.id} it={it} t={t} bg={t.card} />
            ))}
            {todayItems.length === 0 && (
              <div style={{
                fontSize: 11.5, fontWeight: 600, color: t.faint,
                textAlign: "center", padding: "10px 0 6px",
              }}>Nothing scheduled today</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
