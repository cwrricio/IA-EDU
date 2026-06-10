// Monitorar Desempenho (#21) — class analytics for the educator.
// Two views: Por Trilha (block-level band distribution) and Por Aluno (per-learner status).
import { useState, useEffect, Fragment } from "react";
import api from "../../services/api";
import EducatorShell from "../../components/EducatorShell";
import { useTheme, Card, Button, Tabs } from "../../ui";

const BAND_COLOR = { alta: "#1f9d6b", regular: "#f59e0b", dificuldade: "#ef4444", undiagnosed: "#9ca3af" };
const BAND_LABEL = { alta: "Alta", regular: "Regular", dificuldade: "Dificuldade", undiagnosed: "Não diagnosticado" };

function BandBar({ bands, total }) {
  const { t } = useTheme();
  if (!total) return <span style={{ fontSize: 12, color: t.muted }}>Sem alunos</span>;
  return (
    <div style={{ display: "flex", gap: 5, alignItems: "center", flexWrap: "wrap" }}>
      {Object.entries(bands).map(([k, v]) => v > 0 && (
        <div key={k} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12.5 }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: BAND_COLOR[k], display: "inline-block" }} />
          <span style={{ color: BAND_COLOR[k], fontWeight: 600 }}>{v}</span>
          <span style={{ color: "#9ca3af" }}>{BAND_LABEL[k]}</span>
        </div>
      ))}
    </div>
  );
}

function AttentionBadge({ status }) {
  const ok = status === "ok";
  return (
    <span style={{
      fontSize: 12, fontWeight: 700,
      color: ok ? "#1f7a45" : "#b45309",
      background: ok ? "#e4f5ea" : "#fef3c7",
      padding: "3px 10px", borderRadius: 999
    }}>
      {ok ? "● Em dia" : "● Atenção"}
    </span>
  );
}

