// Structured WYSIWYG Base-Version editor (rework): you edit INSIDE the slide design-system —
// what you type is exactly what the learner sees (same SlideShell chrome, same styles).
// The freeform canvas was dropped: it produced `layout` JSON that overrode the design-system
// in the learner view (and clipped long text). Saving now clears any legacy layout, so an
// edited block always renders as design-system again. Editing happens full-width in the
// center (no cramped right panel) — quiz questions included.
import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api, { currentUser } from "../../services/api";
import { useTheme, FONT, Owl, Button, Icon, ICONS, RoleChip, ThemeToggle } from "../../ui";
import ConfirmModal from "../../components/ConfirmModal";
import { SlideShell, ContentBody } from "../bloco";

const STAGE_LABEL = {
  problematizacao: "Problematização", objetivos: "Objetivos", conteudo: "Conteúdo",
  block_recap: "Resumo pré-prova", block_summary: "Resumo do bloco",
  quiz_diagnostico: "Quiz diagnóstico", quiz_avaliativo: "Quiz avaliativo",
};

const autoGrow = (el) => { if (el) { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; } };

// Borderless auto-growing textarea that inherits the final design-system typography, so the
// editing experience *is* the final look. Declared at module level (stable identity — a
// nested declaration would remount and drop focus on every keystroke).
function GrowField({ value, onChange, onFocus, placeholder, textStyle }) {
  return (
    <textarea rows={1} ref={autoGrow} value={value || ""} placeholder={placeholder}
      onFocus={onFocus}
      onChange={(e) => { onChange(e.target.value); autoGrow(e.target); }}
      style={{ display: "block", width: "100%", boxSizing: "border-box", border: 0, outline: "none",
               background: "transparent", resize: "none", overflow: "hidden", fontFamily: "inherit",
               padding: 0, ...textStyle }} />
  );
}

