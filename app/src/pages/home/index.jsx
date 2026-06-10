// Home (#19) — post-login landing.
// Educator: dynamic overview (trails, students, needs-attention) + attention list.
// Learner: sidebar shell with "continue", join-by-code and their trails.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { currentUser } from "../../services/api";
import EducatorShell from "../../components/EducatorShell";
import LearnerShell from "../../components/LearnerShell";
import { PathCard, PathGrid, EmptyCard } from "../../components/PathCards";
import { useTheme, Card, Button, Icon, ICONS } from "../../ui";

function StatCard({ icon, label, value, accent }) {
  const { t } = useTheme();
  return (
    <Card style={{ padding: 20, display: "flex", alignItems: "center", gap: 14 }}>
      <span style={{ width: 44, height: 44, borderRadius: 12, background: accent || t.blueSoft, color: accent ? "#fff" : t.blueBtn, display: "grid", placeItems: "center" }}><Icon d={icon} /></span>
      <div>
        <div style={{ fontSize: 24, fontWeight: 800, lineHeight: 1 }}>{value}</div>
        <div style={{ fontSize: 13.5, color: t.muted, marginTop: 4 }}>{label}</div>
      </div>
    </Card>
  );
}

function EducatorHome() {
  const { t } = useTheme();
  const navigate = useNavigate();
  const user = currentUser() || {};
  const [paths, setPaths] = useState([]);
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api.getMyPaths().then(setPaths).catch(() => setPaths([]));
    api.getClassStats().then(setStats).catch(() => setStats([]));
  }, []);

  const published = paths.filter((p) => p.status === "published").length;
  const students = (stats || []).reduce((s, p) => s + (p.learner_count || 0), 0);
  const attention = (stats || []).flatMap((p) => p.learners.filter((l) => l.status === "attention").map((l) => ({ ...l, path_title: p.path_title })));

  return (
    <EducatorShell active="Home">
      <div style={{ padding: "24px 40px 48px" }}>
        <h1 style={{ fontSize: 27, fontWeight: 700, margin: 0, letterSpacing: "-.4px" }}>Olá, {user.username || "professor"} 👋</h1>
        <p style={{ color: t.muted, fontSize: 15, margin: "6px 0 24px" }}>Visão geral das suas trilhas e turmas.</p>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 26 }}>
          <StatCard icon={ICONS.trail} label="Trilhas (publicadas)" value={`${paths.length} (${published})`} />
          <StatCard icon={ICONS.user} label="Alunos" value={students} />
          <StatCard icon={ICONS.chart} label="Precisam de atenção" value={attention.length} accent={attention.length ? "#ef4444" : null} />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 20 }}>
          <Card style={{ padding: "18px 20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Precisam de atenção</h2>
              <Button variant="ghost" onClick={() => navigate("/monitorar")}>Monitorar →</Button>
            </div>
            {stats === null ? <div style={{ color: t.muted, fontSize: 14 }}>Carregando…</div>
              : attention.length === 0 ? <div style={{ color: t.muted, fontSize: 14 }}>Tudo em dia ✓ Nenhum aluno em atenção.</div>
                : <div style={{ display: "grid", gap: 8 }}>
                    {attention.slice(0, 6).map((l, i) => (
                      <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: i ? `1px solid ${t.line}` : "none", paddingTop: i ? 8 : 0 }}>
                        <div><div style={{ fontSize: 14, fontWeight: 500 }}>{l.email}</div><div style={{ fontSize: 12.5, color: t.muted }}>{l.path_title} · {l.blocks_passed}/{l.blocks_total} blocos</div></div>
                        <span style={{ fontSize: 12, fontWeight: 700, color: "#b45309", background: "#fef3c7", padding: "3px 10px", borderRadius: 999 }}>● Atenção</span>
                      </div>
                    ))}
                  </div>}
          </Card>

          <Card style={{ padding: "18px 20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Suas trilhas</h2>
              <Button variant="ghost" onClick={() => navigate("/trilhas")}>Gerenciar →</Button>
            </div>
            {paths.length === 0 ? <div style={{ color: t.muted, fontSize: 14 }}>Você ainda não tem trilhas. <a onClick={() => navigate("/trilhas/nova")} style={{ color: t.blueBtn, cursor: "pointer" }}>Criar a primeira →</a></div>
              : <div style={{ display: "grid", gap: 8 }}>
                  {paths.slice(0, 6).map((p, i) => (
                    <div key={p.id} onClick={() => navigate(p.status === "published" ? `/trilhas/${p.id}/acompanhamento` : `/trilhas/${p.id}/editar`)}
                      style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: i ? `1px solid ${t.line}` : "none", paddingTop: i ? 8 : 0, cursor: "pointer" }}>
                      <span style={{ fontSize: 14, fontWeight: 500 }}>{p.title}</span>
                      <span style={{ fontSize: 11.5, fontWeight: 600, color: p.status === "published" ? "#1f7a45" : "#b07400", background: p.status === "published" ? "#e4f5ea" : "#fff3e0", padding: "3px 9px", borderRadius: 999 }}>{p.status === "published" ? "Publicada" : "Rascunho"}</span>
                    </div>
                  ))}
                </div>}
          </Card>
        </div>
      </div>
    </EducatorShell>
  );
}

