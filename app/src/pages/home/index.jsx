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

function JoinBox({ onJoined }) {
  const { t } = useTheme();
  const preset = new URLSearchParams(window.location.search).get("code") || "";
  const [code, setCode] = useState(preset.toUpperCase());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const join = async () => {
    if (!code.trim()) return;
    setBusy(true); setMsg(null);
    try { const r = await api.joinByCode(code.trim()); setMsg({ ok: true, text: "Entrou na trilha! ✓" }); onJoined(r); setCode(""); }
    catch (e) { setMsg({ ok: false, text: e?.response?.data?.detail || "Código inválido." }); }
    finally { setBusy(false); }
  };
  return (
    <Card style={{ padding: "22px 24px", background: t.blueBar, color: "#fff", border: "none" }}>
      <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>Entrar em uma trilha</div>
      <div style={{ fontSize: 13.5, opacity: .9, marginBottom: 14 }}>Digite o código que seu professor compartilhou.</div>
      <div style={{ display: "flex", gap: 10 }}>
        <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === "Enter" && join()}
          placeholder="ABC123" maxLength={8}
          style={{ flex: 1, border: 0, borderRadius: 10, padding: "12px 16px", fontSize: 22, fontWeight: 800, letterSpacing: "4px", textAlign: "center", fontFamily: "monospace", color: t.blueBtn, background: "#fff", minWidth: 0 }} />
        <button onClick={join} disabled={busy} style={{ border: 0, borderRadius: 10, padding: "0 22px", background: t.orange, color: "#fff", fontSize: 15, fontWeight: 700, cursor: busy ? "default" : "pointer", opacity: busy ? .7 : 1, whiteSpace: "nowrap" }}>
          {busy ? "Entrando…" : "Entrar"}
        </button>
      </div>
      {msg && <div style={{ marginTop: 10, fontSize: 13.5, fontWeight: 600, color: msg.ok ? "#bbf7d0" : "#fecaca" }}>{msg.text}</div>}
    </Card>
  );
}

function LearnerHome() {
  const { t } = useTheme();
  const navigate = useNavigate();
  const user = currentUser() || {};
  const [items, setItems] = useState(null);
  const load = () => api.getMyEnrollments().then(setItems).catch(() => setItems([]));
  useEffect(() => { load(); }, []);

  const onJoined = (r) => { load(); if (r?.enrollment_id && r?.path_id) navigate(`/trilha/${r.enrollment_id}/${r.path_id}`); };
  const featured = items && items.length ? items[items.length - 1] : null;

  return (
    <div style={{ minHeight: "100vh", background: t.bg, fontFamily: FONT, color: t.text }}>
      <header style={{ background: t.blueBar, color: "#fff", padding: "14px 28px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}><Owl size={36} /><div style={{ fontSize: 19, fontWeight: 700 }}>MentorIA</div></div>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <RoleChip role="aluno" name={user.username} /><ThemeToggle />
          <Button variant="ghost" onClick={() => { clearSession(); navigate("/login"); }}>Sair</Button>
        </div>
      </header>
      <div style={{ maxWidth: 1020, margin: "0 auto", padding: "28px 24px 56px" }}>
        <h1 style={{ fontSize: 26, fontWeight: 700, margin: "0 0 6px" }}>Olá, {user.username || "aluno"} 👋</h1>
        <p style={{ color: t.muted, fontSize: 15, margin: "0 0 24px" }}>Continue aprendendo ou entre em uma nova trilha.</p>

        {/* hero: continue + join */}
        <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 18, marginBottom: 28 }}>
          {featured ? (
            <Card style={{ padding: "22px 24px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em", color: t.blueBtn }}>Continuar aprendendo</div>
                <h2 style={{ fontSize: 22, fontWeight: 700, margin: "8px 0 4px" }}>{featured.title}</h2>
                <div style={{ color: t.muted, fontSize: 14 }}>{featured.course_title} · {featured.block_count} blocos</div>
              </div>
              <div style={{ marginTop: 16 }}><Button onClick={() => navigate(`/trilha/${featured.enrollment_id}/${featured.path_id}`)}>Retomar trilha →</Button></div>
            </Card>
          ) : (
            <Card style={{ padding: 28, display: "grid", placeItems: "center", color: t.muted, textAlign: "center" }}>
              <div><div style={{ fontSize: 30, marginBottom: 8 }}>📚</div>Você ainda não tem trilhas. Entre com um código ao lado para começar.</div>
            </Card>
          )}
          <JoinBox onJoined={onJoined} />
        </div>

        <h2 style={{ fontSize: 17, fontWeight: 700, margin: "0 0 14px" }}>Minhas trilhas</h2>
        {items === null ? <EmptyCard text="Carregando…" />
          : items.length === 0 ? <EmptyCard text="Nenhuma trilha ainda — use um código para entrar." />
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
