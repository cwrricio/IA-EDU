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

// ---------- inline rich text (bold / italic / color) ----------
// Professor-authored text fields may carry light inline HTML (<b>, <i>, <u>, <span style=color>).
// sanitizeRich keeps ONLY those tags/attrs so what we render is safe and identical to the editor.
// SECTION_KEYS / DEFAULT_ORDER drive the reorderable design-system sections (stored in layout.order;
// no `elements`, so the freeform renderer stays off).
const _ALLOWED_TAGS = { B: 1, STRONG: 1, I: 1, EM: 1, U: 1, BR: 1, SPAN: 1 };
const _BLOCK_TAGS = { DIV: 1, P: 1 }; // contentEditable wraps lines in these — keep the line break
function _cleanInto(node, out) {
  node.childNodes.forEach((child) => {
    if (child.nodeType === 3) out.appendChild(document.createTextNode(child.nodeValue));
    else if (child.nodeType === 1) {
      if (_ALLOWED_TAGS[child.tagName]) {
        const el = document.createElement(child.tagName);
        if (child.tagName === "SPAN" && child.style && child.style.color) el.style.color = child.style.color;
        _cleanInto(child, el);
        out.appendChild(el);
      } else {
        // disallowed tag → unwrap, keeping its text; block-level tags become a line break
        if (_BLOCK_TAGS[child.tagName] && out.childNodes.length) out.appendChild(document.createElement("br"));
        _cleanInto(child, out);
      }
    }
  });
}
export function sanitizeRich(html) {
  if (html == null) return "";
  const s = String(html);
  if (s.indexOf("<") === -1) return s; // plain text fast-path
  const tpl = document.createElement("template");
  tpl.innerHTML = s;
  const out = document.createElement("div");
  _cleanInto(tpl.content, out);
  return out.innerHTML;
}
// Render a rich (possibly-HTML) string into `tag`, matching the editor 1:1.
export function Rich({ html, tag = "span", style, className }) {
  const Tag = tag;
  return <Tag style={style} className={className} dangerouslySetInnerHTML={{ __html: sanitizeRich(html) }} />;
}
const bulletText = (b) => (typeof b === "string" ? b : (b && b.text) || "");
export const SECTION_KEYS = ["title", "body", "bullets", "images", "callouts"];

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

// The reorderable order of design-system sections (default = current look).
export function sectionOrder(stage) {
  const ord = stage && stage.layout && Array.isArray(stage.layout.order) ? stage.layout.order : null;
  if (!ord || !ord.length) return SECTION_KEYS;
  // keep only known keys, then append any missing ones so nothing silently vanishes
  const kept = ord.filter((k) => SECTION_KEYS.includes(k));
  return [...kept, ...SECTION_KEYS.filter((k) => !kept.includes(k))];
}

export function ContentBody({ stage }) {
  const { t } = useTheme();
  const hasLayout = stage.layout && Array.isArray(stage.layout.elements) && stage.layout.elements.length;
  if (hasLayout) return <div><LayoutSlide layout={stage.layout} /><Callouts callouts={stage.callouts} /></div>;

  const bullets = Array.isArray(stage.bullets) ? stage.bullets : [];
  const images = Array.isArray(stage.images) ? stage.images : [];
  const sections = {
    title: stage.title
      ? <Rich key="title" tag="h1" html={stage.title} style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-.4px", margin: "0 0 16px", color: t.text }} />
      : null,
    body: stage.body
      ? <Rich key="body" tag="p" html={stage.body} style={{ fontSize: 17.5, lineHeight: 1.7, margin: "0 0 16px", color: t.text, whiteSpace: "pre-wrap" }} />
      : null,
    bullets: bullets.length > 0
      ? (
        <div key="bullets" style={{ background: t.blueSoft, border: `1px solid ${t.blueBtn}22`, borderRadius: 14, padding: "16px 20px", margin: "4px 0 16px" }}>
          <ul style={{ fontSize: 16, lineHeight: 1.9, paddingLeft: 22, margin: 0, color: t.text }}>
            {bullets.map((bb, i) => <Rich key={i} tag="li" html={bulletText(bb)} />)}
          </ul>
        </div>
      ) : null,
    images: images.length > 0
      ? (
        <div key="images" style={{ display: "flex", gap: 12, flexWrap: "wrap", margin: "4px 0 16px" }}>
          {images.map((im) => (
            <img key={im.id} src={im.url} alt={im.alt_text || ""} style={{ maxWidth: "100%", maxHeight: 320, borderRadius: 14, border: `1px solid ${t.line}` }} />
          ))}
        </div>
      ) : null,
    callouts: <Callouts key="callouts" callouts={stage.callouts} />,
  };
  return <div>{sectionOrder(stage).map((k) => sections[k]).filter(Boolean)}</div>;
}