export function JoinBox({ onJoined }) {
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
  const [perf, setPerf] = useState(null);
  const load = () => {
    api.getMyEnrollments().then(setItems).catch(() => setItems([]));
    api.getPerformance().then(setPerf).catch(() => setPerf(null));
  };
  useEffect(() => { load(); }, []);

  const onJoined = (r) => { load(); if (r?.enrollment_id && r?.path_id) navigate(`/trilha/${r.enrollment_id}/${r.path_id}`); };

  // Pick the trail to feature: the first one still in progress (not all blocks passed).
  const perfByPath = Object.fromEntries((perf?.trails || []).map((x) => [x.path_id, x]));
  const inProgress = (items || []).filter((p) => {
    const tr = perfByPath[p.path_id];
    return !tr || tr.blocks_total === 0 || tr.blocks_passed < tr.blocks_total;
  });
  const featured = inProgress[0] || (items && items.length ? items[items.length - 1] : null);
  const featuredPerf = featured ? perfByPath[featured.path_id] : null;

  const totals = perf?.totals || { blocks: 0, passed: 0 };
  const pct = totals.blocks ? Math.round((totals.passed / totals.blocks) * 100) : 0;
  const completedTrails = (perf?.trails || []).filter((x) => x.blocks_total > 0 && x.blocks_passed === x.blocks_total).length;

  return (
    <LearnerShell active="Início">
      <div style={{ padding: "24px 40px 48px" }}>
        <h1 style={{ fontSize: 26, fontWeight: 700, margin: "0 0 6px" }}>Olá, {user.username || "aluno"} 👋</h1>
        <p style={{ color: t.muted, fontSize: 15, margin: "0 0 24px" }}>Continue aprendendo ou entre em uma nova trilha.</p>

        {/* progress summary — distinguishes the dashboard from the plain trail list */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 16, marginBottom: 26 }}>
          <StatCard icon={ICONS.trail} label="Trilhas em andamento" value={inProgress.length} />
          <StatCard icon={ICONS.chart} label="Blocos concluídos" value={`${totals.passed}/${totals.blocks}`} />
          <StatCard icon={ICONS.user} label="Trilhas concluídas" value={completedTrails} accent={completedTrails ? "#1f9d6b" : null} />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 18, marginBottom: 28 }}>
          {featured ? (
            <Card style={{ padding: "22px 24px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em", color: t.blueBtn }}>Continuar aprendendo</div>
                <h2 style={{ fontSize: 22, fontWeight: 700, margin: "8px 0 4px" }}>{featured.title}</h2>
                <div style={{ color: t.muted, fontSize: 14 }}>{featured.course_title} · {featured.block_count} blocos</div>
                {featuredPerf && featuredPerf.blocks_total > 0 && (
                  <div style={{ marginTop: 14 }}>
                    <div style={{ height: 8, background: t.surfaceAlt, borderRadius: 4, overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${(featuredPerf.blocks_passed / featuredPerf.blocks_total) * 100}%`, background: "#1f9d6b", borderRadius: 4 }} />
                    </div>
                    <div style={{ fontSize: 12.5, color: t.muted, marginTop: 6 }}>{featuredPerf.blocks_passed} de {featuredPerf.blocks_total} blocos concluídos</div>
                  </div>
                )}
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

        {/* a short "pick up where you left off" — full list lives in Minhas Trilhas */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "0 0 14px" }}>
          <h2 style={{ fontSize: 17, fontWeight: 700, margin: 0 }}>Continue de onde parou</h2>
          {items && items.length > 0 && <Button variant="ghost" onClick={() => navigate("/minhas-trilhas")}>Ver todas as trilhas →</Button>}
        </div>
        {items === null ? <EmptyCard text="Carregando…" />
          : inProgress.length === 0 ? <EmptyCard text={items.length ? "Tudo concluído por aqui! 🎉 Entre em uma nova trilha." : "Nenhuma trilha ainda — use um código para entrar."} />
            : <PathGrid>{inProgress.slice(0, 3).map((p) => <PathCard key={p.enrollment_id} p={p}
                onClick={() => navigate(`/trilha/${p.enrollment_id}/${p.path_id}`)} />)}</PathGrid>}
      </div>
    </LearnerShell>
  );
}

export default function HomePage() {
  const user = currentUser() || {};
  return user.role === "learner" ? <LearnerHome /> : <EducatorHome />;
}
