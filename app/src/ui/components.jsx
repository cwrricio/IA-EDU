// MentorIA design system — core components (issue #17)
// Consume the theme via useTheme(); styling mirrors the locked prototype direction.
import { useTheme } from "./theme";

export function Button({ children, variant = "primary", onClick, type = "button", style }) {
  const { t } = useTheme();
  const base = { border: 0, borderRadius: 9, padding: "11px 20px", fontSize: 15, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
  const v = variant === "primary"
    ? { ...base, background: t.blueBtn, color: "#fff", boxShadow: `0 2px 8px ${t.dark ? "rgba(0,0,0,.3)" : "rgba(47,150,223,.25)"}` }
    : { ...base, background: t.surface, color: t.muted, border: `1px solid ${t.line}`, fontWeight: 500 };
  return <button type={type} onClick={onClick} style={{ ...v, ...style }}>{children}</button>;
}

export function Card({ children, style, ...rest }) {
  const { t } = useTheme();
  return <div {...rest} style={{ background: t.surface, border: `1px solid ${t.line}`, borderRadius: 16, boxShadow: t.shadow, ...style }}>{children}</div>;
}

export function Field({ label, hint, children }) {
  const { t } = useTheme();
  return (
    <div style={{ marginBottom: 16 }}>
      {label && <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: t.muted, marginBottom: 7 }}>{label}</label>}
      {children}
      {hint && <div style={{ fontSize: 12.5, color: t.muted, marginTop: 5 }}>{hint}</div>}
    </div>
  );
}

export function Input({ icon, style, ...props }) {
  const { t } = useTheme();
  const input = <input {...props} style={{ flex: 1, border: 0, background: "transparent", color: t.text, fontSize: 15, padding: "12px 0", outline: "none", width: "100%", ...style }} />;
  if (!icon) return <div style={{ border: `1px solid ${t.line}`, borderRadius: 10, background: t.surfaceAlt, padding: "0 14px" }}>{input}</div>;
  return <div style={{ display: "flex", alignItems: "center", gap: 10, border: `1px solid ${t.line}`, borderRadius: 10, background: t.surfaceAlt, padding: "0 14px" }}><span style={{ color: t.muted }}>{icon}</span>{input}</div>;
}

const PILLS = {
  concluido: ["#e4f5ea", "#1f7a45", "Concluído"], andamento: ["#dceefa", "#1d77c4", "Em andamento"],
  nao: ["#eef1f4", "#6c7783", "Não iniciado"], alta: ["#efe8ff", "#6b3fd0", "Avançado · pulado"],
};
export function Pill({ status }) {
  const [bg, fg, label] = PILLS[status] || PILLS.nao;
  return <span style={{ background: bg, color: fg, fontSize: 12.5, fontWeight: 600, padding: "3px 11px", borderRadius: 999 }}>{label}</span>;
}

// status tag — "● Atenção" / "● Em dia" (same style)
export function Tag({ kind }) {
  const { t } = useTheme();
  const [bg, fg] = kind === "warn" ? t.warn : t.ok;
  return <span style={{ fontSize: 12.5, fontWeight: 600, color: fg, background: bg, padding: "3px 11px", borderRadius: 999 }}>● {kind === "warn" ? "Atenção" : "Em dia"}</span>;
}

// No boxed background (#2); `onDark` makes the icon white on blue/dark header bars so it
// reads clearly (#17). On light surfaces it uses the strong text color, not muted.
export function ThemeToggle({ onDark = false }) {
  const { t, dark, toggle } = useTheme();
  return <button onClick={toggle} title="Alternar tema"
    style={{ width: 36, height: 36, borderRadius: 999, border: 0, background: "transparent", cursor: "pointer", fontSize: 18, fontWeight: 700, outline: "none", display: "grid", placeItems: "center", color: onDark ? "#fff" : t.text, opacity: onDark ? 1 : 0.95, flex: "0 0 36px" }}>{dark ? "☀" : "☾"}</button>;
}

export function RoleChip({ role = "professor", name, avatarUrl }) {
  const { t } = useTheme();
  const admin = role === "admin";
  const prof = role === "professor" || admin;
  const label = admin ? "Admin" : prof ? "Professor" : "Aluno";
  const avBg = admin ? "#6b3fd0" : prof ? t.blueBtn : t.orange;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "5px 12px 5px 6px", borderRadius: 999, background: t.dark ? t.surfaceAlt : "#fff", border: `1px solid ${t.line}`, fontSize: 13.5, fontWeight: 600, color: t.text }}>
      <span style={{ width: 26, height: 26, borderRadius: 999, overflow: "hidden", background: avBg, color: "#fff", display: "grid", placeItems: "center", fontSize: 13, fontWeight: 700, flex: "0 0 26px" }}>
        {avatarUrl ? <img src={avatarUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (name || "U")[0]}
      </span>
      {name || label} · {label}
    </span>
  );
}

// on/off pill switch — image toggles (Geração/Perfil) and any boolean setting
export function Switch({ on, onChange }) {
  const { t } = useTheme();
  return (
    <button role="switch" aria-checked={on} onClick={() => onChange && onChange(!on)}
      style={{ width: 42, height: 24, borderRadius: 999, border: 0, cursor: "pointer", background: on ? t.blueBtn : t.dash, position: "relative", flex: "0 0 42px" }}>
      <span style={{ position: "absolute", top: 3, left: on ? 21 : 3, width: 18, height: 18, borderRadius: 999, background: "#fff", transition: "left .15s ease" }} />
    </button>
  );
}

// decorative blurred circles — LOGIN surface only
export function BgShapes() {
  const { t } = useTheme();
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none", zIndex: 0 }}>
      <div style={{ position: "absolute", width: 420, height: 420, borderRadius: 999, background: t.circle1, filter: "blur(10px)", top: -120, left: -90 }} />
      <div style={{ position: "absolute", width: 300, height: 300, borderRadius: 999, background: t.circle2, filter: "blur(8px)", bottom: -90, right: -60 }} />
      <div style={{ position: "absolute", width: 200, height: 200, borderRadius: 999, background: t.circle3, filter: "blur(6px)", top: 80, right: 160 }} />
    </div>
  );
}

// segmented tabs — `tabs` is [value, label][]; controlled via `value`/`onChange`.
// A rounded track with a raised "pill" on the active tab, in the blue identity.
export function Tabs({ tabs, value, onChange }) {
  const { t } = useTheme();
  return (
    <div style={{ display: "inline-flex", gap: 4, padding: 4, borderRadius: 12, background: t.surfaceAlt, border: `1px solid ${t.line}` }}>
      {tabs.map(([k, label]) => {
        const on = k === value;
        return (
          <button key={k} onClick={() => onChange && onChange(k)}
            style={{
              border: 0, cursor: "pointer", fontSize: 14.5, fontWeight: on ? 700 : 500,
              color: on ? t.blueBtn : t.muted, padding: "9px 20px", borderRadius: 9,
              background: on ? t.surface : "transparent",
              boxShadow: on ? (t.dark ? "0 1px 4px rgba(0,0,0,.35)" : "0 1px 4px rgba(47,150,223,.18)") : "none",
              transition: "all .15s ease", fontFamily: "inherit",
            }}>
            {label}
          </button>
        );
      })}
    </div>
  );
}