function PorTrilha({ stats, t, onOpenDetail }) {
  if (!stats) return <div style={{ color: t.muted, marginTop: 24 }}>Carregando…</div>;
  if (!stats.length) return (
    <Card style={{ padding: 40, textAlign: "center", color: t.muted, marginTop: 24 }}>
      Nenhuma trilha com turmas encontrada.
    </Card>
  );

  return (
    <div style={{ display: "grid", gap: 20, marginTop: 24 }}>
      {stats.map((path) => (
        <Card key={path.path_id} style={{ padding: "20px 24px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 700, margin: "0 0 2px" }}>{path.path_title}</h2>
              <div style={{ fontSize: 13.5, color: t.muted }}>{path.learner_count} aluno(s)</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {path.blocks.some(b => b.attention_count > 0) && (
                <span style={{ fontSize: 12, fontWeight: 700, color: "#b45309", background: "#fef3c7", padding: "3px 10px", borderRadius: 999 }}>
                  {path.blocks.reduce((s, b) => s + b.attention_count, 0)} em atenção
                </span>
              )}
              <Button variant="ghost" onClick={() => onOpenDetail(path)}>Ver detalhe →</Button>
            </div>
          </div>

          {!path.blocks.length ? (
            <div style={{ fontSize: 13.5, color: t.muted }}>Nenhum bloco nesta trilha.</div>
          ) : (
            <div style={{ borderTop: `1px solid ${t.line}`, paddingTop: 12 }}>
              <div style={{ display: "grid", gridTemplateColumns: "auto 1fr auto", gap: "8px 16px", alignItems: "center" }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: t.muted, textTransform: "uppercase", letterSpacing: ".05em" }}>#</span>
                <span style={{ fontSize: 11, fontWeight: 700, color: t.muted, textTransform: "uppercase", letterSpacing: ".05em" }}>Bloco</span>
                <span style={{ fontSize: 11, fontWeight: 700, color: t.muted, textTransform: "uppercase", letterSpacing: ".05em" }}>Distribuição de banda</span>

                {path.blocks.map((block, i) => (
                  <Fragment key={block.block_id}>
                    <span style={{ fontSize: 13, color: t.muted, borderTop: i ? `1px solid ${t.line}` : "none", paddingTop: i ? 8 : 0 }}>{block.sort_order + 1}</span>
                    <div style={{ borderTop: i ? `1px solid ${t.line}` : "none", paddingTop: i ? 8 : 0 }}>
                      <div style={{ fontSize: 14.5, fontWeight: 500 }}>{block.title}</div>
                      <div style={{ fontSize: 12, color: t.muted, marginTop: 2 }}>
                        {block.passed}/{block.learner_count} aprovados
                        {block.attention_count > 0 && <span style={{ color: "#b45309", marginLeft: 10 }}>● {block.attention_count} em atenção</span>}
                      </div>
                    </div>
                    <div style={{ borderTop: i ? `1px solid ${t.line}` : "none", paddingTop: i ? 8 : 0 }}>
                      <BandBar bands={block.bands} total={block.learner_count} />
                    </div>
                  </Fragment>
                ))}
              </div>
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}

function PorAluno({ learners, t }) {
  const sorted = [...learners].sort((a, b) => (a.status === "attention" ? -1 : 1));

  if (!learners.length) return (
    <Card style={{ padding: 40, textAlign: "center", color: t.muted, marginTop: 24 }}>
      Nenhum aluno matriculado.
    </Card>
  );

  return (
    <Card style={{ marginTop: 24, overflow: "hidden" }}>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
          <thead>
            <tr style={{ borderBottom: `1px solid ${t.line}`, background: t.surfaceAlt }}>
              {["Aluno", "Trilha", "Status", "Progresso"].map(h => (
                <th key={h} style={{ textAlign: "left", padding: "12px 20px", fontSize: 12, fontWeight: 700, color: t.muted, textTransform: "uppercase", letterSpacing: ".05em" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((l, i) => (
              <tr key={`${l.learner_id}-${l.path_id}`} style={{ borderBottom: i < sorted.length - 1 ? `1px solid ${t.line}` : "none" }}>
                <td style={{ padding: "14px 20px", fontWeight: 500 }}>{l.email}</td>
                <td style={{ padding: "14px 20px", color: t.muted }}>{l.path_title}</td>
                <td style={{ padding: "14px 20px" }}><AttentionBadge status={l.status} /></td>
                <td style={{ padding: "14px 20px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{ flex: 1, maxWidth: 120, height: 6, background: t.surfaceAlt, borderRadius: 3, overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${l.blocks_total ? (l.blocks_passed / l.blocks_total) * 100 : 0}%`, background: "#1f9d6b", borderRadius: 3 }} />
                    </div>
                    <span style={{ fontSize: 13, color: t.muted }}>{l.blocks_passed}/{l.blocks_total}</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function BriefingCard({ briefing, onResolve, t }) {
  return (
    <div style={{ background: "#fef9ec", border: "1px solid #fcd34d", borderRadius: 10, padding: "14px 16px", marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#92400e", marginBottom: 4 }}>
            ● {briefing.learner_email} — {briefing.block_title}
            <span style={{ fontWeight: 400, color: "#b45309", marginLeft: 8 }}>({briefing.path_title})</span>
          </div>
          <div style={{ fontSize: 14, color: "#451a03", lineHeight: 1.5 }}>{briefing.briefing}</div>
        </div>
        <button onClick={() => onResolve(briefing.id)} style={{ border: "1px solid #fcd34d", background: "#fff", borderRadius: 7, padding: "5px 12px", fontSize: 12, fontWeight: 600, color: "#92400e", cursor: "pointer", whiteSpace: "nowrap" }}>
          Resolver ✓
        </button>
      </div>
    </div>
  );
}

// Trail drill-down (#15/#21): per-learner, per-block, per-attempt, question-by-question.
const QSTATUS = { correct: ["#1f9d6b", "✓"], incorrect: ["#ef4444", "✕"], blank: ["#94a3b8", "·"] };

function TrailDetailModal({ path, onClose }) {
  const { t } = useTheme();
  const [data, setData] = useState(null);
  useEffect(() => { api.getPathAttemptDetail(path.path_id).then(setData).catch(() => setData({ learners: [] })); }, [path.path_id]);
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", display: "grid", placeItems: "center", zIndex: 80, padding: 24 }}>
      <Card onClick={(e) => e.stopPropagation()} style={{ width: 880, maxWidth: "100%", maxHeight: "88vh", overflow: "auto", padding: 0 }}>
        <div style={{ position: "sticky", top: 0, background: t.surface, borderBottom: `1px solid ${t.line}`, padding: "16px 22px", display: "flex", justifyContent: "space-between", alignItems: "center", zIndex: 1 }}>
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>{path.path_title}</h2>
            <div style={{ fontSize: 12.5, color: t.muted, marginTop: 2 }}>Detalhe das tentativas — questão por questão</div>
          </div>
          <button onClick={onClose} style={{ border: 0, background: "transparent", fontSize: 22, cursor: "pointer", color: t.muted }}>×</button>
        </div>
        <div style={{ padding: "18px 22px", display: "grid", gap: 8, fontSize: 13, color: t.muted }}>
          <div style={{ display: "flex", gap: 16 }}>
            <span><b style={{ color: "#1f9d6b" }}>✓</b> correta</span>
            <span><b style={{ color: "#ef4444" }}>✕</b> incorreta</span>
            <span><b style={{ color: "#94a3b8" }}>·</b> em branco</span>
          </div>
        </div>
        <div style={{ padding: "0 22px 22px" }}>
          {!data ? <div style={{ color: t.muted, padding: 20 }}>Carregando…</div>
            : data.learners.length === 0 ? <div style={{ color: t.muted, padding: 20 }}>Nenhuma tentativa de avaliativo registrada ainda.</div>
              : data.learners.map((lr) => (
                <div key={lr.learner_id} style={{ marginBottom: 18 }}>
                  <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 8 }}>{lr.email}</div>
                  {lr.blocks.map((bk) => (
                    <div key={bk.block_id} style={{ border: `1px solid ${t.line}`, borderRadius: 10, padding: "10px 14px", marginBottom: 8 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 8 }}>{bk.sort_order + 1}. {bk.title}</div>
                      {bk.attempts.map((a, ai) => (
                        <div key={ai} style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", borderTop: ai ? `1px solid ${t.line}` : "none", paddingTop: ai ? 8 : 0, marginTop: ai ? 8 : 0 }}>
                          <span style={{ fontSize: 12.5, color: t.muted, minWidth: 78 }}>Tentativa {a.cycle + 1}</span>
                          <span style={{ fontSize: 12.5, fontWeight: 700, color: a.passed ? "#1f7a45" : "#b45309" }}>{Math.round(a.score)}% {a.passed ? "✓" : ""}</span>
                          <span style={{ fontSize: 12, color: t.muted }}>{a.correct}✓ · {a.incorrect}✕ · {a.blank}·</span>
                          <div style={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
                            {a.questions.map((q) => {
                              const [c, ch] = QSTATUS[q.status] || QSTATUS.blank;
                              return <span key={q.index} title={`Q${q.index + 1}: marcou ${q.selected == null ? "—" : q.selected}, correta ${q.correct}`}
                                style={{ width: 20, height: 20, borderRadius: 5, background: `${c}22`, color: c, fontSize: 12, fontWeight: 800, display: "grid", placeItems: "center" }}>{ch}</span>;
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ))}
        </div>
      </Card>
    </div>
  );
}

export default function MonitorarPage() {
  const { t } = useTheme();
  const [stats, setStats] = useState(null);
  const [briefings, setBriefings] = useState([]);
  const [tab, setTab] = useState("trilha");
  const [detailPath, setDetailPath] = useState(null);

  useEffect(() => {
    api.getClassStats().then(setStats).catch(() => setStats([]));
    api.getMyBriefings().then(setBriefings).catch(() => setBriefings([]));
  }, []);

  const resolveBriefing = async (id) => {
    await api.resolveBriefing(id).catch(() => {});
    setBriefings((prev) => prev.filter((b) => b.id !== id));
  };

  const allLearners = (stats || []).flatMap((p) =>
    p.learners.map((l) => ({ ...l, path_title: p.path_title, path_id: p.path_id }))
  );

  const attentionTotal = allLearners.filter((l) => l.status === "attention").length;

  return (
    <EducatorShell active="Monitorar">
      <div style={{ padding: "24px 40px 48px" }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 20 }}>
          <div>
            <h1 style={{ fontSize: 27, fontWeight: 700, margin: 0, letterSpacing: "-.4px" }}>Monitorar</h1>
            <p style={{ color: t.muted, fontSize: 15, margin: "6px 0 0" }}>Acompanhe o desempenho das suas turmas.</p>
          </div>
          {attentionTotal > 0 && (
            <span style={{ fontSize: 14, fontWeight: 700, color: "#b45309", background: "#fef3c7", padding: "7px 16px", borderRadius: 10 }}>
              ● {attentionTotal} aluno(s) precisam de atenção
            </span>
          )}
        </div>

        <Tabs tabs={[["trilha", "Por Trilha"], ["aluno", "Por Aluno"]]} value={tab} onChange={setTab} />

        {briefings.length > 0 && (
          <div style={{ marginTop: 24 }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 12px", color: "#b45309" }}>
              Alertas do Macro Agente ({briefings.length})
            </h2>
            {briefings.map((b) => <BriefingCard key={b.id} briefing={b} onResolve={resolveBriefing} t={t} />)}
          </div>
        )}

        {tab === "trilha" && <PorTrilha stats={stats} t={t} onOpenDetail={setDetailPath} />}
        {tab === "aluno" && <PorAluno learners={allLearners} t={t} />}
      </div>
      {detailPath && <TrailDetailModal path={detailPath} onClose={() => setDetailPath(null)} />}
    </EducatorShell>
  );
}
