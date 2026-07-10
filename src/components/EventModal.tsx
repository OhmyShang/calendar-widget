import type { CSSProperties } from "react";
import type { Theme } from "../lib/palette";
import { PAL } from "../lib/palette";
import { parseKey } from "../lib/dates";
import { useStore } from "../state/store";
import type { Repeat } from "../types";

/**
 * Google-style add/edit modal (reference 3a): big "Add title" field,
 * Event/Task segmented toggle, date + start–end time pickers, All day,
 * repeat, location, description, 6 color dots, Delete / Cancel / Save.
 */
export function EventModal({ t }: { t: Theme }) {
  const { ui, setUI, patchForm, saveForm, deleteFormItem } = useStore();
  const f = ui.form;
  if (!f) return null;

  const segBig = (on: boolean): CSSProperties => ({
    flex: "none", minWidth: 76, padding: "8px 18px", border: "none",
    borderRadius: 11, background: on ? t.bg : "transparent",
    color: on ? t.acc : t.mut, fontSize: 12.5, fontWeight: 800,
    cursor: "pointer", fontFamily: "inherit",
    boxShadow: on ? "0 1px 4px rgba(60,40,20,0.15)" : "none",
    transition: "all .15s ease",
  });

  const fieldSt: CSSProperties = {
    border: `1px solid ${t.line}`, background: t.card, color: t.fg,
    fontSize: 12, fontWeight: 700, fontFamily: "inherit",
    padding: "7px 10px", borderRadius: 10,
  };

  const selDate = parseKey(ui.sel);
  const dateNice = selDate.toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric",
  });

  const cancel = () => setUI({ form: null });
  const toggleAllDay = () => {
    if (f.time) patchForm({ time: "", timeEnd: "" });
    else patchForm({ time: "09:00", timeEnd: "10:00" });
  };
  const onDate = (val: string) => {
    if (!val) return;
    setUI({ sel: val, y: +val.slice(0, 4), m: +val.slice(5, 7) - 1 });
  };

  return (
    <div
      style={{
        position: "absolute", inset: 0, background: "rgba(40,25,12,0.32)",
        zIndex: 20, display: "flex", alignItems: "center",
        justifyContent: "center", borderRadius: 22,
      }}
    >
      <div
        style={{
          width: 400, maxWidth: "92%", maxHeight: "94%", overflowY: "auto",
          background: t.bg, borderRadius: 18,
          boxShadow: "0 18px 50px rgba(40,22,8,0.35)",
        }}
      >
        <div style={{
          display: "flex", alignItems: "center",
          justifyContent: "space-between", padding: "12px 14px 0",
        }}>
          <span style={{
            fontSize: 11, fontWeight: 800, letterSpacing: "0.08em",
            color: t.mut, textTransform: "uppercase",
          }}>
            {f.id != null ? "Edit" : "New"}
          </span>
          <button onClick={cancel} style={{
            width: 28, height: 28, border: "none", borderRadius: 9,
            background: "transparent", color: t.mut, cursor: "pointer",
            fontSize: 14, lineHeight: 1, padding: 0,
          }}>✕</button>
        </div>
        <div style={{
          padding: "2px 20px 18px", display: "flex",
          flexDirection: "column", gap: 14,
        }}>
          <input
            value={f.title}
            onChange={(e) => patchForm({ title: e.target.value })}
            onKeyDown={(e) => e.key === "Enter" && saveForm()}
            placeholder="Add title"
            autoFocus
            style={{
              border: "none", background: "transparent", color: t.fg,
              fontSize: 20, fontWeight: 800, fontFamily: "inherit",
              padding: "6px 0 8px", borderBottom: `2px solid ${t.line}`,
              width: "100%", boxSizing: "border-box", outline: "none",
            }}
          />
          <div style={{
            display: "flex", background: t.card, borderRadius: 14,
            padding: 4, gap: 3, alignSelf: "flex-start",
          }}>
            <button onClick={() => patchForm({ type: "event" })} style={segBig(f.type === "event")}>Event</button>
            <button onClick={() => patchForm({ type: "task" })} style={segBig(f.type === "task")}>Task</button>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: t.mut }}>{dateNice}</div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <input type="date" value={ui.sel} onChange={(e) => onDate(e.target.value)} style={fieldSt} />
              {f.time && (
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <input type="time" value={f.time}
                    onChange={(e) => patchForm({ time: e.target.value })} style={fieldSt} />
                  <span style={{ fontSize: 13, fontWeight: 800, color: t.mut }}>–</span>
                  <input type="time" value={f.timeEnd}
                    onChange={(e) => patchForm({ timeEnd: e.target.value })} style={fieldSt} />
                </div>
              )}
            </div>
            <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
              <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
                <input type="checkbox" checked={!f.time} onChange={toggleAllDay}
                  style={{ width: 15, height: 15, accentColor: t.acc, cursor: "pointer", margin: 0 }} />
                <span style={{ fontSize: 12, fontWeight: 700, color: t.fg }}>All day</span>
              </label>
              <select
                value={f.repeat}
                onChange={(e) => patchForm({ repeat: e.target.value as Repeat })}
                style={{ ...fieldSt, cursor: "pointer" }}
              >
                <option value="none">Does not repeat</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
            <input
              value={f.location}
              onChange={(e) => patchForm({ location: e.target.value })}
              placeholder="Add location"
              style={{ ...fieldSt, padding: "8px 10px", width: "100%", boxSizing: "border-box" }}
            />
            <textarea
              value={f.desc}
              onChange={(e) => patchForm({ desc: e.target.value })}
              placeholder="Add description"
              rows={2}
              style={{
                ...fieldSt, fontWeight: 600, padding: "8px 10px",
                width: "100%", boxSizing: "border-box", resize: "none",
              }}
            />
          </div>
          <div style={{ display: "flex", gap: 9, alignItems: "center" }}>
            {PAL.map((p, i) => (
              <button
                key={i}
                onClick={() => patchForm({ color: i })}
                style={{
                  width: 20, height: 20, borderRadius: "50%", border: "none",
                  background: p.dot, cursor: "pointer", padding: 0, flex: "none",
                  boxShadow: f.color === i
                    ? `0 0 0 2px ${t.bg},0 0 0 4px ${p.dot}`
                    : "none",
                }}
              />
            ))}
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "flex-end" }}>
            {f.id != null && (
              <button onClick={deleteFormItem} style={{
                border: "none", background: "transparent", color: t.mut,
                fontSize: 12, fontWeight: 800, fontFamily: "inherit",
                padding: "8px 12px", borderRadius: 10, cursor: "pointer",
                marginRight: "auto",
              }}>Delete</button>
            )}
            <button onClick={cancel} style={{
              border: "none", background: "transparent", color: t.mut,
              fontSize: 12, fontWeight: 800, fontFamily: "inherit",
              padding: "8px 12px", borderRadius: 10, cursor: "pointer",
            }}>Cancel</button>
            <button onClick={saveForm} style={{
              border: "none", background: t.acc, color: "#fff",
              fontSize: 12.5, fontWeight: 800, fontFamily: "inherit",
              padding: "8px 20px", borderRadius: 10, cursor: "pointer",
              boxShadow: "0 3px 10px rgba(200,110,60,0.4)",
            }}>Save</button>
          </div>
        </div>
      </div>
    </div>
  );
}
