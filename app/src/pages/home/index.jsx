// Home (#19) — the post-login landing, role-aware and wired to the real catalog.
// Educator: their Learning Paths (Gerenciar Trilhas). Learner: enrolled Paths.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { currentUser, clearSession } from "../../services/api";
import EducatorShell from "../../components/EducatorShell";
import { useTheme, FONT, Owl, Card, Button, Icon, ICONS, RoleChip, ThemeToggle } from "../../ui";

const CARD_COLORS = ["#2f96df", "#ff9300", "#5fa6db", "#7c6cff", "#1f9d6b", "#d8643a"];

function PathCard({ p, onClick, sub }) {
  const { t } = useTheme();
  const color = CARD_COLORS[(p.id || p.path_id || 0) % CARD_COLORS.length];
  return (
    <Card style={{ padding: 20, cursor: onClick ? "pointer" : "default" }}>
      <div onClick={onClick}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div style={{ width: 40, height: 40, borderRadius: 11, background: color, display: "grid", placeItems: "center", color: "#fff" }}>
            <Icon d={ICONS.trail} />
          </div>
        </div>
        <h3 style={{ fontSize: 18, fontWeight: 700, margin: "14px 0 3px", letterSpacing: "-.2px" }}>{p.title}</h3>
        <div style={{ color: t.muted, fontSize: 13.5 }}>{p.course_title}</div>
        <div style={{ display: "flex", gap: 16, marginTop: 16, color: t.muted, fontSize: 13.5, borderTop: `1px solid ${t.line}`, paddingTop: 14 }}>
          <span><b style={{ color: t.text, fontWeight: 600 }}>{p.block_count}</b> blocos</span>
          {sub}
        </div>
      </div>
    </Card>
  );
}

function Grid({ children }) {
  return <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 18 }}>{children}</div>;
}

function Empty({ text }) {
  const { t } = useTheme();
  return <Card style={{ padding: 40, textAlign: "center", color: t.muted }}>{text}</Card>;
}

function EducatorHome() {
  const { t } = useTheme();
  const [paths, setPaths] = useState(null);
  useEffect(() => { api.getMyPaths().then(setPaths).catch(() => setPaths([])); }, []);
  return (
    <EducatorShell active="Home">
      <div style={{ padding: "24px 40px 48px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
          <div>
            <h1 style={{ fontSize: 27, fontWeight: 700, margin: 0, letterSpacing: "-.4px" }}>Gerenciar Trilhas</h1>
            <p style={{ color: t.muted, fontSize: 15, margin: "6px 0 0" }}>Suas trilhas de microaprendizagem.</p>
          </div>
        </div>
        {paths === null ? <Empty text="Carregando…" />
          : paths.length === 0 ? <Empty text="Você ainda não tem trilhas." />
            : <Grid>{paths.map((p) => <PathCard key={p.id} p={p}
                sub={<span><b style={{ color: t.text, fontWeight: 600 }}>{p.class_count}</b> turmas</span>} />)}</Grid>}
      </div>
    </EducatorShell>
  );
}

function LearnerHome() {
  const { t } = useTheme();
  const navigate = useNavigate();
  const user = currentUser() || {};
  const [items, setItems] = useState(null);
  useEffect(() => { api.getMyEnrollments().then(setItems).catch(() => setItems([])); }, []);
  return (
    <div style={{ minHeight: "100vh", background: t.bg, fontFamily: FONT, color: t.text }}>
      <header style={{ background: t.blueBar, color: "#fff", padding: "14px 28px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}><Owl size={36} /><div style={{ fontSize: 19, fontWeight: 700 }}>MentorIA</div></div>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <RoleChip role="aluno" name={user.username} /><ThemeToggle />
          <Button variant="ghost" onClick={() => { clearSession(); navigate("/login"); }}>Sair</Button>
        </div>
      </header>
      <div style={{ maxWidth: 1000, margin: "0 auto", padding: "28px 24px 56px" }}>
        <h1 style={{ fontSize: 26, fontWeight: 700, margin: "0 0 6px" }}>Olá, {user.username || "aluno"} 👋</h1>
        <p style={{ color: t.muted, fontSize: 15, margin: "0 0 24px" }}>Suas trilhas de aprendizagem.</p>
        {items === null ? <Empty text="Carregando…" />
          : items.length === 0 ? <Empty text="Você ainda não está matriculado em nenhuma trilha." />
            : <Grid>{items.map((p) => <PathCard key={p.enrollment_id} p={p} />)}</Grid>}
      </div>
    </div>
  );
}

export default function HomePage() {
  const user = currentUser() || {};
  return user.role === "learner" ? <LearnerHome /> : <EducatorHome />;
}
