// MentorIA design system — tokens + theme provider (issue #17)
// Identity: ORIGINAL blue + owl, optimized; light + soft dark.
import { createContext, useContext, useEffect, useState } from "react";

export const FONT = "Inter, 'Segoe UI', Roboto, Arial, sans-serif";

export function tokens(dark) {
  return dark
    ? {
      dark: true,
      blue: "#22405f", blueBtn: "#3a9ae0", blueStrong: "#4a78f0", blueSoft: "rgba(58,154,224,.16)",
      blueBar: "#22405f", orange: "#ffa838",
      text: "#e7eef7", muted: "#9fb1c6", line: "#2b3a4f", dash: "#3a4d66",
      bg: "#141c28", surface: "#1e2a3b", surfaceAlt: "#243345", white: "#1e2a3b",
      shadow: "0 10px 30px rgba(0,0,0,.35)",
      owlStroke: "#15446a", owlBody: "#3aa6e8",
      ok: ["#193a2a", "#7fdca0"], warn: ["#3a2e16", "#ffce8a"],
      circle1: "rgba(58,154,224,.16)", circle2: "rgba(74,120,240,.12)", circle3: "rgba(120,200,255,.08)",
    }
    : {
      dark: false,
      blue: "#7dbcea", blueBtn: "#2f96df", blueStrong: "#265ee8", blueSoft: "#e7f3fc",
      blueBar: "#2f96df", orange: "#ff9300",
      text: "#3f3f3f", muted: "#7a7a7a", line: "#e5edf5", dash: "#c7d8e9",
      bg: "#fbfbfc", surface: "#fff", surfaceAlt: "#fbfdff", white: "#fff",
      shadow: "0 8px 24px rgba(20,40,70,.06)",
      owlStroke: "#0b6aa4", owlBody: "#22a8e8",
      ok: ["#e4f5ea", "#1f7a45"], warn: ["#fff3e0", "#b07400"],
      circle1: "rgba(125,188,234,.30)", circle2: "rgba(47,150,223,.16)", circle3: "rgba(38,94,232,.10)",
    };
}

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [dark, setDark] = useState(() => localStorage.getItem("mentoria-theme") === "dark");
  useEffect(() => { localStorage.setItem("mentoria-theme", dark ? "dark" : "light"); }, [dark]);
  const t = tokens(dark);
  return (
    <ThemeContext.Provider value={{ t, dark, toggle: () => setDark((v) => !v) }}>
      {children}
    </ThemeContext.Provider>
  );
}

// Returns the theme context, or a light-theme fallback when rendered outside a
// ThemeProvider (e.g. the logo on a standalone surface). Never conditional.
export function useTheme() {
  const ctx = useContext(ThemeContext);
  return ctx || { t: tokens(false), dark: false, toggle: () => {} };
}
