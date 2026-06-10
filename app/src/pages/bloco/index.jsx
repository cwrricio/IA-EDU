// Block Player (#20) — drives a learner through a Block against the real runtime:
// diagnostic -> banding/route -> content slides -> evaluative -> pass | regenerate.
import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api, { currentUser, clearSession } from "../../services/api";
import { useTheme, FONT, Owl, Card, Button, Icon, ICONS, RoleChip, ThemeToggle, Pill } from "../../ui";

function Quiz({ questions, onSubmit, submitting, label }) {
  const { t } = useTheme();
  const [sel, setSel] = useState({});
  const all = questions.every((_, i) => sel[i] != null);
  return (
    <div>
      <div style={{ display: "grid", gap: 22 }}>
        {questions.map((q, i) => (
          <div key={q.id}>
            <div style={{ fontSize: 16.5, fontWeight: 600, margin: "0 0 12px" }}>{i + 1}. {q.body}</div>
            <div style={{ display: "grid", gap: 8 }}>
              {q.alternatives.map((a) => {
                const chosen = sel[i] === a.position;
                return (
                  <button key={a.position} onClick={() => setSel({ ...sel, [i]: a.position })}
                    style={{ display: "flex", alignItems: "center", gap: 12, textAlign: "left", border: `2px solid ${chosen ? t.blueBtn : t.line}`, background: chosen ? t.blueSoft : t.surface, borderRadius: 11, padding: "11px 14px", fontSize: 15, color: t.text, cursor: "pointer" }}>
                    <span style={{ width: 24, height: 24, borderRadius: 7, border: `1px solid ${t.line}`, display: "grid", placeItems: "center", fontWeight: 700, fontSize: 13, color: t.muted, flex: "0 0 24px" }}>{a.position + 1}</span>
                    {a.body}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 22, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 13.5, color: t.muted }}>{Object.keys(sel).length}/{questions.length} respondidas</span>
        <Button onClick={() => onSubmit(questions.map((_, i) => sel[i]))} style={{ opacity: all && !submitting ? 1 : 0.5 }}>
          {submitting ? "Enviando…" : label}
        </Button>
      </div>
    </div>
  );
}

const CW = 1280, CH = 720; // matches the editor canvas design space

// Render a designed slide (slides.layout) exactly as authored, scaled to fit.
function LayoutSlide({ layout }) {
  return (
    <div style={{ width: "100%", aspectRatio: "16 / 9", background: layout.background || "#fff",
      borderRadius: 12, position: "relative", overflow: "hidden", boxShadow: "0 8px 30px rgba(0,0,0,.12)" }}>
      {/* scale the 1280x720 design space to 100% via cqw units */}
      <div style={{ position: "absolute", inset: 0, containerType: "size" }}>
        {(layout.elements || []).map((el) => {
          const common = { position: "absolute", left: `${(el.x / CW) * 100}%`, top: `${(el.y / CH) * 100}%`,
            width: `${(el.w / CW) * 100}%`, height: `${(el.h / CH) * 100}%`, boxSizing: "border-box", overflow: "hidden" };
          const fs = `${(el.fontSize || 24) / CW * 100}cqw`;
          const txt = { fontSize: fs, fontFamily: el.fontFamily || "Inter", color: el.color || "#0f172a",
            fontWeight: el.bold ? 700 : 400, fontStyle: el.italic ? "italic" : "normal", textAlign: el.align || "left",
            lineHeight: 1.3, whiteSpace: "pre-wrap" };
          if (el.type === "heading" || el.type === "text") return <div key={el.id} style={{ ...common, ...txt }}>{el.text}</div>;
          if (el.type === "list") return <ul key={el.id} style={{ ...common, ...txt, paddingLeft: "2.5%", margin: 0, lineHeight: 1.6 }}>{(el.items || []).map((it, i) => <li key={i}>{it}</li>)}</ul>;
          if (el.type === "image") return el.url ? <img key={el.id} src={el.url} alt="" style={{ ...common, objectFit: el.fit || "cover" }} /> : null;
          return null; // quiz elements render via the dedicated quiz phase
        })}
      </div>
    </div>
  );
}

function ContentSlide({ stage }) {
  const { t } = useTheme();
  if (stage.layout && Array.isArray(stage.layout.elements) && stage.layout.elements.length) {
    return <LayoutSlide layout={stage.layout} />;
  }
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14, color: t.muted, fontSize: 14, fontWeight: 600 }}>
        <Owl size={28} /> {stage.title || "Conteúdo"}
      </div>
      {stage.title && <h1 style={{ fontSize: 30, fontWeight: 700, letterSpacing: "-.5px", margin: "0 0 16px" }}>{stage.title}</h1>}
      {stage.body && <p style={{ fontSize: 18, lineHeight: 1.65, margin: "0 0 16px" }}>{stage.body}</p>}
      {Array.isArray(stage.bullets) && stage.bullets.length > 0 && (
        <ul style={{ fontSize: 17, lineHeight: 1.8, paddingLeft: 22 }}>{stage.bullets.map((bb, i) => <li key={i}>{typeof bb === "string" ? bb : bb.text || JSON.stringify(bb)}</li>)}</ul>
      )}
      {Array.isArray(stage.images) && stage.images.length > 0 && (
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 18 }}>
          {stage.images.map((im) => (
            <img key={im.id} src={im.url} alt={im.alt_text || ""}
              style={{ maxWidth: "100%", maxHeight: 320, borderRadius: 12, border: `1px solid ${t.line}` }} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function BlockPlayer() {
  const { t } = useTheme();
  const { enrollmentId, blockId } = useParams();
  const navigate = useNavigate();
  const user = currentUser() || {};
  const [view, setView] = useState(null);
  const [phase, setPhase] = useState("diagnostic"); // diagnostic|content|evaluative|result|skipped
  const [ci, setCi] = useState(0);                   // content slide index
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);        // {profile,route} | {passed} | {regen}

  const load = useCallback(() => {
    api.getBlock(enrollmentId, blockId).then(setView).catch(() => setView({ error: true }));
  }, [enrollmentId, blockId]);
  useEffect(load, [load]);

  const stages = view?.stages || [];
  const diagnostic = stages.find((s) => s.quiz?.kind === "diagnostic");
  const evaluative = stages.find((s) => s.quiz?.kind === "evaluative");
  const content = stages.filter((s) => !s.quiz);

  const goContent = (d) => setCi((p) => Math.max(0, Math.min(content.length - 1, p + d)));
  useEffect(() => {
    if (phase !== "content") return;
    const onKey = (e) => { if (e.key === "ArrowRight") goContent(1); else if (e.key === "ArrowLeft") goContent(-1); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, content.length]);

  const submitDiagnostic = async (selected) => {
    setBusy(true);
    try {
      const r = await api.submitDiagnostic(enrollmentId, blockId, selected);
      setResult(r);
      setPhase(r.route === "skip" ? "skipped" : "content");
    } finally { setBusy(false); }
  };
  const submitEvaluative = async (selected) => {
    setBusy(true);
    try { setResult(await api.submitEvaluative(enrollmentId, blockId, selected)); setPhase("result"); }
    finally { setBusy(false); }
  };
  const regenerate = async () => {
    setBusy(true);
    try {
      const r = await api.regenerateBlock(enrollmentId, blockId);
      // Re-fetch so the learner sees the re-taught content + its own evaluative (#11/#12).
      const fresh = await api.getBlock(enrollmentId, blockId);
      setView(fresh);
      setResult({ regen: r });
      setCi(0); setPhase("content");
    } catch {
      setResult({ regenError: true });
    } finally { setBusy(false); }
  };

  const Frame = ({ children }) => (
    <div style={{ minHeight: "100vh", background: t.bg, fontFamily: FONT, color: t.text, display: "flex", flexDirection: "column" }}>
      <header style={{ background: t.blueBar, color: "#fff", padding: "14px 24px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <button onClick={() => navigate(-1)} style={{ border: 0, background: "transparent", color: "#fff", cursor: "pointer", display: "grid", placeItems: "center" }}><Icon d={ICONS.back} size={22} /></button>
          <div><div style={{ fontSize: 18, fontWeight: 700 }}>{view?.block?.title || "Bloco"}</div></div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}><RoleChip role="aluno" name={user.username} /><ThemeToggle /><Button variant="ghost" onClick={() => { clearSession(); navigate("/login"); }}>Sair</Button></div>
      </header>
      <div style={{ flex: 1, display: "grid", placeItems: "center", padding: "26px 16px" }}>
        <div style={{ width: "100%", maxWidth: 860 }}>{children}</div>
      </div>
    </div>
  );

  if (!view) return <Frame><Card style={{ padding: 40, textAlign: "center", color: t.muted }}>Carregando…</Card></Frame>;
  if (view.error) return <Frame><Card style={{ padding: 40, textAlign: "center", color: t.muted }}>Não foi possível abrir o bloco.</Card></Frame>;

  return (
    <Frame>
      {phase === "diagnostic" && (diagnostic ? (
        <Card style={{ padding: "28px 30px" }}>
          <h2 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 4px" }}>Diagnóstico</h2>
          <p style={{ color: t.muted, fontSize: 14.5, margin: "0 0 20px" }}>Vamos medir seu ponto de partida neste bloco.</p>
          <Quiz questions={diagnostic.quiz.questions} onSubmit={submitDiagnostic} submitting={busy} label="Enviar diagnóstico" />
        </Card>
      ) : <Card style={{ padding: 30 }}>Este bloco não tem diagnóstico. <Button onClick={() => setPhase("content")} style={{ marginLeft: 12 }}>Ir ao conteúdo</Button></Card>)}

      {phase === "skipped" && (
        <Card style={{ padding: 40, textAlign: "center" }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}><Pill status="alta" /></div>
          <h2 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 8px" }}>Você já domina este bloco! 🎉</h2>
          <p style={{ color: t.muted, fontSize: 15, margin: "0 0 22px" }}>Seu diagnóstico foi {Math.round(result?.score ?? 0)}% — pode pular direto.</p>
          <Button onClick={() => navigate(-1)}>Voltar aos blocos</Button>
        </Card>
      )}

      {phase === "content" && (
        <div>
          {result?.regen && (
            <div style={{ background: t.blueSoft, color: t.blueBtn, borderRadius: 10, padding: "10px 14px", fontSize: 14, marginBottom: 14 }}>
              Nova versão gerada com a abordagem: <b>{result.regen.approach}</b>. Revise e tente a avaliação de novo.
            </div>
          )}
          <Card style={{ padding: "28px 30px", minHeight: 320 }}>
            {content.length ? <ContentSlide stage={content[ci]} /> : <p style={{ color: t.muted }}>Sem conteúdo textual neste bloco.</p>}
          </Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 16 }}>
            <Button variant="ghost" onClick={() => goContent(-1)} style={{ opacity: ci === 0 ? 0.4 : 1 }}>‹ Anterior</Button>
            <span style={{ fontSize: 13.5, color: t.muted }}>{content.length ? `${ci + 1} / ${content.length}` : ""} · ← → navegam</span>
            {ci < content.length - 1
              ? <Button onClick={() => goContent(1)}>Próximo ›</Button>
              : <Button onClick={() => setPhase("evaluative")}>Ir para a avaliação →</Button>}
          </div>
        </div>
      )}

      {phase === "evaluative" && (evaluative ? (
        <Card style={{ padding: "28px 30px" }}>
          <h2 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 4px" }}>Avaliação</h2>
          <p style={{ color: t.muted, fontSize: 14.5, margin: "0 0 20px" }}>Mostre o que aprendeu (≥ 60% aprova).</p>
          <Quiz questions={evaluative.quiz.questions} onSubmit={submitEvaluative} submitting={busy} label="Enviar avaliação" />
        </Card>
      ) : <Card style={{ padding: 30 }}>Este bloco não tem avaliação.</Card>)}

      {phase === "result" && (
        <Card style={{ padding: 40, textAlign: "center" }}>
          <h2 style={{ fontSize: 24, fontWeight: 700, margin: "0 0 8px" }}>{result?.passed ? "Aprovado! 🎉" : "Ainda não foi dessa vez"}</h2>
          <p style={{ color: t.muted, fontSize: 15, margin: "0 0 22px" }}>
            Sua nota: {Math.round(result?.score ?? 0)}%.
            {result?.passed ? " Bloco concluído." : " Vamos gerar uma nova explicação com outra abordagem."}
          </p>
          {result?.regenError && <p style={{ color: t.warn[1], fontSize: 14, marginTop: -12, marginBottom: 16 }}>Não foi possível regenerar agora (verifique a chave do professor).</p>}
          {result?.passed
            ? <Button onClick={() => navigate(-1)}>Voltar aos blocos</Button>
            : <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
                <Button variant="ghost" onClick={() => { setPhase("evaluative"); }}>Tentar de novo</Button>
                <Button onClick={regenerate} style={{ opacity: busy ? 0.6 : 1 }}>{busy ? "Gerando…" : "Gerar nova versão"}</Button>
              </div>}
        </Card>
      )}
    </Frame>
  );
}
