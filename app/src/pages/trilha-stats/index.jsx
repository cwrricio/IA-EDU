// Per-trail tracking (#21) — statistics + student follow-up for ONE published trail.
// Reached from "Gerenciar Trilhas" by clicking a published trilha.
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../../services/api";
import EducatorShell from "../../components/EducatorShell";
import ShareTrail from "../../components/ShareTrail";
import { useTheme, Card, Button } from "../../ui";

const BAND_COLOR = { alta: "#1f9d6b", regular: "#f59e0b", dificuldade: "#ef4444", undiagnosed: "#9ca3af" };
const BAND_LABEL = { alta: "Alta", regular: "Regular", dificuldade: "Dificuldade", undiagnosed: "Sem diagnóstico" };

function BandBar({ bands }) {
  const { t } = useTheme();
  const entries = Object.entries(bands).filter(([, v]) => v > 0);
  if (!entries.length) return <span style={{ fontSize: 12, color: t.muted }}>—</span>;
  return (
    <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
      {entries.map(([k, v]) => (
        <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12.5 }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: BAND_COLOR[k] }} />
          <b style={{ color: BAND_COLOR[k] }}>{v}</b><span style={{ color: "#94a3b8" }}>{BAND_LABEL[k]}</span>
        </span>
      ))}
    </div>
  );
}

export default function TrilhaStatsPage() {
  const { t } = useTheme();
  const { pathId } = useParams();
  const navigate = useNavigate();
  const [path, setPath] = useState(undefined);   // undefined=loading, null=not found
  const [briefings, setBriefings] = useState([]);
  const [share, setShare] = useState(null);

  useEffect(() => {
    api.getClassStats()
      .then((stats) => setPath(stats.find((p) => String(p.path_id) === String(pathId)) || null))
      .catch(() => setPath(null));
    api.getMyBriefings().then((b) => setBriefings(b.filter((x) => String(x.path_id ?? "") === String(pathId)))).catch(() => {});
    api.getPathShare(pathId).then(setShare).catch(() => {});
  }, [pathId]);

  const resolveBriefing = async (id) => { await api.resolveBriefing(id).catch(() => {}); setBriefings((p) => p.filter((b) => b.id !== id)); };

  return (
    <EducatorShell active="Gerenciar Trilhas">
      <div style={{ padding: "24px 40px 48px" }}>
        <Button variant="ghost" onClick={() => navigate("/trilhas")} style={{ marginBottom: 14 }}>← Trilhas</Button>

        <h1 style={{ fontSize: 26, fontWeight: 700, margin: 0 }}>{path?.path_title || share?.path_title || "Trilha"}</h1>
        <p style={{ color: t.muted, fontSize: 15, margin: "6px 0 18px" }}>
          {path ? `${path.learner_count} aluno(s) · ${path.blocks.length} blocos · ` : ""}acompanhamento de desempenho
        </p>

        {share?.access_code && <div style={{ marginBottom: 22 }}><ShareTrail code={share.access_code} title={share.path_title} /></div>}

        {path === undefined ? <Card style={{ padding: 40, textAlign: "center", color: t.muted }}>Carregando…</Card>
          : path === null ? (
            <Card style={{ padding: 40, textAlign: "center", color: t.muted }}>
              Ainda não há alunos nesta trilha. Compartilhe o código acima para que entrem.
            </Card>
          ) : (
            <>
              {briefings.length > 0 && (
                <div style={{ marginBottom: 24 }}>
                  <h2 style={{ fontSize: 15, fontWeight: 700, color: "#b45309", margin: "0 0 10px" }}>Alertas do Macro Agente ({briefings.length})</h2>
                  {briefings.map((b) => (
                    <div key={b.id} style={{ background: "#fef9ec", border: "1px solid #fcd34d", borderRadius: 10, padding: "12px 14px", marginBottom: 8, display: "flex", justifyContent: "space-between", gap: 12 }}>
                      <div><b style={{ color: "#92400e", fontSize: 13 }}>● {b.learner_email} — {b.block_title}</b><div style={{ fontSize: 13.5, color: "#451a03", marginTop: 3 }}>{b.briefing}</div></div>
                      <button onClick={() => resolveBriefing(b.id)} style={{ border: "1px solid #fcd34d", background: "#fff", borderRadius: 7, padding: "5px 12px", fontSize: 12, fontWeight: 600, color: "#92400e", cursor: "pointer", whiteSpace: "nowrap" }}>Resolver ✓</button>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
                <Card style={{ padding: "18px 20px" }}>
                  <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 14px" }}>Desempenho por bloco</h2>
                  <div style={{ display: "grid", gap: 12 }}>
                    {path.blocks.map((b) => (
                      <div key={b.block_id} style={{ borderTop: `1px solid ${t.line}`, paddingTop: 10 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
                          <span style={{ fontWeight: 500 }}>{b.sort_order + 1}. {b.title}</span>
                          <span style={{ color: t.muted, fontSize: 13 }}>{b.passed}/{b.learner_count} aprovados</span>
                        </div>
                        <div style={{ marginTop: 6 }}><BandBar bands={b.bands} /></div>
                        {b.attention_count > 0 && <div style={{ fontSize: 12, color: "#b45309", marginTop: 4 }}>● {b.attention_count} em atenção</div>}
                      </div>
                    ))}
                  </div>
                </Card>

                <Card style={{ padding: "18px 20px" }}>
                  <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 14px" }}>Alunos</h2>
                  <div style={{ display: "grid", gap: 10 }}>
                    {path.learners.length === 0 && <div style={{ color: t.muted, fontSize: 14 }}>Nenhum aluno matriculado.</div>}
                    {[...path.learners].sort((a) => (a.status === "attention" ? -1 : 1)).map((l) => (
                      <div key={l.learner_id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderTop: `1px solid ${t.line}`, paddingTop: 10 }}>
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 500 }}>{l.email}</div>
                          <div style={{ fontSize: 12.5, color: t.muted }}>{l.blocks_passed}/{l.blocks_total} blocos</div>
                        </div>
                        <span style={{ fontSize: 12, fontWeight: 700, color: l.status === "ok" ? "#1f7a45" : "#b45309", background: l.status === "ok" ? "#e4f5ea" : "#fef3c7", padding: "3px 10px", borderRadius: 999 }}>
                          {l.status === "ok" ? "● Em dia" : "● Atenção"}
                        </span>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </>
          )}
      </div>
    </EducatorShell>
  );
}
