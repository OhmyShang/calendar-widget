import type { CSSProperties } from "react";
import type { Item } from "../types";
import type { Theme } from "../lib/palette";
import { palOf } from "../lib/palette";
import { fmtTime } from "../lib/dates";
import { useStore } from "../state/store";

/**
 * One row of the Today / day list: colored dot (event) or tickable checkbox
 * (task), title with strikethrough when done, time range, edit + delete.
 * Faithful port of the reference list row.
 */
export function ItemRow({
  it,
  t,
  bg,
  compact,
}: {
  it: Item;
  t: Theme;
  /** row background (card on stacked layouts, bg on split panel) */
  bg: string;
  compact?: boolean;
}) {
  const { settings, toggleDone, removeItem, openEditForm } = useStore();
  const pal = palOf(it.color);
  const isEvent = it.type === "event";

  const ckSt: CSSProperties = isEvent
    ? {
        width: 10, height: 10, flex: "none", borderRadius: "50%",
        border: "none", background: pal.dot, cursor: "default",
        padding: 0, margin: "0 4px",
      }
    : {
        width: 18, height: 18, flex: "none", borderRadius: 6,
        border: `1.5px solid ${it.done ? pal.dot : t.mut}`,
        background: it.done ? pal.dot : "transparent",
        color: "#FFF", fontSize: 11, lineHeight: 1,
        display: "flex", alignItems: "center", justifyContent: "center",
        cursor: "pointer", padding: 0,
      };

  const titleSt: CSSProperties = {
    flex: 1, minWidth: 0, fontSize: 12.5, fontWeight: 500,
    color: it.done ? t.mut : t.fg,
    textDecoration: it.done && !isEvent ? "line-through" : "none",
    whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
  };

  const time = it.time
    ? fmtTime(it.time, settings.hour12) +
      (it.timeEnd ? " – " + fmtTime(it.timeEnd, settings.hour12) : "")
    : "All day";

  const meta = [
    it.repeat && it.repeat !== "none" ? "↻ " + it.repeat : "",
    it.location ? "· " + it.location : "",
  ]
    .join(" ")
    .trim();

  return (
    <div
      style={{
        display: "flex", alignItems: "center", gap: compact ? 8 : 10,
        padding: compact ? "8px 8px" : "9px 11px",
        borderRadius: compact ? 10 : 12, background: bg,
      }}
    >
      <button onClick={() => !isEvent && toggleDone(it.id)} style={ckSt}>
        {isEvent ? "" : it.done ? "✓" : ""}
      </button>
      {meta && !compact ? (
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 1 }}>
          <div style={titleSt}>{it.title}</div>
          <div style={{
            fontSize: 10, fontWeight: 700, color: t.mut,
            whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
          }}>{meta}</div>
        </div>
      ) : (
        <div style={titleSt}>{it.title}</div>
      )}
      <span style={{ fontSize: 10.5, fontWeight: 600, color: pal.dot, flex: "none" }}>
        {time}
      </span>
      <button
        onClick={() => openEditForm(it)}
        title="Edit"
        style={{
          border: "none", background: "transparent", color: t.faint,
          cursor: "pointer", fontSize: 11, padding: 2,
        }}
      >
        ✎
      </button>
      <button
        onClick={() => removeItem(it.id)}
        title="Delete"
        style={{
          border: "none", background: "transparent", color: t.faint,
          cursor: "pointer", fontSize: 12, padding: 2,
        }}
      >
        ✕
      </button>
    </div>
  );
}
