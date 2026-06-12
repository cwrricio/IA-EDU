// Shared Path card + grid used by Home (learner) and Gerenciar Trilhas (educator).
import { useTheme, Card, Icon, ICONS } from "../ui";

const CARD_COLORS = ["#2f96df", "#ff9300", "#5fa6db", "#7c6cff", "#1f9d6b", "#d8643a"];

export function PathCard({ p, onClick, sub, badge, action }) {
  const { t } = useTheme();
  const color = CARD_COLORS[(p.id || p.path_id || 0) % CARD_COLORS.length];
  return (
    <Card style={{ padding: 20, cursor: onClick ? "pointer" : "default", display: "flex", flexDirection: "column" }}>
      <div onClick={onClick} style={{ flex: 1 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div style={{ width: 40, height: 40, borderRadius: 11, background: color, display: "grid", placeItems: "center", color: "#fff" }}>
            <Icon d={ICONS.trail} />
          </div>
          {badge}
        </div>
        <h3 style={{ fontSize: 18, fontWeight: 700, margin: "14px 0 3px", letterSpacing: "-.2px" }}>{p.title}</h3>
        <div style={{ color: t.muted, fontSize: 13.5 }}>{p.course_title}</div>
        <div style={{ display: "flex", gap: 16, marginTop: 16, color: t.muted, fontSize: 13.5, borderTop: `1px solid ${t.line}`, paddingTop: 14 }}>
          <span><b style={{ color: t.text, fontWeight: 600 }}>{p.block_count}</b> blocos</span>
          {sub}
        </div>
      </div>
      {action && <div style={{ marginTop: 12, display: "flex", justifyContent: "flex-end" }}>{action}</div>}
    </Card>
  );
}

export function PathGrid({ children }) {
  return <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 18 }}>{children}</div>;
}

export function EmptyCard({ text }) {
  const { t } = useTheme();
  return <Card style={{ padding: 40, textAlign: "center", color: t.muted }}>{text}</Card>;
}
