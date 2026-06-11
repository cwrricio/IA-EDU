// Monitorar → trail drill-down as a DEDICATED page (#2): keeps the educator shell/sidebar.
// Per learner → block → attempt → question grid (correct / incorrect / blank).
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../../services/api";
import EducatorShell from "../../components/EducatorShell";
import { useTheme, Card, Button } from "../../ui";

const QSTATUS = { correct: ["#1f9d6b", "✓"], incorrect: ["#ef4444", "✕"], blank: ["#94a3b8", "·"] };

export default function TrilhaDetalhePage() {
  const { t } = useTheme();
  const { pathId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  useEffect(() => { api.getPathAttemptDetail(pathId).then(setData).catch(() => setData({ learners: [] })); }, [pathId]);

  return (
    <EducatorShell active="Monitorar">
      <div style={{ padding: "24px 40px 48px" }}>
        <Button variant="ghost" onClick={() => navigate("/monitorar")} style={{ marginBottom: 14 }}>← Voltar ao monitoramento</Button>
        <h1 style={{ fontSize: 27, fontWeight: 700, margin: "0 0 2px", letterSpacing: "-.4px" }}>{data?.path_title || "Trilha"}</h1>
        <p style={{ color: t.muted, fontSize: 15, margin: "6px 0 18px" }}>Detalhe das tentativas — questão por questão.</p>

        <div style={{ display: "flex", gap: 18, fontSize: 13.5, color: t.muted, marginBottom: 18 }}>
          <span><b style={{ color: "#1f9d6b" }}>✓</b> correta</span>
          <span><b style={{ color: "#ef4444" }}>✕</b> incorreta</span>
          <span><b style={{ color: "#94a3b8" }}>·</b> em branco</span>
        </div>

        {!data ? <Card style={{ padding: 40, textAlign: "center", color: t.muted }}>Carregando…</Card>
          : data.learners.length === 0 ? <Card style={{ padding: 40, textAlign: "center", color: t.muted }}>Nenhuma tentativa de avaliativo registrada ainda.</Card>
            : data.learners.map((lr) => (
              <Card key={lr.learner_id} style={{ padding: "18px 22px", marginBottom: 16 }}>
                <div style={{ fontWeight: 700, fontSize: 15.5, marginBottom: 12 }}>{lr.email}</div>
                {lr.blocks.map((bk) => (
                  <div key={bk.block_id} style={{ border: `1px solid ${t.line}`, borderRadius: 10, padding: "12px 16px", marginBottom: 10 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 10 }}>{bk.sort_order + 1}. {bk.title}</div>
                    {bk.attempts.map((a, ai) => (
                      <div key={ai} style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", borderTop: ai ? `1px solid ${t.line}` : "none", paddingTop: ai ? 10 : 0, marginTop: ai ? 10 : 0 }}>
                        <span style={{ fontSize: 13, color: t.muted, minWidth: 84 }}>Tentativa {a.cycle + 1}</span>
                        <span style={{ fontSize: 13, fontWeight: 700, color: a.passed ? "#1f7a45" : "#b45309" }}>{Math.round(a.score)}% {a.passed ? "✓" : ""}</span>
                        <span style={{ fontSize: 12.5, color: t.muted }}>{a.correct}✓ · {a.incorrect}✕ · {a.blank}·</span>
                        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                          {a.questions.map((q) => {
                            const [c, ch] = QSTATUS[q.status] || QSTATUS.blank;
                            return <span key={q.index} title={`Q${q.index + 1}: marcou ${q.selected == null ? "—" : q.selected}, correta ${q.correct}`}
                              style={{ width: 22, height: 22, borderRadius: 5, background: `${c}22`, color: c, fontSize: 12.5, fontWeight: 800, display: "grid", placeItems: "center" }}>{ch}</span>;
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </Card>
            ))}
      </div>
    </EducatorShell>
  );
}
