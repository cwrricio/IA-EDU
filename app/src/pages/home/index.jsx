// Home (#19) — the post-login landing.
// Educator: a system overview + student tracking (placeholder for now).
// Learner: their enrolled Paths (the "Trilhas disponíveis" view).
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { currentUser, clearSession } from "../../services/api";
import EducatorShell from "../../components/EducatorShell";
import { PathCard, PathGrid, EmptyCard } from "../../components/PathCards";
import { useTheme, FONT, Owl, Card, Button, Icon, ICONS, RoleChip, ThemeToggle } from "../../ui";

function StatCard({ icon, label }) {
  const { t } = useTheme();
  return (
    <Card style={{ padding: 20, display: "flex", alignItems: "center", gap: 14 }}>
      <span style={{ width: 44, height: 44, borderRadius: 12, background: t.blueSoft, color: t.blueBtn, display: "grid", placeItems: "center" }}><Icon d={icon} /></span>
      <div>
        <div style={{ fontSize: 22, fontWeight: 700, lineHeight: 1 }}>—</div>
        <div style={{ fontSize: 13.5, color: t.muted, marginTop: 4 }}>{label}</div>
      </div>
    </Card>
  );
}

function EducatorHome() {
  const { t } = useTheme();
  const user = currentUser() || {};
  return (
    <EducatorShell active="Home">
      <div style={{ padding: "24px 40px 48px" }}>
        <h1 style={{ fontSize: 27, fontWeight: 700, margin: 0, letterSpacing: "-.4px" }}>Olá, {user.username || "professor"} 👋</h1>
        <p style={{ color: t.muted, fontSize: 15, margin: "6px 0 24px" }}>Visão geral do sistema e acompanhamento dos alunos.</p>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 24 }}>
          <StatCard icon={ICONS.trail} label="Trilhas" />
          <StatCard icon={ICONS.user} label="Alunos ativos" />
          <StatCard icon={ICONS.chart} label="Precisam de atenção" />
        </div>

        <Card style={{ padding: 40, textAlign: "center", color: t.muted }}>
          <div style={{ marginBottom: 8, color: t.blueBtn, display: "flex", justifyContent: "center" }}><Icon d={ICONS.chart} size={28} /></div>
          Acompanhamento de alunos chega aqui em breve (Monitorar Desempenho).
        </Card>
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
        {items === null ? <EmptyCard text="Carregando…" />
          : items.length === 0 ? <EmptyCard text="Você ainda não está matriculado em nenhuma trilha." />
            : <PathGrid>{items.map((p) => <PathCard key={p.enrollment_id} p={p}
                onClick={() => navigate(`/trilha/${p.enrollment_id}/${p.path_id}`)} />)}</PathGrid>}
      </div>
    </div>
  );
}

export default function HomePage() {
  const user = currentUser() || {};
  return user.role === "learner" ? <LearnerHome /> : <EducatorHome />;
}
