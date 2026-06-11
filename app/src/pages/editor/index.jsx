// Canva-like Base Version editor (#8). A freeform 16:9 canvas of positioned, styled,
// resizable elements (heading/subtitle/text/list/image/quiz) with rich text controls,
// zoom, and drag-and-drop image upload. Saved as slides.layout (JSONB) via PUT.
import { memo, useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api, { currentUser } from "../../services/api";
import { useTheme, FONT, Owl, Button, Icon, ICONS, RoleChip, ThemeToggle } from "../../ui";
import ConfirmModal from "../../components/ConfirmModal";
import { SlideShell, ContentBody } from "../bloco";

const CW = 1280, CH = 720; // canvas design space (16:9)
const FONTS = ["Inter", "Georgia", "Arial", "Times New Roman", "Courier New", "Verdana", "Trebuchet MS"];
const STAGE_LABEL = {
  problematizacao: "Problematização", objetivos: "Objetivos", conteudo: "Conteúdo",
  block_recap: "Resumo pré-prova", block_summary: "Resumo do bloco",
  quiz_diagnostico: "Quiz diagnóstico", quiz_avaliativo: "Quiz avaliativo",
};
const uid = () => Math.random().toString(36).slice(2, 9);

// Build an initial canvas from a slide's structured content (first open / no layout yet).
function defaultLayout(slide) {
  if (slide.layout && Array.isArray(slide.layout.elements)) return slide.layout;
  const els = [];
  let y = 70;
  if (slide.title) {
    els.push({ id: uid(), type: "heading", x: 80, y, w: CW - 160, h: 110, text: slide.title,
      fontSize: 52, fontFamily: "Inter", color: "#0f172a", bold: true, italic: false, align: "left" });
    y += 130;
  }
  if (slide.body) {
    els.push({ id: uid(), type: "text", x: 80, y, w: 760, h: 260, text: slide.body,
      fontSize: 26, fontFamily: "Inter", color: "#334155", bold: false, italic: false, align: "left" });
    y += 280;
  }
  if (Array.isArray(slide.bullets) && slide.bullets.length) {
    els.push({ id: uid(), type: "list", x: 80, y, w: 760, h: 220,
      items: slide.bullets.map((b) => (typeof b === "string" ? b : b.text || "")),
      fontSize: 26, fontFamily: "Inter", color: "#334155", align: "left" });
    y += 240;
  }
  (slide.images || []).forEach((im, i) => {
    els.push({ id: uid(), type: "image", x: 880, y: 90 + i * 230, w: 320, h: 210, url: im.url, image_id: im.id, fit: "cover" });
  });
  if (slide.quiz) {
    els.push({ id: uid(), type: "quiz", x: 80, y, w: CW - 160, h: 360 });
  }
  return { version: 1, background: "#ffffff", elements: els };
}

export default function EditorPage() {
  const { t } = useTheme();
  const { blockId } = useParams();
  const navigate = useNavigate();
  const user = currentUser() || {};
  const [block, setBlock] = useState(null);
  const [slides, setSlides] = useState([]);
  const [sel, setSel] = useState(0);
  const [selEl, setSelEl] = useState(null);
  const [zoom, setZoom] = useState(0.62);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState(null);
  const [dropping, setDropping] = useState(false);
  const [preview, setPreview] = useState(false);   // #4: WYSIWYG — see the slide as the learner does
  const [avatar, setAvatar] = useState(null);
  const drag = useRef(null);
  const rafRef = useRef(0);          // throttle drag updates to one per animation frame (#15 perf)
  const lastMouse = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => { api.getProfile().then((p) => setAvatar(p.avatar_url)).catch(() => {}); }, []);

  useEffect(() => {
    api.getBlockSlides(blockId).then((d) => {
      setBlock(d.block);
      setSlides(d.slides.map((s) => ({ ...s, layout: defaultLayout(s) })));
    }).catch(() => setBlock({ error: true }));
  }, [blockId]);

  const cur = slides[sel] || {};
  const layout = cur.layout || { background: "#fff", elements: [] };
  const elements = layout.elements || [];
  const element = elements.find((e) => e.id === selEl) || null;
  const flash = (kind, text) => { setStatus({ kind, text }); if (kind === "ok") setTimeout(() => setStatus(null), 2500); };

  // --- undo history (Ctrl+Z) — snapshot the slides BEFORE each discrete mutation (#15) ---
  const history = useRef([]);
  const snapshot = () => { history.current.push(JSON.stringify(slides)); if (history.current.length > 60) history.current.shift(); };
  const undo = () => { const prev = history.current.pop(); if (prev != null) { setSlides(JSON.parse(prev)); setSelEl(null); setDirty(true); } };

  // --- mutate current slide's layout ---
  const setLayout = (next) => { setSlides(slides.map((s, i) => (i === sel ? { ...s, layout: next } : s))); setDirty(true); };
  const setBg = (color) => { snapshot(); setLayout({ ...layout, background: color }); };
  const patchEl = (id, patch) => setLayout({ ...layout, elements: elements.map((e) => (e.id === id ? { ...e, ...patch } : e)) });
  const updEl = (patch) => { if (element) { snapshot(); patchEl(element.id, patch); } };
  const removeEl = (id) => { snapshot(); setLayout({ ...layout, elements: elements.filter((e) => e.id !== id) }); setSelEl(null); };
  // Confirm deletion of a quiz element via an in-app modal (#10), not a browser popup.
  const [confirmDel, setConfirmDel] = useState(null);
  const requestRemove = (id) => {
    const el = elements.find((e) => e.id === id);
    if (el?.type === "quiz") setConfirmDel(id);
    else removeEl(id);
  };
  const addEl = (el) => { snapshot(); const e = { id: uid(), ...el }; setLayout({ ...layout, elements: [...elements, e] }); setSelEl(e.id); };

  // keyboard shortcuts (#15): Del removes the selected element, Ctrl/Cmd+Z undoes.
  useEffect(() => {
    const onKey = (e) => {
      const tag = (e.target.tagName || "").toLowerCase();
      const typing = tag === "input" || tag === "textarea" || e.target.isContentEditable;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); undo(); return; }
      if (!typing && (e.key === "Delete" || e.key === "Backspace") && selEl) { e.preventDefault(); requestRemove(selEl); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selEl, slides, sel]); // eslint-disable-line

  const addHeading = () => addEl({ type: "heading", x: 120, y: 90, w: 1000, h: 110, text: "Novo título", fontSize: 52, fontFamily: "Inter", color: "#0f172a", bold: true, italic: false, align: "left" });
  const addSubtitle = () => addEl({ type: "text", x: 120, y: 210, w: 900, h: 70, text: "Subtítulo", fontSize: 32, fontFamily: "Inter", color: "#475569", bold: false, italic: false, align: "left" });
  const addText = () => addEl({ type: "text", x: 120, y: 300, w: 800, h: 200, text: "Texto do parágrafo…", fontSize: 24, fontFamily: "Inter", color: "#334155", bold: false, italic: false, align: "left" });
  const addList = () => addEl({ type: "list", x: 120, y: 320, w: 760, h: 220, items: ["Item um", "Item dois", "Item três"], fontSize: 26, fontFamily: "Inter", color: "#334155", align: "left" });

  // --- drag / resize on canvas (screen delta -> canvas units via zoom) ---
  const startDrag = (e, id, mode) => {
    e.stopPropagation();
    snapshot();   // one undo step per drag/resize gesture
    setSelEl(id);
    const el = elements.find((x) => x.id === id);
    drag.current = { id, mode, sx: e.clientX, sy: e.clientY, ox: el.x, oy: el.y, ow: el.w, oh: el.h };
    window.addEventListener("mousemove", onDrag);
    window.addEventListener("mouseup", endDrag);
  };
  const onDrag = (e) => {
    lastMouse.current = { x: e.clientX, y: e.clientY };
    if (rafRef.current) return;               // coalesce mousemoves: at most one update/frame
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      const d = drag.current, m = lastMouse.current; if (!d || !m) return;
      const dx = (m.x - d.sx) / zoom, dy = (m.y - d.sy) / zoom;
      if (d.mode === "move") patchEl(d.id, { x: Math.max(0, Math.round(d.ox + dx)), y: Math.max(0, Math.round(d.oy + dy)) });
      else patchEl(d.id, { w: Math.max(40, Math.round(d.ow + dx)), h: Math.max(30, Math.round(d.oh + dy)) });
    });
  };
  const endDrag = () => {
    drag.current = null;
    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = 0; }
    window.removeEventListener("mousemove", onDrag); window.removeEventListener("mouseup", endDrag);
  };

  // --- drag-and-drop image upload ---
  const onDropFiles = async (e) => {
    e.preventDefault(); setDropping(false);
    const file = [...(e.dataTransfer?.files || [])].find((f) => f.type.startsWith("image/"));
    if (!file) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.round((e.clientX - rect.left) / zoom));
    const y = Math.max(0, Math.round((e.clientY - rect.top) / zoom));
    try {
      flash("ok", "Enviando imagem…");
      const img = await api.uploadSlideImage(cur.id, file);
      addEl({ type: "image", x: Math.min(x, CW - 320), y: Math.min(y, CH - 240), w: 360, h: 240, url: img.url, image_id: img.image_id, fit: "cover" });
      flash("ok", "Imagem adicionada ✓");
    } catch (er) { flash("warn", er?.response?.data?.detail || "Falha no upload."); }
  };
  const pickImage = async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    try {
      const img = await api.uploadSlideImage(cur.id, file);
      addEl({ type: "image", x: 760, y: 160, w: 360, h: 240, url: img.url, image_id: img.image_id, fit: "cover" });
      flash("ok", "Imagem adicionada ✓");
    } catch (er) { flash("warn", er?.response?.data?.detail || "Falha no upload."); }
    e.target.value = "";
  };
  // Reliable on-demand AI image for the current slide (retry path; surfaces real errors).
  const [genImg, setGenImg] = useState(false);
  const genAiImage = async () => {
    if (!cur.id) return;
    const head = (cur.layout?.elements || []).find((e) => e.type === "heading");
    const subject = (head?.text || cur.title || block?.title || "ilustração do conteúdo").slice(0, 200);
    setGenImg(true);
    flash("ok", "Gerando imagem com IA…");
    try {
      const img = await api.generateSlideImage(cur.id, `Ilustração didática, estilo flat moderno, sem texto, para: ${subject}`);
      addEl({ type: "image", x: 760, y: 160, w: 360, h: 240, url: img.url, image_id: img.image_id, fit: "cover" });
      flash("ok", "Imagem gerada por IA ✓");
    } catch (er) { flash("warn", er?.response?.data?.detail || "Falha ao gerar imagem (verifique sua chave/modelo de imagem no Perfil)."); }
    finally { setGenImg(false); }
  };

  // --- quiz editing (quiz slides) ---
  const setQ = (qi, patch) => {
    snapshot();
    setSlides(slides.map((s, i) => (i === sel
      ? { ...s, quiz: { ...s.quiz, questions: s.quiz.questions.map((q, j) => (j === qi ? { ...q, ...patch } : q)) } } : s)));
    setDirty(true);
  };
  const setAlt = (qi, ai, v) => setQ(qi, { alternatives: cur.quiz.questions[qi].alternatives.map((a, j) => (j === ai ? { ...a, body: v } : a)) });

  // --- callouts on a content slide (#15: editable Revise/Aprofunde in the initial version) ---
  const setCallouts = (callouts) => { snapshot(); setSlides(slides.map((s, i) => (i === sel ? { ...s, callouts } : s))); setDirty(true); };

  // --- add / delete slides in the canvas (#15) ---
  const [confirmDelSlide, setConfirmDelSlide] = useState(null);
  const addSlide = async () => {
    try {
      const s = await api.addBlockSlide(blockId);
      setSlides((prev) => [...prev, { ...s, layout: defaultLayout(s) }]);
      setSel(slides.length); setSelEl(null);
      flash("ok", "Slide adicionado ✓");
    } catch (e) { flash("warn", e?.response?.data?.detail || "Falha ao adicionar slide."); }
  };
  const deleteSlide = async (idx) => {
    const s = slides[idx];
    try {
      if (s?.id) await api.deleteBlockSlide(s.id);
      const next = slides.filter((_, i) => i !== idx);
      setSlides(next);
      setSel((p) => Math.max(0, Math.min(next.length - 1, p > idx ? p - 1 : p)));
      setSelEl(null); setConfirmDelSlide(null);
      flash("ok", "Slide excluído ✓");
    } catch (e) { flash("warn", e?.response?.data?.detail || "Falha ao excluir slide."); }
  };

  const save = async () => {
    setSaving(true);
    try {
      await api.saveBlockSlides(blockId, slides.map((s) => {
        const head = (s.layout?.elements || []).find((e) => e.type === "heading");
        return {
          id: s.id,
          title: head ? head.text : s.title,
          layout: s.layout,
          callouts: s.callouts ?? null,
          quiz: s.quiz ? { questions: s.quiz.questions.map((q) => ({ id: q.id, body: q.body, answer_index: q.answer_index, alternatives: q.alternatives })) } : undefined,
        };
      }));
      setDirty(false);
      flash("ok", "Slides salvos ✓");
    } catch (e) { flash("warn", e?.response?.data?.detail || "Erro ao salvar."); }
    finally { setSaving(false); }
  };

  if (!block) return <Center t={t}>Carregando…</Center>;
  if (block.error) return <Center t={t}>Não foi possível abrir o bloco (você é o dono?).</Center>;

  const isQuizSlide = (cur.stage_type || "").startsWith("quiz");

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", background: t.bg, fontFamily: FONT, color: t.text }}>
      {/* header */}
      <header style={{ background: t.blueBar, color: "#fff", padding: "10px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", flex: "0 0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button onClick={() => navigate(-1)} style={iconBtn}><Icon d={ICONS.back} size={20} /></button>
          <Owl size={28} />
          <div><div style={{ fontSize: 15.5, fontWeight: 700 }}>{block.title}</div><div style={{ fontSize: 12, opacity: .9 }}>Editor de slides{dirty ? " · não salvo" : ""}</div></div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <RoleChip role="professor" name={user.username} avatarUrl={avatar} /><ThemeToggle onDark />
          <Button variant="ghost" onClick={() => setPreview((v) => !v)} style={{ background: "rgba(255,255,255,.14)", color: "#fff", border: "1px solid rgba(255,255,255,.3)" }}>{preview ? "✎ Editar" : "👁 Pré-visualizar"}</Button>
          <Button onClick={save} style={{ opacity: saving ? 0.6 : 1 }}>{saving ? "Salvando…" : "Salvar slides"}</Button>
        </div>
      </header>

      {status && <div style={{ background: (status.kind === "ok" ? t.ok : t.warn)[0], color: (status.kind === "ok" ? t.ok : t.warn)[1], padding: "7px 20px", fontSize: 13.5, flex: "0 0 auto" }}>{status.text}</div>}

      {/* toolbar */}
      <Toolbar t={t} element={element} updEl={updEl} addHeading={addHeading} addSubtitle={addSubtitle}
        addText={addText} addList={addList} pickImage={pickImage} genAiImage={genAiImage} genImg={genImg}
        zoom={zoom} setZoom={setZoom} removeEl={requestRemove} bg={layout.background} setBg={setBg} />

      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "190px 1fr 290px", gap: 12, padding: 12, minHeight: 0 }}>
        {/* slide rail */}
        <div style={{ background: t.surface, border: `1px solid ${t.line}`, borderRadius: 12, padding: 8, overflowY: "auto", display: "grid", gap: 8, alignContent: "start" }}>
          {slides.map((s, i) => (
            <div key={s.id} style={{ position: "relative" }}>
              <button onClick={() => { setSel(i); setSelEl(null); }}
                style={{ width: "100%", textAlign: "left", border: `2px solid ${i === sel ? t.blueBtn : t.line}`, background: t.surfaceAlt, borderRadius: 9, padding: 8, cursor: "pointer", color: t.text }}>
                <div style={{ fontSize: 10.5, color: t.muted, marginBottom: 4 }}>{i + 1} · {STAGE_LABEL[s.stage_type] || s.stage_type}</div>
                <Thumb slide={s} />
              </button>
              <button onClick={(e) => { e.stopPropagation(); setConfirmDelSlide(i); }} title="Excluir slide"
                style={{ position: "absolute", top: 4, right: 4, width: 22, height: 22, borderRadius: 6, border: 0, background: "rgba(15,23,42,.55)", color: "#fff", cursor: "pointer", fontSize: 14, lineHeight: 1, display: "grid", placeItems: "center" }}>×</button>
            </div>
          ))}
          <button onClick={addSlide}
            style={{ height: 38, border: `1px dashed ${t.dash}`, borderRadius: 9, background: t.surfaceAlt, color: t.blueBtn, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>+ Slide</button>
        </div>

        {/* canvas stage — or the learner-accurate preview (#4) */}
        {preview ? (
          <div style={{ background: t.bg, borderRadius: 12, overflow: "auto", padding: 24 }}>
            <div style={{ maxWidth: 860, margin: "0 auto" }}>
              <SlideShell trail={block.title} kicker={STAGE_LABEL[cur.stage_type] || cur.stage_type}>
                {isQuizSlide
                  ? <QuizPreview quiz={cur.quiz} zoom={1} />
                  : <ContentBody stage={{ title: cur.title, body: cur.body, bullets: cur.bullets, callouts: cur.callouts, images: cur.images }} />}
              </SlideShell>
              <div style={{ textAlign: "center", marginTop: 12, fontSize: 12.5, color: t.muted }}>Pré-visualização — é assim que o aluno verá este slide.</div>
            </div>
          </div>
        ) : (
          <div onDragOver={(e) => { e.preventDefault(); setDropping(true); }} onDragLeave={() => setDropping(false)} onDrop={onDropFiles}
            style={{ background: t.dark ? "#0c1322" : "#eef2f7", borderRadius: 12, overflow: "auto", display: "grid", placeItems: "center", position: "relative", outline: dropping ? `2px dashed ${t.blueBtn}` : "none" }}
            onMouseDown={() => setSelEl(null)}>
            <div ref={canvasRef} onMouseDown={(e) => e.stopPropagation()}
              style={{ width: CW * zoom, height: CH * zoom, background: layout.background, borderRadius: 6, boxShadow: "0 10px 40px rgba(0,0,0,.25)", position: "relative", flex: "0 0 auto", margin: 24 }}>
              {elements.map((el) => (
                <CanvasEl key={el.id} el={el} zoom={zoom} selected={el.id === selEl}
                  onDown={(e) => startDrag(e, el.id, "move")} onResize={(e) => startDrag(e, el.id, "resize")}
                  quiz={cur.quiz} t={t} />
              ))}
              {dropping && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: t.blueBtn, fontWeight: 700, fontSize: 18 * zoom, pointerEvents: "none" }}>Solte a imagem aqui</div>}
            </div>
          </div>
        )}

        {/* properties */}
        <div style={{ background: t.surface, border: `1px solid ${t.line}`, borderRadius: 12, padding: 14, overflowY: "auto" }}>
          <Props t={t} element={element} updEl={updEl} removeEl={requestRemove}
            isQuizSlide={isQuizSlide} quiz={cur.quiz} setQ={setQ} setAlt={setAlt}
            bg={layout.background} setBg={setBg} stage={STAGE_LABEL[cur.stage_type] || cur.stage_type} />
          {cur.stage_type === "conteudo" && <CalloutEditor t={t} callouts={cur.callouts} setCallouts={setCallouts} />}
        </div>
      </div>

      <ConfirmModal
        open={!!confirmDel}
        title="Excluir quiz do slide"
        message="Remover este quiz do slide? Você pode adicioná-lo de volta depois, mas perderá o posicionamento atual."
        confirmLabel="Excluir"
        danger
        onConfirm={() => { removeEl(confirmDel); setConfirmDel(null); }}
        onCancel={() => setConfirmDel(null)}
      />

      <ConfirmModal
        open={confirmDelSlide !== null}
        title="Excluir slide"
        message={`Excluir o slide ${confirmDelSlide != null ? confirmDelSlide + 1 : ""} (${STAGE_LABEL[slides[confirmDelSlide]?.stage_type] || slides[confirmDelSlide]?.stage_type || ""})? Esta ação remove o slide do bloco e não pode ser desfeita.`}
        confirmLabel="Excluir slide"
        danger
        onConfirm={() => deleteSlide(confirmDelSlide)}
        onCancel={() => setConfirmDelSlide(null)}
      />
    </div>
  );
}

