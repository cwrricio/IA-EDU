// Meu Desempenho — the learner's own history/progress across enrolled trails.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import LearnerShell from "../../components/LearnerShell";
import { useTheme, Card } from "../../ui";

const BAND = { alta: ["Alta", "#1f9d6b"], regular: ["Regular", "#f59e0b"], dificuldade: ["Dificuldade", "#ef4444"] };

export default function DesempenhoPage() {
  const { t } = useTheme();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  useEffect(() => { api.getPerformance().then(setData).catch(() => setData({ trails: [], totals: { blocks: 0, passed: 0 } })); }, []);

  return (
    <LearnerShell active="Meu Desempenho">
      <div style={{ padding: "24px 40px 48px" }}>
        <h1 style={{ fontSize: 26, fontWeight: 700, margin: 0 }}>Meu desempenho</h1>
        <p style={{ color: t.muted, fontSize: 15, margin: "6px 0 22px" }}>Seu progresso e histórico por trilha.</p>

        {data === null ? <Card style={{ padding: 40, textAlign: "center", color: t.muted }}>Carregando…</Card>
          : (
            <>
              <Card style={{ padding: "18px 22px", marginBottom: 20, display: "flex", gap: 36 }}>
                <div><div style={{ fontSize: 26, fontWeight: 800 }}>{data.totals.passed}/{data.totals.blocks}</div><div style={{ fontSize: 13, color: t.muted }}>blocos concluídos</div></div>
                <div><div style={{ fontSize: 26, fontWeight: 800 }}>{data.trails.length}</div><div style={{ fontSize: 13, color: t.muted }}>trilhas</div></div>
              </Card>

              {data.trails.length === 0 ? <Card style={{ padding: 40, textAlign: "center", color: t.muted }}>Você ainda não tem atividade. Entre numa trilha para começar.</Card>
                : <div style={{ display: "grid", gap: 18 }}>
                    {data.trails.map((tr) => (
                      <Card key={tr.enrollment_id} style={{ padding: "18px 22px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                          <div>
                            <h2 style={{ fontSize: 17, fontWeight: 700, margin: 0 }}>{tr.path_title}</h2>
                            <div style={{ fontSize: 13, color: t.muted, marginTop: 2 }}>{tr.blocks_passed}/{tr.blocks_total} blocos concluídos</div>
                          </div>
                          <button onClick={() => navigate(`/trilha/${tr.enrollment_id}/${tr.path_id}`)} style={{ border: `1px solid ${t.line}`, background: t.surfaceAlt, color: t.text, borderRadius: 9, padding: "8px 14px", fontSize: 13.5, fontWeight: 600, cursor: "pointer" }}>Abrir →</button>
                        </div>
                        {/* progress bar */}
                        <div style={{ height: 8, background: t.surfaceAlt, borderRadius: 4, overflow: "hidden", marginBottom: 14 }}>
                          <div style={{ height: "100%", width: `${tr.blocks_total ? (tr.blocks_passed / tr.blocks_total) * 100 : 0}%`, background: "#1f9d6b" }} />
                        </div>
                        <div style={{ display: "grid", gap: 6 }}>
                          {tr.blocks.map((b) => {
                            const band = BAND[b.band];
                            return (
                              <div key={b.block_id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderTop: `1px solid ${t.line}`, paddingTop: 6, fontSize: 14 }}>
                                <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                  <span style={{ width: 20, color: t.muted, fontSize: 12 }}>{b.sort_order + 1}</span>{b.title}
                                </span>
                                <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                  {band && <span style={{ fontSize: 12, color: band[1] }}>● {band[0]}</span>}
                                  {b.attempts > 0 && <span style={{ fontSize: 12, color: t.muted }}>{b.attempts} tent.</span>}
                                  <span style={{ fontSize: 12, fontWeight: 700, color: b.passed ? "#1f7a45" : t.muted, background: b.passed ? "#e4f5ea" : t.surfaceAlt, padding: "2px 9px", borderRadius: 999 }}>{b.passed ? "Concluído" : "Pendente"}</span>
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </Card>
                    ))}
                  </div>}
            </>
          )}
      </div>
    </LearnerShell>
  );
}