const calloutMeta = (c) => {
  const aprof = c.kind === "aprofunde";
  const lembre = c.kind === "lembre";
  return {
    icon: aprof ? "🔎" : lembre ? "📌" : "📖",
    title: c.titulo || (aprof ? "Aprofunde seu conhecimento" : lembre ? "Lembre-se disso" : "Revise conceitos importantes"),
  };
};

// The "dois bloquinhos" (#15): Revise / Aprofunde callouts. The deep content lives in
// `detalhe`; the slide stays light and the learner OPENS a callout to read the expanded
// explanation in a right-hand side panel (#4/#5) — text off the lamina, on demand.
function Callouts({ callouts }) {
  const { t } = useTheme();
  const [open, setOpen] = useState(null);
  if (!Array.isArray(callouts) || callouts.length === 0) return null;
  return (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 14, marginTop: 20 }}>
        {callouts.map((c, i) => {
          const { icon, title } = calloutMeta(c);
          const hint = (c.detalhe ? "Toque para abrir" : Array.isArray(c.itens) && c.itens.length ? `${c.itens.length} tópicos` : "");
          return (
            <button key={i} onClick={() => setOpen(i)}
              style={{ textAlign: "left", cursor: "pointer", border: `1px solid ${t.line}`, borderRadius: 14, padding: "14px 16px", background: t.surface, color: t.text, transition: "box-shadow .12s, border-color .12s" }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = t.blueBtn; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = t.line; }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 16 }}>{icon}</span>
                <span style={{ fontWeight: 700, color: t.blueBtn, fontSize: 14.5 }}>{title}</span>
                <span style={{ marginLeft: "auto", fontSize: 16, color: t.blueBtn }}>›</span>
              </div>
              {hint && <div style={{ fontSize: 12, color: t.muted, marginTop: 6 }}>{hint}</div>}
            </button>
          );
        })}
      </div>
      <CalloutDrawer callout={open != null ? callouts[open] : null} onClose={() => setOpen(null)} />
    </>
  );
}

// Right-hand slide-over showing a callout's expanded content (#5). Full-width on phones.
function CalloutDrawer({ callout, onClose }) {
  const { t } = useTheme();
  useEffect(() => {
    if (!callout) return;
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [callout, onClose]);
  if (!callout) return null;
  const { icon, title } = calloutMeta(callout);
  const itens = Array.isArray(callout.itens) ? callout.itens.filter((x) => bulletText(x).trim()) : [];
  return (
    <div onClick={onClose}
      style={{ position: "fixed", inset: 0, zIndex: 60, background: "rgba(15,23,42,.45)", display: "flex", justifyContent: "flex-end" }}>
      <div onClick={(e) => e.stopPropagation()}
        style={{ width: "min(460px, 100%)", height: "100%", background: t.surface, borderLeft: `1px solid ${t.line}`, boxShadow: "-12px 0 40px rgba(0,0,0,.2)", display: "flex", flexDirection: "column", animation: "drawerIn .18s ease" }}>
        <style>{`@keyframes drawerIn{from{transform:translateX(24px);opacity:.6}to{transform:none;opacity:1}}`}</style>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "16px 20px", borderBottom: `1px solid ${t.line}` }}>
          <span style={{ fontSize: 20 }}>{icon}</span>
          <span style={{ fontWeight: 700, fontSize: 16, color: t.text, flex: 1 }}>{title}</span>
          <button onClick={onClose} title="Fechar" style={{ border: 0, background: "transparent", color: t.muted, cursor: "pointer", fontSize: 22, lineHeight: 1, padding: 4 }}>×</button>
        </div>
        <div style={{ padding: "20px 22px", overflowY: "auto" }}>
          {callout.detalhe
            ? <Rich tag="div" html={callout.detalhe} style={{ fontSize: 15.5, lineHeight: 1.75, color: t.text, whiteSpace: "pre-wrap" }} />
            : <p style={{ fontSize: 15, color: t.muted }}>Conteúdo de apoio.</p>}
          {itens.length > 0 && (
            <ul style={{ margin: "18px 0 0", paddingLeft: 20, fontSize: 14.5, lineHeight: 1.8, color: t.text }}>
              {itens.map((it, j) => <Rich key={j} tag="li" html={bulletText(it)} />)}
            </ul>
          )}
        </div>
      </div>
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