// ---------- canvas element ----------
function CanvasEl({ el, zoom, selected, onDown, onResize, quiz, t }) {
  const base = { position: "absolute", left: el.x * zoom, top: el.y * zoom, width: el.w * zoom, height: el.h * zoom,
    outline: selected ? `2px solid ${t.blueBtn}` : "1px dashed rgba(120,140,170,.35)", cursor: "move", boxSizing: "border-box", overflow: "hidden" };
  const txt = (lh = 1.25) => ({ fontSize: (el.fontSize || 24) * zoom, fontFamily: el.fontFamily || "Inter",
    color: el.color || "#0f172a", fontWeight: el.bold ? 700 : 400, fontStyle: el.italic ? "italic" : "normal",
    textAlign: el.align || "left", lineHeight: lh, padding: 4 * zoom, whiteSpace: "pre-wrap", width: "100%", height: "100%", boxSizing: "border-box" });
  let inner = null;
  if (el.type === "heading" || el.type === "text") inner = <div style={txt()}>{el.text || ""}</div>;
  else if (el.type === "list") inner = <ul style={{ ...txt(1.5), paddingLeft: 24 * zoom, margin: 0 }}>{(el.items || []).map((it, i) => <li key={i}>{it}</li>)}</ul>;
  else if (el.type === "image") inner = el.url ? <img src={el.url} alt="" style={{ width: "100%", height: "100%", objectFit: el.fit || "cover", display: "block" }} /> : <div style={{ display: "grid", placeItems: "center", height: "100%", color: "#94a3b8" }}>imagem</div>;
  else if (el.type === "quiz") inner = <QuizPreview quiz={quiz} zoom={zoom} />;
  return (
    <div style={base} onMouseDown={onDown}>
      {inner}
      {selected && <div onMouseDown={onResize} style={{ position: "absolute", right: -6, bottom: -6, width: 14, height: 14, borderRadius: 4, background: t.blueBtn, border: "2px solid #fff", cursor: "nwse-resize" }} />}
    </div>
  );
}

