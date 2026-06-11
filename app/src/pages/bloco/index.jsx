// Block Player (#20) — drives a learner through a Block against the real runtime:
// diagnostic -> banding/route -> content slides -> evaluative -> pass | regenerate.
// Slides follow a standard design system (SlideShell): owl + trail + "x/x" chrome,
// blue identity, rounded light-blue blocks. Quiz = ONE question per slide.
import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api, { currentUser } from "../../services/api";
import { useTheme, FONT, Owl, Card, Button, Icon, ICONS, RoleChip, ThemeToggle, Pill } from "../../ui";

const CW = 1280, CH = 720; // matches the editor canvas design space
const LETTERS = ["A", "B", "C", "D", "E", "F"];

// ---------- slide design system ----------
// The consistent, NON-editable chrome around every slide: owl + trail name + kicker x/x.
export function SlideShell({ trail, kicker, current, total, children }) {
  const { t } = useTheme();
  return (
    <div style={{ background: t.surface, borderRadius: 18, border: `1px solid ${t.line}`, boxShadow: "0 12px 44px rgba(0,0,0,.10)", overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 24px", borderBottom: `1px solid ${t.line}` }}>
        <Owl size={26} />
        <span style={{ fontSize: 15, fontWeight: 700, color: t.text }}>{trail}</span>
        {kicker && <span style={{ fontSize: 13.5, color: t.muted }}>· {kicker}{total ? ` ${current}/${total}` : ""}</span>}
      </div>
      <div style={{ padding: "28px 32px" }}>{children}</div>
      {total > 0 && (
        <div style={{ display: "flex", justifyContent: "center", paddingBottom: 16 }}>
          <span style={{ fontSize: 13, color: t.muted, border: `1px solid ${t.line}`, borderRadius: 999, padding: "4px 14px" }}>{current} / {total}</span>
        </div>
      )}
    </div>
  );
}

// Segmented progress (the "mini-laminas" feel for a quiz inside one frame).
function Segments({ total, current, answered }) {
  const { t } = useTheme();
  return (
    <div style={{ display: "flex", gap: 4, marginBottom: 22 }}>
      {Array.from({ length: total }).map((_, i) => (
        <div key={i} style={{ flex: 1, height: 6, borderRadius: 3, background: i === current ? t.blueBtn : answered[i] != null ? `${t.blueBtn}66` : t.line }} />
      ))}
    </div>
  );
}

// ---------- content body (designed slide OR structured fallback) ----------
function LayoutSlide({ layout }) {
  return (
    <div style={{ width: "100%", aspectRatio: "16 / 9", background: layout.background || "#fff", borderRadius: 12, position: "relative", overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, containerType: "size" }}>
        {(layout.elements || []).map((el) => {
          const common = { position: "absolute", left: `${(el.x / CW) * 100}%`, top: `${(el.y / CH) * 100}%`, width: `${(el.w / CW) * 100}%`, height: `${(el.h / CH) * 100}%`, boxSizing: "border-box", overflow: "hidden" };
          const txt = { fontSize: `${(el.fontSize || 24) / CW * 100}cqw`, fontFamily: el.fontFamily || "Inter", color: el.color || "#0f172a", fontWeight: el.bold ? 700 : 400, fontStyle: el.italic ? "italic" : "normal", textAlign: el.align || "left", lineHeight: 1.3, whiteSpace: "pre-wrap" };
          if (el.type === "heading" || el.type === "text") return <div key={el.id} style={{ ...common, ...txt }}>{el.text}</div>;
          if (el.type === "list") return <ul key={el.id} style={{ ...common, ...txt, paddingLeft: "2.5%", margin: 0, lineHeight: 1.6 }}>{(el.items || []).map((it, i) => <li key={i}>{it}</li>)}</ul>;
          if (el.type === "image") return el.url ? <img key={el.id} src={el.url} alt="" style={{ ...common, objectFit: el.fit || "cover" }} /> : null;
          return null;
        })}
      </div>
    </div>
  );
}

export function ContentBody({ stage }) {
  const { t } = useTheme();
  const hasLayout = stage.layout && Array.isArray(stage.layout.elements) && stage.layout.elements.length;
  return (
    <div>
      {hasLayout ? <LayoutSlide layout={stage.layout} /> : (
        <>
          {stage.title && <h1 style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-.4px", margin: "0 0 16px", color: t.text }}>{stage.title}</h1>}
          {stage.body && <p style={{ fontSize: 17.5, lineHeight: 1.7, margin: "0 0 16px", color: t.text, whiteSpace: "pre-wrap" }}>{stage.body}</p>}
          {Array.isArray(stage.bullets) && stage.bullets.length > 0 && (
            <div style={{ background: t.blueSoft, border: `1px solid ${t.blueBtn}22`, borderRadius: 14, padding: "16px 20px", margin: "4px 0 16px" }}>
              <ul style={{ fontSize: 16, lineHeight: 1.9, paddingLeft: 22, margin: 0, color: t.text }}>
                {stage.bullets.map((bb, i) => <li key={i}>{typeof bb === "string" ? bb : bb.text || JSON.stringify(bb)}</li>)}
              </ul>
            </div>
          )}
          {Array.isArray(stage.images) && stage.images.length > 0 && (
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 18 }}>
              {stage.images.map((im) => (
                <img key={im.id} src={im.url} alt={im.alt_text || ""} style={{ maxWidth: "100%", maxHeight: 320, borderRadius: 14, border: `1px solid ${t.line}` }} />
              ))}
            </div>
          )}
        </>
      )}
      <Callouts callouts={stage.callouts} />
    </div>
  );
}

// The "dois bloquinhos" from the slide design-system (#15): Revise / Aprofunde callouts.
function Callouts({ callouts }) {
  const { t } = useTheme();
  if (!Array.isArray(callouts) || callouts.length === 0) return null;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 14, marginTop: 20 }}>
      {callouts.map((c, i) => {
        const aprof = c.kind === "aprofunde";
        const lembre = c.kind === "lembre";
        const icon = aprof ? "🔎" : lembre ? "📌" : "📖";
        const title = c.titulo || (aprof ? "Aprofunde seu conhecimento" : lembre ? "Lembre-se disso" : "Revise conceitos importantes");
        return (
          <div key={i} style={{ border: `1px solid ${t.line}`, borderRadius: 14, padding: "14px 16px", background: t.surface }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <span style={{ fontSize: 16 }}>{icon}</span>
              <span style={{ fontWeight: 700, color: t.blueBtn, fontSize: 14.5 }}>{title}</span>
              {Array.isArray(c.itens) && c.itens.length > 0 && (
                <span style={{ marginLeft: "auto", fontSize: 11, fontWeight: 600, color: t.muted, border: `1px solid ${t.line}`, borderRadius: 999, padding: "2px 9px" }}>{c.itens.length} tópicos</span>
              )}
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.7, color: t.text }}>
              {(c.itens || []).map((it, j) => <li key={j}>{typeof it === "string" ? it : it.text || JSON.stringify(it)}</li>)}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

// ---------- quiz: ONE question per slide ----------
// Keyboard (#22): ↑/↓ move the focus between alternatives, Space selects the focused one,
// Enter confirms and advances (submits on the last). ←/→ also page questions; 1-6 pick directly.
// `allowBlank` (#20): when false, a question must be answered before advancing/submitting.
function QuizPlayer({ questions, onSubmit, submitting, label, trail, kicker, allowBlank = true }) {
  const { t } = useTheme();
  const [sel, setSel] = useState({});
  const [qi, setQi] = useState(0);
  const [focus, setFocus] = useState(0);
  const q = questions[qi];
  const answered = Object.keys(sel).length;
  const all = answered === questions.length;
  const canSubmit = allowBlank || all;
  const go = (d) => setQi((p) => Math.max(0, Math.min(questions.length - 1, p + d)));
  const pick = (pos) => setSel((s) => ({ ...s, [qi]: pos }));
  const submit = () => onSubmit(questions.map((_, i) => (sel[i] != null ? sel[i] : null)));

  // align the keyboard focus with the current answer when the question changes
  useEffect(() => {
    const i = sel[qi] != null ? q.alternatives.findIndex((a) => a.position === sel[qi]) : 0;
    setFocus(i < 0 ? 0 : i);
  }, [qi]); // eslint-disable-line

  const confirmNext = () => {
    if (!allowBlank && sel[qi] == null) return;     // must answer to advance
    if (qi < questions.length - 1) go(1);
    else if (canSubmit && !submitting) submit();
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); setFocus((f) => Math.min(q.alternatives.length - 1, f + 1)); }
      else if (e.key === "ArrowUp") { e.preventDefault(); setFocus((f) => Math.max(0, f - 1)); }
      else if (e.key === " ") { e.preventDefault(); const a = q.alternatives[focus]; if (a) pick(a.position); }
      else if (e.key === "Enter") { e.preventDefault(); confirmNext(); }
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (["1", "2", "3", "4", "5", "6"].includes(e.key)) {
        const p = +e.key - 1; if (q.alternatives[p]) { setFocus(p); pick(q.alternatives[p].position); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [qi, focus, questions.length, sel, allowBlank, submitting]); // eslint-disable-line

  return (
    <SlideShell trail={trail} kicker={kicker} current={qi + 1} total={questions.length}>
      <Segments total={questions.length} current={qi} answered={sel} />
      <div style={{ fontSize: 22, fontWeight: 700, margin: "0 0 20px", lineHeight: 1.35, color: t.text }}>{q.body}</div>
      <div style={{ display: "grid", gap: 10 }}>
        {q.alternatives.map((a, idx) => {
          const chosen = sel[qi] === a.position;
          const focused = idx === focus;
          return (
            <button key={a.position} onClick={() => { setFocus(idx); pick(a.position); }}
              style={{ display: "flex", alignItems: "center", gap: 14, textAlign: "left", border: `2px solid ${chosen ? t.blueBtn : focused ? `${t.blueBtn}99` : t.line}`, background: chosen ? t.blueSoft : t.surface, borderRadius: 13, padding: "14px 16px", fontSize: 16, color: t.text, cursor: "pointer", transition: "all .12s", boxShadow: focused && !chosen ? `0 0 0 3px ${t.blueBtn}22` : "none" }}>
              <span style={{ width: 30, height: 30, borderRadius: 9, background: chosen ? t.blueBtn : t.surfaceAlt, color: chosen ? "#fff" : t.muted, display: "grid", placeItems: "center", fontWeight: 800, fontSize: 14, flex: "0 0 30px" }}>{LETTERS[idx]}</span>
              {a.body}
            </button>
          );
        })}
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 18, gap: 12 }}>
        <Button variant="ghost" onClick={() => go(-1)} style={{ opacity: qi === 0 ? 0.4 : 1 }}>‹ Anterior</Button>
        <span style={{ fontSize: 12.5, color: t.muted }}>↑↓ alternativas · espaço seleciona · enter confirma</span>
        {qi < questions.length - 1
          ? <Button onClick={confirmNext} style={{ opacity: !allowBlank && sel[qi] == null ? 0.5 : 1 }}>Próxima ›</Button>
          : <Button onClick={() => canSubmit && submit()} style={{ opacity: canSubmit && !submitting ? 1 : 0.5 }}>{submitting ? "Enviando…" : label}</Button>}
      </div>
      <div style={{ textAlign: "center", marginTop: 10, fontSize: 12.5, color: t.muted }}>{answered}/{questions.length} respondidas{!allowBlank && answered < questions.length ? " · responda todas para enviar" : ""}</div>
    </SlideShell>
  );
}

export default function BlockPlayer() {
  const { t } = useTheme();
  const { enrollmentId, blockId } = useParams();
  const navigate = useNavigate();
  const user = currentUser() || {};
  const [view, setView] = useState(null);
  const [phase, setPhase] = useState(null);   // set by the resume effect once the view loads
  const [ci, setCi] = useState(0);            // body (conteúdo + recap) index
  const [ii, setII] = useState(0);            // intro (problematização + objetivos) index
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [avatar, setAvatar] = useState(null);
  useEffect(() => { api.getProfile().then((p) => setAvatar(p.avatar_url)).catch(() => {}); }, []);

  const load = useCallback(() => {
    api.getBlock(enrollmentId, blockId).then(setView).catch(() => setView({ error: true }));
  }, [enrollmentId, blockId]);
  useEffect(load, [load]);

  const stages = view?.stages || [];
  const diagnostic = stages.find((s) => s.quiz?.kind === "diagnostic");
  const evaluative = stages.find((s) => s.quiz?.kind === "evaluative");
  // Stage order (CONTEXT.md): problematização → objetivos → Diagnóstico → conteúdo →
  // recap → Avaliativo → resumo. Split the non-quiz stages so the intro shows BEFORE the
  // diagnostic (#13), the body between the quizzes, and the summary after.
  const INTRO = ["problematizacao", "objetivos"];
  const intro = stages.filter((s) => !s.quiz && INTRO.includes(s.stage_type));
  const body = stages.filter((s) => !s.quiz && !INTRO.includes(s.stage_type) && s.stage_type !== "block_summary");
  const summary = stages.find((s) => s.stage_type === "block_summary");
  const trail = view?.block?.path_title || view?.block?.title || "Trilha";

  // Resume at the right phase from the persisted run state — never re-show a taken
  // diagnostic (#16). not_started → intro; diagnosed/in content → body; alta → skipped;
  // passed/completed → done.
  useEffect(() => {
    if (!view || view.error || phase !== null) return;
    const st = view.state;
    if (st === "passed" || st === "completed") setPhase("done");
    else if (st === "skipped_alta") { setResult({ score: view.profile?.diagnostic_score, profile: "alta" }); setPhase("skipped"); }
    else if (view.regenerated || view.profile || ["diagnosed", "in_content", "awaiting_evaluative", "regenerating"].includes(st)) setPhase("content");
    else setPhase("intro");
  }, [view]); // eslint-disable-line

  const goContent = (d) => setCi((p) => Math.max(0, Math.min(body.length - 1, p + d)));
  useEffect(() => {
    if (phase !== "content") return;
    const onKey = (e) => { if (e.key === "ArrowRight") goContent(1); else if (e.key === "ArrowLeft") goContent(-1); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, body.length]); // eslint-disable-line

  const submitDiagnostic = async (selected) => {
    setBusy(true);
    try {
      const r = await api.submitDiagnostic(enrollmentId, blockId, selected);
      setResult(r); setPhase("diag_result");
    } finally { setBusy(false); }
  };
  const afterDiagnostic = () => { setCi(0); setPhase(result?.route === "skip" ? "skipped" : "content"); };
  const submitEvaluative = async (selected) => {
    setBusy(true);
    try { setResult(await api.submitEvaluative(enrollmentId, blockId, selected)); setPhase("result"); }
    finally { setBusy(false); }
  };
  const regenerate = async () => {
    setBusy(true);
    try {
      const r = await api.regenerateBlock(enrollmentId, blockId);
      const fresh = await api.getBlock(enrollmentId, blockId);
      setView(fresh); setResult({ regen: r }); setCi(0); setPhase("content");
    } catch (e) { setResult({ regenError: e?.response?.data?.detail || true }); setPhase("result"); }
    finally { setBusy(false); }
  };

  // elaborated diagnostic feedback per band (#14/#19)
  const diagFeedback = (r) => {
    const pct = Math.round(r?.score ?? 0);
    if (r?.profile === "alta") return { emoji: "🎉", title: `Mandou muito bem — ${pct}%!`, text: "Você já domina os objetivos deste bloco. Pode pular direto para o resumo e seguir para o próximo bloco.", cta: "Ver resumo do bloco →" };
    if (r?.profile === "regular") return { emoji: "💪", title: `Boa base — ${pct}%`, text: "Você acertou parte importante. Vamos reforçar o conteúdo para fechar as lacunas antes da avaliação.", cta: "Começar o conteúdo →" };
    return { emoji: "🌱", title: `Diagnóstico: ${pct}%`, text: "Tudo bem — o conteúdo foi pensado para construir do zero, com calma e exemplos. Vamos juntos.", cta: "Começar o conteúdo →" };
  };

  const Frame = ({ children }) => (
    <div style={{ minHeight: "100vh", background: t.bg, fontFamily: FONT, color: t.text, display: "flex", flexDirection: "column" }}>
      <header style={{ background: t.blueBar, color: "#fff", padding: "12px 22px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <button onClick={() => navigate(-1)} style={{ border: 0, background: "transparent", color: "#fff", cursor: "pointer", display: "grid", placeItems: "center" }}><Icon d={ICONS.back} size={22} /></button>
          <div style={{ lineHeight: 1.15 }}>
            <div style={{ fontSize: 17, fontWeight: 700 }}>{trail}</div>
            <div style={{ fontSize: 12.5, opacity: .85 }}>{view?.block?.course_title || ""}</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}><RoleChip role="aluno" name={user.username} avatarUrl={avatar} /><ThemeToggle onDark /></div>
      </header>
      <div style={{ flex: 1, display: "grid", placeItems: "center", padding: "26px 16px" }}>
        <div style={{ width: "100%", maxWidth: 880 }}>{children}</div>
      </div>
    </div>
  );

  if (!view || phase === null) return <Frame><Card style={{ padding: 40, textAlign: "center", color: t.muted }}>Carregando…</Card></Frame>;
  if (view.error) return <Frame><Card style={{ padding: 40, textAlign: "center", color: t.muted }}>Não foi possível abrir o bloco.</Card></Frame>;

  // intro = problematização + objetivos, shown BEFORE the diagnostic (#13)
  const introNext = () => (ii < intro.length - 1 ? setII(ii + 1) : setPhase(diagnostic ? "diagnostic" : "content"));

  return (
    <Frame>
      {phase === "intro" && (
        <div>
          {intro.length ? (
            <>
              <SlideShell trail={trail} kicker={intro[ii]?.stage_type === "objetivos" ? "Objetivos" : "Problematização"} current={ii + 1} total={intro.length}>
                <ContentBody stage={intro[ii]} />
              </SlideShell>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 16 }}>
                <Button variant="ghost" onClick={() => setII(Math.max(0, ii - 1))} style={{ opacity: ii === 0 ? 0.4 : 1 }}>‹ Anterior</Button>
                <Button onClick={introNext}>{ii < intro.length - 1 ? "Próximo ›" : (diagnostic ? "Ir para o diagnóstico →" : "Ir ao conteúdo →")}</Button>
              </div>
            </>
          ) : <Card style={{ padding: 30, textAlign: "center" }}><Button onClick={() => setPhase(diagnostic ? "diagnostic" : "content")}>Começar →</Button></Card>}
        </div>
      )}

      {phase === "diagnostic" && (diagnostic
        ? <QuizPlayer questions={diagnostic.quiz.questions} onSubmit={submitDiagnostic} submitting={busy} label="Enviar diagnóstico" trail={trail} kicker="Diagnóstico" allowBlank={view.allow_blank !== false} />
        : <Card style={{ padding: 30 }}>Este bloco não tem diagnóstico. <Button onClick={() => setPhase("content")} style={{ marginLeft: 12 }}>Ir ao conteúdo</Button></Card>)}

      {phase === "diag_result" && (() => {
        const f = diagFeedback(result);
        return (
          <Card style={{ padding: 40, textAlign: "center" }}>
            <div style={{ fontSize: 40, marginBottom: 8 }}>{f.emoji}</div>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}><Pill status={result?.profile === "alta" ? "alta" : result?.profile === "regular" ? "andamento" : "nao"} /></div>
            <h2 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 8px" }}>{f.title}</h2>
            <p style={{ color: t.muted, fontSize: 15, lineHeight: 1.55, margin: "0 auto 22px", maxWidth: 520 }}>{f.text}</p>
            <Button onClick={afterDiagnostic}>{f.cta}</Button>
          </Card>
        );
      })()}

      {phase === "skipped" && (
        <Card style={{ padding: 40, textAlign: "center" }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}><Pill status="alta" /></div>
          <h2 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 8px" }}>Você já domina este bloco! 🎉</h2>
          <p style={{ color: t.muted, fontSize: 15, margin: "0 0 18px" }}>Seu diagnóstico foi {Math.round(result?.score ?? 0)}% — pode pular direto.</p>
          {summary && <div style={{ textAlign: "left", background: t.blueSoft, borderRadius: 12, padding: "14px 18px", margin: "0 0 18px" }}><b>{summary.title}</b><p style={{ margin: "6px 0 0", color: t.text, fontSize: 14.5, lineHeight: 1.6 }}>{summary.body}</p></div>}
          <Button onClick={() => navigate(-1)}>Voltar aos blocos</Button>
        </Card>
      )}

      {phase === "content" && (
        <div>
          <SlideShell trail={trail} kicker="Conteúdo" current={ci + 1} total={body.length}>
            {body.length ? <ContentBody stage={body[ci]} /> : <p style={{ color: t.muted }}>Sem conteúdo textual neste bloco.</p>}
          </SlideShell>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 16 }}>
            <Button variant="ghost" onClick={() => goContent(-1)} style={{ opacity: ci === 0 ? 0.4 : 1 }}>‹ Anterior</Button>
            <span style={{ fontSize: 13, color: t.muted }}>← → navegam</span>
            {ci < body.length - 1
              ? <Button onClick={() => goContent(1)}>Próximo ›</Button>
              : <Button onClick={() => setPhase("evaluative")}>Ir para a avaliação →</Button>}
          </div>
        </div>
      )}

      {phase === "evaluative" && (evaluative
        ? <QuizPlayer questions={evaluative.quiz.questions} onSubmit={submitEvaluative} submitting={busy} label="Enviar avaliação" trail={trail} kicker="Avaliação" allowBlank={view.allow_blank !== false} />
        : <Card style={{ padding: 30 }}>Este bloco não tem avaliação.</Card>)}

      {phase === "result" && (
        <Card style={{ padding: 40, textAlign: "center" }}>
          <h2 style={{ fontSize: 24, fontWeight: 700, margin: "0 0 8px" }}>{result?.passed ? "Aprovado! 🎉" : "Ainda não foi dessa vez"}</h2>
          <p style={{ color: t.muted, fontSize: 15, margin: "0 0 22px" }}>
            Sua nota: {Math.round(result?.score ?? 0)}%.
            {result?.passed ? " Bloco concluído." : " Você pode tentar de novo, ou gerar uma nova explicação com outra abordagem."}
          </p>
          {result?.regenError && <p style={{ color: t.warn[1], fontSize: 14, marginTop: -12, marginBottom: 16 }}>{typeof result.regenError === "string" ? result.regenError : "Não foi possível regenerar agora (verifique a chave do professor)."}</p>}
          {result?.passed
            ? <Button onClick={() => navigate(-1)}>Voltar aos blocos</Button>
            : <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
                <Button variant="ghost" onClick={() => { setPhase("evaluative"); }}>Tentar de novo</Button>
                <Button onClick={regenerate} style={{ opacity: busy ? 0.6 : 1 }}>{busy ? "Gerando…" : "Gerar nova versão"}</Button>
              </div>}
        </Card>
      )}

      {phase === "done" && (
        <Card style={{ padding: 40, textAlign: "center" }}>
          <div style={{ fontSize: 40, marginBottom: 8 }}>✅</div>
          <h2 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 8px" }}>Bloco concluído</h2>
          {summary && <div style={{ textAlign: "left", background: t.blueSoft, borderRadius: 12, padding: "14px 18px", margin: "8px 0 18px" }}><b>{summary.title}</b><p style={{ margin: "6px 0 0", color: t.text, fontSize: 14.5, lineHeight: 1.6 }}>{summary.body}</p></div>}
          <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
            <Button variant="ghost" onClick={() => { setCi(0); setPhase("content"); }}>Revisar conteúdo</Button>
            <Button onClick={() => navigate(-1)}>Voltar aos blocos</Button>
          </div>
        </Card>
      )}
    </Frame>
  );
}
