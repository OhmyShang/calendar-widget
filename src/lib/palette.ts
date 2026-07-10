/** 6-color event palette from the reference design. */
export const PAL = [
  { dot: "#DF7757", bg: "#FAE7DF" },
  { dot: "#9F7EC9", bg: "#F1EAF8" },
  { dot: "#7BA05B", bg: "#EAF1DF" },
  { dot: "#5E8FC9", bg: "#E5EEF8" },
  { dot: "#D2A23C", bg: "#F8EFD7" },
  { dot: "#C96B85", bg: "#F8E5EB" },
] as const;

export interface Theme {
  bg: string;
  fg: string;
  mut: string;
  faint: string;
  card: string;
  line: string;
  acc: string;
  accSoft: string;
  rootBg: string;
  sheet: string;
}

export function themes(acc: string): { light: Theme; dark: Theme } {
  return {
    light: {
      bg: "#FCF9F5",
      fg: "#2B241E",
      mut: "#8B7F73",
      faint: "#C6BAAC",
      card: "#F2EBE1",
      line: "rgba(62,46,30,0.13)",
      acc,
      accSoft: acc + "26",
      rootBg: "linear-gradient(165deg,#FDFAF5 0%,#F7EDE0 100%)",
      sheet: "rgba(252,248,242,0.88)",
    },
    dark: {
      bg: "#221E19",
      fg: "#F3EDE4",
      mut: "#9C9083",
      faint: "#5C5347",
      card: "#2D2820",
      line: "rgba(255,238,215,0.10)",
      acc,
      accSoft: acc + "30",
      rootBg: "linear-gradient(165deg,#2B251D 0%,#1C1813 100%)",
      sheet: "rgba(30,26,21,0.82)",
    },
  };
}

export function palOf(colorIndex: number | undefined | null, fallbackSeed = 0) {
  const i = colorIndex != null ? colorIndex : fallbackSeed;
  return PAL[((i % PAL.length) + PAL.length) % PAL.length];
}