function QuizPreview({ quiz, zoom }) {
  if (!quiz) return null;
  return (
    <div style={{ padding: 10 * zoom, fontSize: 15 * zoom, color: "#0f172a" }}>
      <div style={{ fontWeight: 700, marginBottom: 6 * zoom }}>{quiz.kind === "diagnostic" ? "Quiz diagnóstico" : "Quiz avaliativo"} · {quiz.questions?.length || 0} questões</div>
      {(quiz.questions || []).slice(0, 3).map((q, i) => (
        <div key={i} style={{ marginBottom: 6 * zoom }}>
          <div style={{ fontWeight: 600 }}>{i + 1}. {q.body}</div>
          {(q.alternatives || []).map((a) => <div key={a.position} style={{ paddingLeft: 12 * zoom, color: a.position === q.answer_index ? "#1f9d6b" : "#64748b" }}>{a.position === q.answer_index ? "✓ " : "○ "}{a.body}</div>)}
        </div>
      ))}
      {(quiz.questions?.length || 0) > 3 && <div style={{ color: "#94a3b8" }}>+ {quiz.questions.length - 3} questões…</div>}
    </div>
  );
}

// ---------- toolbar ----------
function Toolbar({ t, element, updEl, addHeading, addSubtitle, addText, addList, pickImage, genAiImage, genImg, zoom, setZoom, removeEl, bg, setBg }) {
  const isText = element && (element.type === "heading" || element.type === "text" || element.type === "list");
  const grp = { display: "flex", alignItems: "center", gap: 6, padding: "0 10px", borderRight: `1px solid ${t.line}` };
  const tb = (on, onClick, label, extra = {}) => (
    <button onClick={onClick} style={{ minWidth: 30, height: 30, borderRadius: 7, border: `1px solid ${on ? t.blueBtn : t.line}`, background: on ? t.blueSoft : t.surfaceAlt, color: on ? t.blueBtn : t.text, cursor: "pointer", fontWeight: 700, fontSize: 13.5, ...extra }}>{label}</button>
  );
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "8px 12px", background: t.surface, borderBottom: `1px solid ${t.line}`, flex: "0 0 auto", flexWrap: "wrap" }}>
      <div style={grp}>
        {tb(false, addHeading, "Título", { fontSize: 13 })}
        {tb(false, addSubtitle, "Subtítulo", { fontSize: 12 })}
        {tb(false, addText, "Texto", { fontSize: 12 })}
        {tb(false, addList, "Lista", { fontSize: 12 })}
        <label style={{ minWidth: 30, height: 30, borderRadius: 7, border: `1px solid ${t.line}`, background: t.surfaceAlt, color: t.text, cursor: "pointer", display: "grid", placeItems: "center", padding: "0 8px", fontSize: 12, fontWeight: 600 }}>
          Imagem<input type="file" accept="image/*" onChange={pickImage} style={{ display: "none" }} />
        </label>
        {tb(false, () => !genImg && genAiImage(), genImg ? "Gerando…" : "✦ Imagem IA", { padding: "0 8px", minWidth: 0, fontSize: 12, opacity: genImg ? 0.6 : 1 })}
      </div>

      {isText && (
        <div style={grp}>
          <select value={element.fontFamily || "Inter"} onChange={(e) => updEl({ fontFamily: e.target.value })} style={sel(t)}>
            {FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
          <input type="number" min={8} max={160} value={element.fontSize || 24} onChange={(e) => updEl({ fontSize: Number(e.target.value) })} style={{ ...sel(t), width: 60 }} />
          {tb(element.bold, () => updEl({ bold: !element.bold }), "B", { fontWeight: 800 })}
          {tb(element.italic, () => updEl({ italic: !element.italic }), "I", { fontStyle: "italic" })}
          <input type="color" value={element.color || "#0f172a"} onChange={(e) => updEl({ color: e.target.value })} title="Cor do texto" style={colorIn} />
          {["left", "center", "right"].map((a) => tb(element.align === a, () => updEl({ align: a }), a === "left" ? "⬅" : a === "center" ? "⬌" : "➡"))}
        </div>
      )}
      {element && element.type === "image" && (
        <div style={grp}>
          {tb(element.fit !== "contain", () => updEl({ fit: "cover" }), "Preencher", { fontSize: 11, padding: "0 8px", minWidth: 0 })}
          {tb(element.fit === "contain", () => updEl({ fit: "contain" }), "Conter", { fontSize: 11, padding: "0 8px", minWidth: 0 })}
        </div>
      )}
      {element && (
        <div style={grp}>{tb(false, () => removeEl(element.id), "🗑 Excluir (Del)", { color: "#ef4444", padding: "0 10px", minWidth: 0, fontSize: 12 })}</div>
      )}

      <div style={{ ...grp, borderRight: "none", marginLeft: "auto" }}>
        <span style={{ fontSize: 12, color: t.muted }}>Fundo</span>
        <input type="color" value={bg || "#ffffff"} onChange={(e) => setBg(e.target.value)} style={colorIn} />
        {tb(false, () => setZoom((z) => Math.max(0.25, +(z - 0.1).toFixed(2))), "−")}
        <span style={{ fontSize: 12.5, color: t.text, width: 44, textAlign: "center" }}>{Math.round(zoom * 100)}%</span>
        {tb(false, () => setZoom((z) => Math.min(2, +(z + 0.1).toFixed(2))), "+")}
        {tb(false, () => setZoom(0.62), "Ajustar", { fontSize: 11, padding: "0 8px", minWidth: 0 })}
      </div>
    </div>
  );
}