// ---------- content slide editor — mirrors ContentBody styles 1:1 ----------
function ContentEditor({ t, slide, patch, onSnap, onUpload, onGenImage, onDetachImage, genBusy }) {
  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const callouts = Array.isArray(slide.callouts) ? slide.callouts : [];
  const setBullets = (b) => patch({ bullets: b });
  const setCallouts = (c) => patch({ callouts: c });

  return (
    <div>
      <GrowField value={slide.title} onFocus={onSnap} onChange={(v) => patch({ title: v })}
        placeholder="Título do slide"
        textStyle={{ fontSize: 28, fontWeight: 800, letterSpacing: "-.4px", margin: "0 0 16px", color: t.text, lineHeight: 1.25 }} />
      <GrowField value={slide.body} onFocus={onSnap} onChange={(v) => patch({ body: v })}
        placeholder="Texto do slide…"
        textStyle={{ fontSize: 17.5, lineHeight: 1.7, margin: "0 0 16px", color: t.text }} />

      {/* bullets — the blue key-points card from the design-system */}
      {(bullets.length > 0 || slide.stage_type === "objetivos") && (
        <div style={{ background: t.blueSoft, border: `1px solid ${t.blueBtn}22`, borderRadius: 14, padding: "14px 20px", margin: "4px 0 16px" }}>
          {bullets.map((bb, i) => (
            <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
              <span style={{ color: t.text, paddingTop: 6 }}>•</span>
              <GrowField value={typeof bb === "string" ? bb : bb.text || ""} onFocus={onSnap}
                onChange={(v) => setBullets(bullets.map((x, j) => (j === i ? v : x)))}
                placeholder={`Item ${i + 1}`}
                textStyle={{ fontSize: 16, lineHeight: 1.9, color: t.text }} />
              <button onClick={() => { onSnap(); setBullets(bullets.filter((_, j) => j !== i)); }}
                style={{ border: 0, background: "transparent", color: t.muted, cursor: "pointer", fontSize: 16, paddingTop: 4 }}>×</button>
            </div>
          ))}
          <button onClick={() => { onSnap(); setBullets([...bullets, ""]); }}
            style={{ marginTop: 6, border: `1px dashed ${t.blueBtn}55`, borderRadius: 8, background: "transparent", color: t.blueBtn, fontWeight: 600, cursor: "pointer", fontSize: 13, padding: "6px 12px" }}>+ Item</button>
        </div>
      )}
      {bullets.length === 0 && slide.stage_type !== "objetivos" && (
        <button onClick={() => { onSnap(); setBullets([""]); }}
          style={{ margin: "0 0 16px", border: `1px dashed ${t.dash}`, borderRadius: 8, background: "transparent", color: t.blueBtn, fontWeight: 600, cursor: "pointer", fontSize: 13, padding: "6px 12px" }}>+ Pontos-chave</button>
      )}

      {/* images — shown exactly as the learner sees them */}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-start", marginTop: 8 }}>
        {(slide.images || []).map((im) => (
          <div key={im.id} style={{ position: "relative" }}>
            <img src={im.url} alt={im.alt_text || ""}
              style={{ maxWidth: "100%", maxHeight: 320, borderRadius: 14, border: `1px solid ${t.line}`, display: "block" }} />
            <button onClick={() => onDetachImage(im.id)} title="Remover imagem"
              style={{ position: "absolute", top: 8, right: 8, width: 26, height: 26, borderRadius: 8, border: 0, background: "rgba(15,23,42,.6)", color: "#fff", cursor: "pointer", fontSize: 15, display: "grid", placeItems: "center" }}>×</button>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <label style={{ border: `1px dashed ${t.dash}`, borderRadius: 9, background: t.surfaceAlt, color: t.text, cursor: "pointer", padding: "8px 14px", fontSize: 13, fontWeight: 600 }}>
          📤 Enviar imagem<input type="file" accept="image/*" onChange={onUpload} style={{ display: "none" }} />
        </label>
        <button onClick={onGenImage} disabled={genBusy}
          style={{ border: `1px dashed ${t.blueBtn}66`, borderRadius: 9, background: t.blueSoft, color: t.blueBtn, cursor: "pointer", padding: "8px 14px", fontSize: 13, fontWeight: 700, opacity: genBusy ? 0.6 : 1 }}>
          {genBusy ? "Gerando…" : "✦ Gerar imagem com IA"}
        </button>
      </div>

      {/* callouts — the design-system "bloquinhos", editable in place */}
      {slide.stage_type === "conteudo" && (
        <CalloutsEditor t={t} callouts={callouts} setCallouts={setCallouts} onSnap={onSnap} />
      )}
    </div>
  );
}

const CALLOUT_META = {
  revise: ["📖", "Revise conceitos importantes"],
  aprofunde: ["🔎", "Aprofunde seu conhecimento"],
  lembre: ["📌", "Lembre-se disso"],
};

function CalloutsEditor({ t, callouts, setCallouts, onSnap }) {
  const upd = (i, p) => setCallouts(callouts.map((c, j) => (j === i ? { ...c, ...p } : c)));
  return (
    <div style={{ marginTop: 20 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 14 }}>
        {callouts.map((c, i) => {
          const [icon] = CALLOUT_META[c.kind] || CALLOUT_META.revise;
          const itens = c.itens || [];
          return (
            <div key={i} style={{ border: `1px solid ${t.line}`, borderRadius: 14, padding: "14px 16px", background: t.surface }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <select value={c.kind || "revise"} onChange={(e) => { onSnap(); upd(i, { kind: e.target.value }); }}
                  title="Tipo do bloquinho"
                  style={{ border: 0, background: "transparent", fontSize: 16, cursor: "pointer", width: 34, color: t.text }}>
                  <option value="revise">📖</option><option value="aprofunde">🔎</option><option value="lembre">📌</option>
                </select>
                <GrowField value={c.titulo} onFocus={onSnap} onChange={(v) => upd(i, { titulo: v })}
                  placeholder={CALLOUT_META[c.kind]?.[1] || "Título"}
                  textStyle={{ fontWeight: 700, color: t.blueBtn, fontSize: 14.5 }} />
                <button onClick={() => { onSnap(); setCallouts(callouts.filter((_, j) => j !== i)); }} title="Remover bloquinho"
                  style={{ border: 0, background: "transparent", color: t.muted, cursor: "pointer", fontSize: 15 }}>🗑</button>
              </div>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {itens.map((it, j) => (
                  <li key={j} style={{ fontSize: 14, lineHeight: 1.7, color: t.text }}>
                    <div style={{ display: "flex", gap: 6 }}>
                      <GrowField value={it} onFocus={onSnap}
                        onChange={(v) => upd(i, { itens: itens.map((x, k) => (k === j ? v : x)) })}
                        placeholder="Tópico" textStyle={{ fontSize: 14, lineHeight: 1.7, color: t.text }} />
                      <button onClick={() => { onSnap(); upd(i, { itens: itens.filter((_, k) => k !== j) }); }}
                        style={{ border: 0, background: "transparent", color: t.muted, cursor: "pointer" }}>×</button>
                    </div>
                  </li>
                ))}
              </ul>
              <button onClick={() => { onSnap(); upd(i, { itens: [...itens, ""] }); }}
                style={{ marginTop: 6, border: 0, background: "transparent", color: t.blueBtn, fontWeight: 600, cursor: "pointer", fontSize: 12.5, padding: 0 }}>+ Tópico</button>
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
        {Object.entries(CALLOUT_META).map(([k, [icon, label]]) => (
          <button key={k} onClick={() => { onSnap(); setCallouts([...callouts, { kind: k, titulo: label, itens: [""] }]); }}
            style={{ border: `1px dashed ${t.dash}`, borderRadius: 9, background: t.surfaceAlt, color: t.blueBtn, fontWeight: 600, cursor: "pointer", fontSize: 12.5, padding: "7px 12px" }}>
            + {icon} {label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------- quiz slide editor — full-width, one card per question ----------
function QuizEditor({ t, quiz, patchQuestion, onSnap }) {
  if (!quiz?.questions?.length) return <p style={{ color: t.muted }}>Este quiz não tem questões.</p>;
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div style={{ fontSize: 13.5, color: t.muted }}>
        {quiz.kind === "diagnostic" ? "Quiz diagnóstico" : "Quiz avaliativo"} · {quiz.questions.length} questões ·
        marque o círculo da alternativa correta.
      </div>
      {quiz.questions.map((q, qi) => (
        <div key={q.id} style={{ border: `1px solid ${t.line}`, borderRadius: 13, padding: "14px 16px", background: t.surface }}>
          <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
            <span style={{ flex: "0 0 28px", width: 28, height: 28, borderRadius: 8, background: t.blueSoft, color: t.blueBtn, display: "grid", placeItems: "center", fontWeight: 700, fontSize: 13 }}>{qi + 1}</span>
            <GrowField value={q.body} onFocus={onSnap} onChange={(v) => patchQuestion(qi, { body: v })}
              placeholder="Enunciado da questão"
              textStyle={{ fontSize: 16.5, fontWeight: 700, lineHeight: 1.4, color: t.text }} />
          </div>
          <div style={{ display: "grid", gap: 7, marginTop: 10, paddingLeft: 38 }}>
            {(q.alternatives || []).map((a) => {
              const correct = a.position === q.answer_index;
              return (
                <div key={a.position} style={{ display: "flex", alignItems: "center", gap: 10, border: `1.5px solid ${correct ? "#1f9d6b" : t.line}`, background: correct ? "#1f9d6b11" : t.surfaceAlt, borderRadius: 10, padding: "8px 12px" }}>
                  <input type="radio" name={`q-${q.id}`} checked={correct} title="Correta"
                    onChange={() => { onSnap(); patchQuestion(qi, { answer_index: a.position }); }}
                    style={{ cursor: "pointer", accentColor: "#1f9d6b" }} />
                  <GrowField value={a.body} onFocus={onSnap}
                    onChange={(v) => patchQuestion(qi, { alternatives: q.alternatives.map((x) => (x.position === a.position ? { ...x, body: v } : x)) })}
                    placeholder={`Alternativa ${a.position + 1}`}
                    textStyle={{ fontSize: 14.5, color: t.text, lineHeight: 1.5 }} />
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------- slide rail thumbnail (structured, no layout) ----------
function Thumb({ t, slide }) {
  const snippet = slide.quiz
    ? `${slide.quiz.questions?.length || 0} questões`
    : (slide.body || (slide.bullets || []).join(" · ") || "").slice(0, 70);
  return (
    <div style={{ fontSize: 11, color: t.text, lineHeight: 1.35 }}>
      <div style={{ fontWeight: 700, marginBottom: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{slide.title || "(sem título)"}</div>
      <div style={{ color: t.muted, maxHeight: 28, overflow: "hidden" }}>{snippet}</div>
      {(slide.images || []).length > 0 && <div style={{ marginTop: 2 }}>🖼 {(slide.images).length}</div>}
    </div>
  );
}

export default function EditorPage() {
  const { t } = useTheme();
  const { blockId } = useParams();
  const navigate = useNavigate();
  const user = currentUser() || {};
  const [block, setBlock] = useState(null);
  const [slides, setSlides] = useState([]);
  const [sel, setSel] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState(null);
  const [preview, setPreview] = useState(false);
  const [confirmDelSlide, setConfirmDelSlide] = useState(null);
  const [genBusy, setGenBusy] = useState(false);
  const [avatar, setAvatar] = useState(null);

  useEffect(() => { api.getProfile().then((p) => setAvatar(p.avatar_url)).catch(() => {}); }, []);
  useEffect(() => {
    api.getBlockSlides(blockId).then((d) => { setBlock(d.block); setSlides(d.slides); })
      .catch(() => setBlock({ error: true }));
  }, [blockId]);

  const cur = slides[sel] || {};
  const isQuiz = !!cur.quiz;
  const flash = (kind, text) => { setStatus({ kind, text }); if (kind === "ok") setTimeout(() => setStatus(null), 2600); };

  // --- undo (Ctrl+Z): snapshot when a field gains focus + before structural ops ---
  const history = useRef([]);
  const snap = () => { history.current.push(JSON.stringify(slides)); if (history.current.length > 80) history.current.shift(); };
  const undo = () => { const prev = history.current.pop(); if (prev != null) { setSlides(JSON.parse(prev)); setDirty(true); } };
  useEffect(() => {
    const onKey = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); undo(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [slides]); // eslint-disable-line

  const patch = (p) => { setSlides(slides.map((s, i) => (i === sel ? { ...s, ...p } : s))); setDirty(true); };
  const patchQuestion = (qi, p) => {
    setSlides(slides.map((s, i) => (i === sel
      ? { ...s, quiz: { ...s.quiz, questions: s.quiz.questions.map((q, j) => (j === qi ? { ...q, ...p } : q)) } } : s)));
    setDirty(true);
  };

  // --- images (linked to the slide; identical to what the learner sees) ---
  const addImage = (img) => patch({ images: [...(cur.images || []), { id: img.image_id, url: img.url, alt_text: "" }] });
  const onUpload = async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    try { snap(); addImage(await api.uploadSlideImage(cur.id, file)); flash("ok", "Imagem adicionada ✓"); }
    catch (er) { flash("warn", er?.response?.data?.detail || "Falha no upload."); }
    e.target.value = "";
  };
  const onGenImage = async () => {
    if (!cur.id || genBusy) return;
    setGenBusy(true); flash("ok", "Gerando imagem com IA… (até ~30s)");
    try {
      const subject = (cur.title || block?.title || "ilustração do conteúdo").slice(0, 200);
      snap();
      addImage(await api.generateSlideImage(cur.id, `Ilustração didática, estilo flat moderno, sem texto, para: ${subject}`));
      flash("ok", "Imagem gerada por IA ✓");
    } catch (er) { flash("warn", er?.response?.data?.detail || "Falha ao gerar imagem (verifique sua chave no Perfil)."); }
    finally { setGenBusy(false); }
  };
  const onDetachImage = async (imageId) => {
    try { snap(); await api.detachSlideImage(cur.id, imageId); patch({ images: (cur.images || []).filter((im) => im.id !== imageId) }); }
    catch { flash("warn", "Falha ao remover imagem."); }
  };

  // --- add / delete slides ---
  const addSlide = async () => {
    try {
      const s = await api.addBlockSlide(blockId);
      snap(); setSlides((prev) => [...prev, s]); setSel(slides.length);
      flash("ok", "Slide adicionado ✓");
    } catch (e) { flash("warn", e?.response?.data?.detail || "Falha ao adicionar slide."); }
  };
  const deleteSlide = async (idx) => {
    const s = slides[idx];
    try {
      if (s?.id) await api.deleteBlockSlide(s.id);
      const next = slides.filter((_, i) => i !== idx);
      setSlides(next); setSel((p) => Math.max(0, Math.min(next.length - 1, p > idx ? p - 1 : p)));
      setConfirmDelSlide(null); flash("ok", "Slide excluído ✓");
    } catch (e) { flash("warn", e?.response?.data?.detail || "Falha ao excluir slide."); }
  };

  // --- save: structured fields only; layout:null clears any legacy freeform layout so the
  // learner view returns to the design-system rendering ---
  const save = async () => {
    setSaving(true);
    try {
      await api.saveBlockSlides(blockId, slides.map((s) => ({
        id: s.id,
        title: s.title ?? null,
        body: s.body ?? null,
        bullets: Array.isArray(s.bullets) ? s.bullets.filter((b) => String(b).trim()) : s.bullets ?? null,
        callouts: Array.isArray(s.callouts)
          ? s.callouts.map((c) => ({ ...c, itens: (c.itens || []).filter((x) => String(x).trim()) }))
          : s.callouts ?? null,
        layout: null,
        quiz: s.quiz ? { questions: s.quiz.questions.map((q) => ({ id: q.id, body: q.body, answer_index: q.answer_index, alternatives: q.alternatives })) } : undefined,
      })));
      setDirty(false);
      flash("ok", "Slides salvos ✓ — é exatamente assim que o aluno verá.");
    } catch (e) { flash("warn", e?.response?.data?.detail || "Erro ao salvar."); }
    finally { setSaving(false); }
  };

  if (!block) return <Center t={t}>Carregando…</Center>;
  if (block.error) return <Center t={t}>Não foi possível abrir o bloco (você é o dono?).</Center>;

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", background: t.bg, fontFamily: FONT, color: t.text }}>
      {/* header */}
      <header style={{ background: t.blueBar, color: "#fff", padding: "10px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", flex: "0 0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button onClick={() => navigate(-1)} style={{ border: 0, background: "transparent", color: "#fff", cursor: "pointer", display: "grid", placeItems: "center" }}><Icon d={ICONS.back} size={20} /></button>
          <Owl size={28} />
          <div><div style={{ fontSize: 15.5, fontWeight: 700 }}>{block.title}</div><div style={{ fontSize: 12, opacity: .9 }}>Editor da versão-base{dirty ? " · não salvo" : ""}</div></div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <RoleChip role="professor" name={user.username} avatarUrl={avatar} /><ThemeToggle onDark />
          <Button variant="ghost" onClick={() => setPreview((v) => !v)} style={{ background: "rgba(255,255,255,.14)", color: "#fff", border: "1px solid rgba(255,255,255,.3)" }}>{preview ? "✎ Editar" : "👁 Pré-visualizar"}</Button>
          <Button onClick={save} style={{ opacity: saving ? 0.6 : 1 }}>{saving ? "Salvando…" : "Salvar slides"}</Button>
        </div>
      </header>

      {status && <div style={{ background: (status.kind === "ok" ? t.ok : t.warn)[0], color: (status.kind === "ok" ? t.ok : t.warn)[1], padding: "7px 20px", fontSize: 13.5, flex: "0 0 auto" }}>{status.text}</div>}

      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "210px 1fr", gap: 12, padding: 12, minHeight: 0 }}>
        {/* slide rail */}
        <div style={{ background: t.surface, border: `1px solid ${t.line}`, borderRadius: 12, padding: 8, overflowY: "auto", display: "grid", gap: 8, alignContent: "start" }}>
          {slides.map((s, i) => (
            <div key={s.id} style={{ position: "relative" }}>
              <button onClick={() => setSel(i)}
                style={{ width: "100%", textAlign: "left", border: `2px solid ${i === sel ? t.blueBtn : t.line}`, background: t.surfaceAlt, borderRadius: 9, padding: 8, cursor: "pointer", color: t.text }}>
                <div style={{ fontSize: 10.5, color: t.muted, marginBottom: 4 }}>{i + 1} · {STAGE_LABEL[s.stage_type] || s.stage_type}</div>
                <Thumb t={t} slide={s} />
              </button>
              <button onClick={(e) => { e.stopPropagation(); setConfirmDelSlide(i); }} title="Excluir slide"
                style={{ position: "absolute", top: 4, right: 4, width: 22, height: 22, borderRadius: 6, border: 0, background: "rgba(15,23,42,.55)", color: "#fff", cursor: "pointer", fontSize: 14, lineHeight: 1, display: "grid", placeItems: "center" }}>×</button>
            </div>
          ))}
          <button onClick={addSlide}
            style={{ height: 38, border: `1px dashed ${t.dash}`, borderRadius: 9, background: t.surfaceAlt, color: t.blueBtn, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>+ Slide</button>
        </div>

        {/* main editing column — full width, in the design-system frame */}
        <div style={{ overflowY: "auto", minHeight: 0 }}>
          <div style={{ maxWidth: 920, margin: "0 auto", paddingBottom: 40 }}>
            <SlideShell trail={block.title} kicker={STAGE_LABEL[cur.stage_type] || cur.stage_type} current={sel + 1} total={slides.length}>
              {preview
                ? (isQuiz
                  ? <QuizEditor t={t} quiz={cur.quiz} patchQuestion={() => {}} onSnap={() => {}} />
                  : <ContentBody stage={cur} />)
                : (isQuiz
                  ? <QuizEditor t={t} quiz={cur.quiz} patchQuestion={patchQuestion} onSnap={snap} />
                  : <ContentEditor t={t} slide={cur} patch={patch} onSnap={snap}
                      onUpload={onUpload} onGenImage={onGenImage} onDetachImage={onDetachImage} genBusy={genBusy} />)}
            </SlideShell>
            <div style={{ textAlign: "center", marginTop: 12, fontSize: 12.5, color: t.muted }}>
              {preview ? "Pré-visualização — visão exata do aluno." : "Você edita direto na versão final · Ctrl+Z desfaz · clique em um campo e digite."}
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={confirmDelSlide !== null}
        title="Excluir slide"
        message={`Excluir o slide ${confirmDelSlide != null ? confirmDelSlide + 1 : ""} (${STAGE_LABEL[slides[confirmDelSlide]?.stage_type] || ""})? Esta ação não pode ser desfeita.`}
        confirmLabel="Excluir slide"
        danger
        onConfirm={() => deleteSlide(confirmDelSlide)}
        onCancel={() => setConfirmDelSlide(null)}
      />
    </div>
  );
}

function Center({ t, children }) { return <div style={{ minHeight: "100vh", background: t.bg, color: t.muted, fontFamily: FONT, display: "grid", placeItems: "center" }}>{children}</div>; }
