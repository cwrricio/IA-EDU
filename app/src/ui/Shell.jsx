// MentorIA design system — educator app shell (issue #17)
// Blue sidebar (248px) + sticky top bar with the role chip and theme toggle.
// Navigation is callback-driven (onNav) so screens wire it to the router.
// Responsive (#10): on desktop the 248px sidebar is fixed exactly as before; on
// phones/tablets it collapses into an off-canvas drawer toggled by a hamburger.
import { useState } from "react";
import { useTheme, FONT } from "./theme";
import { Icon, ICONS } from "./Icon";
import { RoleChip, ThemeToggle } from "./components";
import { useIsMobile } from "./useMediaQuery";
import Owl from "./Owl";

const DEFAULT_NAV = [
  ["Home", "home"],
  ["Gerenciar Trilhas", "trail"],
  ["Monitorar Desempenho", "chart"],
  ["Perfil", "user"],
];

const HAMBURGER = <><path d="M3 6h18" /><path d="M3 12h18" /><path d="M3 18h18" /></>;

export default function Shell({ active, nav = DEFAULT_NAV, onNav, onLogout, role = "professor", name = "Ana", subtitle = "Educador", topRight, avatarUrl, onProfile, children }) {
  const { t } = useTheme();
  const mobile = useIsMobile();
  const [open, setOpen] = useState(false);

  // On desktop the sidebar is a static flex column; on mobile it's a fixed off-canvas
  // drawer that slides in over a backdrop. Same markup, different positioning.
  const asideStyle = mobile
    ? { position: "fixed", top: 0, left: 0, bottom: 0, width: 270, zIndex: 40, transform: open ? "none" : "translateX(-100%)", transition: "transform .22s ease", boxShadow: open ? "8px 0 40px rgba(0,0,0,.3)" : "none", background: t.blue, color: "#fff", display: "flex", flexDirection: "column" }
    : { width: 248, flex: "0 0 248px", background: t.blue, color: "#fff", display: "flex", flexDirection: "column" };

  const closeNav = (label) => { setOpen(false); onNav && onNav(label); };

  return (
    <div style={{ height: "100vh", display: "flex", background: t.bg, fontFamily: FONT, color: t.text, overflow: "hidden" }}>
      {mobile && open && (
        <div onClick={() => setOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 35, background: "rgba(15,23,42,.45)" }} />
      )}
      <aside style={asideStyle}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "22px 20px 26px" }}>
          <Owl size={42} />
          <div style={{ lineHeight: 1 }}>
            <div style={{ fontSize: 21, fontWeight: 700, letterSpacing: "-.3px" }}>MentorIA</div>
            <div style={{ fontSize: 13, opacity: .95, marginTop: 4 }}>{subtitle}</div>
          </div>
        </div>
        <nav style={{ display: "flex", flexDirection: "column", gap: 2, padding: "0 10px" }}>
          {nav.map(([label, ic]) => {
            const on = label === active;
            return (
              <button key={label} onClick={() => closeNav(label)}
                style={{ display: "flex", alignItems: "center", gap: 14, padding: 12, border: 0, borderRadius: 10, textAlign: "left", cursor: "pointer", color: "#fff", fontSize: 15, fontWeight: on ? 600 : 500, background: on ? "rgba(255,255,255,.20)" : "transparent" }}>
                <span style={{ opacity: .95 }}><Icon d={ICONS[ic]} /></span>{label}
              </button>
            );
          })}
        </nav>
        <div style={{ marginTop: "auto", padding: 10, borderTop: "1px solid rgba(255,255,255,.18)" }}>
          <button onClick={onLogout}
            style={{ display: "flex", alignItems: "center", gap: 14, padding: 12, border: 0, borderRadius: 10, width: "100%", textAlign: "left", cursor: "pointer", color: "#fff", fontSize: 15, fontWeight: 500, background: "transparent" }}>
            <Icon d={ICONS.exit} />Sair
          </button>
        </div>
      </aside>
      <main className="shell-main" style={{ flex: 1, height: "100vh", overflow: "auto", position: "relative" }}>
        {/* topbar action row (#2): all controls share a 36px line height and are vertically centered */}
        <div style={{ position: "sticky", top: 0, zIndex: 5, display: "flex", justifyContent: mobile ? "space-between" : "flex-end", alignItems: "center", gap: 10, padding: mobile ? "12px 16px" : "12px 32px", minHeight: 36, background: t.dark ? "rgba(20,28,40,.82)" : "rgba(251,251,252,.82)", backdropFilter: "blur(6px)", borderBottom: `1px solid ${t.line}` }}>
          {mobile && (
            <button onClick={() => setOpen(true)} title="Menu" aria-label="Abrir menu"
              style={{ width: 36, height: 36, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.text, cursor: "pointer", display: "grid", placeItems: "center", flex: "0 0 36px" }}>
              <Icon d={HAMBURGER} size={20} />
            </button>
          )}
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {topRight}
            <button onClick={onProfile} title="Meu perfil"
              style={{ display: "flex", alignItems: "center", height: 36, border: 0, background: "transparent", cursor: onProfile ? "pointer" : "default", padding: 0 }}>
              {avatarUrl
                ? <img src={avatarUrl} alt="" style={{ width: 36, height: 36, borderRadius: 999, objectFit: "cover", border: `2px solid ${t.line}`, display: "block" }} />
                : <RoleChip role={role} name={name} />}
            </button>
            <ThemeToggle />
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}