// ---------- right properties panel ----------
function Props({ t, element, updEl, removeEl, isQuizSlide, quiz, setQ, setAlt, bg, setBg, stage }) {
  const lab = { fontSize: 12, color: t.muted, fontWeight: 600, display: "block", margin: "12px 0 5px" };
  const inp = { width: "100%", boxSizing: "border-box", border: `1px solid ${t.line}`, borderRadius: 8, padding: "8px 10px", fontSize: 13.5, background: t.surfaceAlt, color: t.text, fontFamily: "inherit" };
  return (
    <>
      <div style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em", color: t.muted }}>{stage}</div>
      {!element && !isQuizSlide && <p style={{ color: t.muted, fontSize: 13, marginTop: 12 }}>Selecione um elemento para editar, ou adicione um pela barra. Arraste para mover, use o canto para redimensionar. Solte imagens no canvas.</p>}

      {element && (element.type === "heading" || element.type === "text") && (
        <>
          <label style={lab}>Texto</label>
          <textarea value={element.text || ""} onChange={(e) => updEl({ text: e.target.value })} style={{ ...inp, minHeight: 120, resize: "vertical" }} />
        </>
      )}
      {element && element.type === "list" && (
        <>
          <label style={lab}>Itens</label>
          <div style={{ display: "grid", gap: 6 }}>
            {(element.items || []).map((it, i) => (
              <div key={i} style={{ display: "flex", gap: 6 }}>
                <input value={it} onChange={(e) => updEl({ items: element.items.map((x, j) => (j === i ? e.target.value : x)) })} style={inp} />
                <button onClick={() => updEl({ items: element.items.filter((_, j) => j !== i) })} style={{ border: 0, background: "transparent", color: t.muted, cursor: "pointer", fontSize: 17 }}>×</button>
              </div>
            ))}
            <button onClick={() => updEl({ items: [...(element.items || []), "Novo item"] })} style={{ height: 34, border: `1px dashed ${t.dash}`, borderRadius: 8, background: t.surfaceAlt, color: t.blueBtn, fontWeight: 600, cursor: "pointer", fontSize: 13 }}>+ Item</button>
          </div>
        </>
      )}
      {element && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 12 }}>
          {["x", "y", "w", "h"].map((k) => (
            <div key={k}>
              <label style={{ fontSize: 11, color: t.muted }}>{k.toUpperCase()}</label>
              <input type="number" value={Math.round(element[k])} onChange={(e) => updEl({ [k]: Number(e.target.value) })} style={{ ...inp, padding: "6px 8px" }} />
            </div>
          ))}
        </div>
      )}

      {isQuizSlide && quiz && (
        <div style={{ marginTop: 16, borderTop: `1px solid ${t.line}`, paddingTop: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em", color: t.muted, marginBottom: 4 }}>Editar quiz · {quiz.questions?.length || 0} questões</div>
          {(quiz.questions || []).map((q, qi) => (
            <div key={q.id} style={{ borderTop: qi ? `1px solid ${t.line}` : "none", paddingTop: 10, marginTop: 10 }}>
              <label style={{ fontSize: 11, color: t.muted, fontWeight: 600 }}>Questão {qi + 1}</label>
              <textarea value={q.body || ""} onChange={(e) => setQ(qi, { body: e.target.value })} style={{ ...inp, minHeight: 46, resize: "vertical", marginTop: 4 }} />
              <div style={{ display: "grid", gap: 5, marginTop: 6 }}>
                {(q.alternatives || []).map((a, ai) => (
                  <div key={a.position} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <input type="radio" name={`c-${q.id}`} checked={a.position === q.answer_index} onChange={() => setQ(qi, { answer_index: a.position })} title="Correta" style={{ cursor: "pointer" }} />
                    <input value={a.body || ""} onChange={(e) => setAlt(qi, ai, e.target.value)} style={{ ...inp, padding: "6px 9px", border: `1px solid ${a.position === q.answer_index ? t.blueBtn : t.line}` }} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

// ---------- callouts editor (content slides) — the "dois bloquinhos" (#15) ----------
function CalloutEditor({ t, callouts, setCallouts }) {
  const list = Array.isArray(callouts) ? callouts : [];
  const upd = (i, patch) => setCallouts(list.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const updItem = (i, j, v) => upd(i, { itens: (list[i].itens || []).map((it, k) => (k === j ? v : it)) });
  const addItem = (i) => upd(i, { itens: [...(list[i].itens || []), "Novo tópico"] });
  const rmItem = (i, j) => upd(i, { itens: (list[i].itens || []).filter((_, k) => k !== j) });
  const rmCallout = (i) => setCallouts(list.filter((_, k) => k !== i));
  const addCallout = (kind) => setCallouts([...list, {
    kind, titulo: kind === "aprofunde" ? "Aprofunde seu conhecimento" : kind === "lembre" ? "Lembre-se disso" : "Revise conceitos importantes",
    itens: ["Novo tópico"],
  }]);
  const inp = { width: "100%", boxSizing: "border-box", border: `1px solid ${t.line}`, borderRadius: 8, padding: "7px 9px", fontSize: 13, background: t.surfaceAlt, color: t.text, fontFamily: "inherit" };
  return (
    <div style={{ marginTop: 16, borderTop: `1px solid ${t.line}`, paddingTop: 12 }}>
      <div style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em", color: t.muted, marginBottom: 6 }}>Callouts (Revise / Aprofunde)</div>
      {list.length === 0 && <p style={{ color: t.muted, fontSize: 12.5, margin: "0 0 8px" }}>Bloquinhos de revisão e aprofundamento que aparecem na lâmina do aluno.</p>}
      {list.map((c, i) => (
        <div key={i} style={{ border: `1px solid ${t.line}`, borderRadius: 10, padding: 10, marginBottom: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
            <select value={c.kind || "revise"} onChange={(e) => upd(i, { kind: e.target.value })} style={{ ...inp, width: "auto", padding: "5px 7px" }}>
              <option value="revise">📖 Revise</option>
              <option value="aprofunde">🔎 Aprofunde</option>
              <option value="lembre">📌 Lembre-se</option>
            </select>
            <button onClick={() => rmCallout(i)} title="Remover callout" style={{ marginLeft: "auto", border: 0, background: "transparent", color: "#ef4444", cursor: "pointer", fontSize: 16 }}>🗑</button>
          </div>
          <input value={c.titulo || ""} onChange={(e) => upd(i, { titulo: e.target.value })} placeholder="Título" style={{ ...inp, fontWeight: 600, marginBottom: 6 }} />
          <div style={{ display: "grid", gap: 5 }}>
            {(c.itens || []).map((it, j) => (
              <div key={j} style={{ display: "flex", gap: 5 }}>
                <input value={it} onChange={(e) => updItem(i, j, e.target.value)} style={inp} />
                <button onClick={() => rmItem(i, j)} style={{ border: 0, background: "transparent", color: t.muted, cursor: "pointer", fontSize: 15 }}>×</button>
              </div>
            ))}
            <button onClick={() => addItem(i)} style={{ height: 30, border: `1px dashed ${t.dash}`, borderRadius: 7, background: t.surfaceAlt, color: t.blueBtn, fontWeight: 600, cursor: "pointer", fontSize: 12 }}>+ Tópico</button>
          </div>
        </div>
      ))}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {["revise", "aprofunde", "lembre"].map((k) => (
          <button key={k} onClick={() => addCallout(k)} style={{ flex: 1, minWidth: 80, height: 32, border: `1px dashed ${t.dash}`, borderRadius: 8, background: t.surfaceAlt, color: t.blueBtn, fontWeight: 600, cursor: "pointer", fontSize: 12 }}>
            + {k === "aprofunde" ? "Aprofunde" : k === "lembre" ? "Lembre-se" : "Revise"}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------- small bits ----------
const Thumb = memo(function Thumb({ slide }) {
  const lay = slide.layout || { background: "#fff", elements: [] };
  const s = 174 / CW;
  return (
    <div style={{ width: "100%", aspectRatio: "16/9", background: lay.background || "#fff", borderRadius: 5, position: "relative", overflow: "hidden", border: "1px solid rgba(0,0,0,.08)" }}>
      {(lay.elements || []).map((el) => (
        <div key={el.id} style={{ position: "absolute", left: `${(el.x / CW) * 100}%`, top: `${(el.y / CH) * 100}%`, width: `${(el.w / CW) * 100}%`, height: `${(el.h / CH) * 100}%`,
          background: el.type === "image" ? "#cbd5e1" : "transparent", overflow: "hidden",
          fontSize: Math.max(3, (el.fontSize || 20) * s), color: el.color, fontWeight: el.bold ? 700 : 400, lineHeight: 1.1 }}>
          {el.type === "image" && el.url ? <img src={el.url} alt="" style={{ width: "100%", height: "100%", objectFit: el.fit || "cover" }} /> : (el.text || (el.items || []).join(" · ") || (el.type === "quiz" ? "Quiz" : ""))}
        </div>
      ))}
    </div>
  );
});

const iconBtn = { border: 0, background: "transparent", color: "#fff", cursor: "pointer", display: "grid", placeItems: "center" };
const colorIn = { width: 30, height: 30, padding: 0, border: "none", background: "transparent", cursor: "pointer" };
const sel = (t) => ({ height: 30, border: `1px solid ${t.line}`, borderRadius: 7, background: t.surfaceAlt, color: t.text, fontSize: 12.5, padding: "0 6px" });
function Center({ t, children }) { return <div style={{ minHeight: "100vh", background: t.bg, color: t.muted, fontFamily: FONT, display: "grid", placeItems: "center" }}>{children}</div>; }
