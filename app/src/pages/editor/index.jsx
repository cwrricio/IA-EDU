// Structured WYSIWYG Base-Version editor: you edit INSIDE the slide design-system —
// what you type is exactly what the learner sees (same SlideShell chrome, same styles).
// The freeform canvas (x/y elements) stays gone — it clipped long text in the learner view.
// What we DID bring back from the old canvas, but inside the design-system:
//   • inline formatting (bold / italic / underline / color) via a floating toolbar, stored as
//     light HTML in the same text fields and rendered identically by ContentBody (sanitizeRich);
//   • reorder the slide's sections (title / text / key-points / image / callouts) with ↑/↓,
//     persisted as layout.order (no `elements`, so the freeform renderer never activates);
//   • zoom in / out of the lamina, and drag-and-drop an image file straight onto the slide.
import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api, { currentUser } from "../../services/api";
import { useTheme, FONT, Owl, Button, Icon, ICONS, RoleChip, ThemeToggle, useIsMobile } from "../../ui";
import ConfirmModal from "../../components/ConfirmModal";
import { SlideShell, ContentBody, SECTION_KEYS } from "../bloco";

const STAGE_LABEL = {
  problematizacao: "Problematização", objetivos: "Objetivos", conteudo: "Conteúdo",
  block_recap: "Resumo pré-prova", block_summary: "Resumo do bloco",
  quiz_diagnostico: "Quiz diagnóstico", quiz_avaliativo: "Quiz avaliativo",
};
const SECTION_LABEL = { title: "Título", body: "Texto", bullets: "Pontos-chave", images: "Imagem", callouts: "Bloquinhos" };
const COLORS = ["#0f172a", "#2563eb", "#1f9d6b", "#dc2626", "#d97706", "#7c3aed"];

const autoGrow = (el) => { if (el) { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; } };

// Run a formatting command on the focused RichField. styleWithCSS is OFF for bold/italic/underline
// (so they serialise as <b>/<i>/<u>) and ON for foreColor (so it serialises as <span style=color>) —
// exactly the tags sanitizeRich keeps.
const exec = (cmd, val) => { document.execCommand("styleWithCSS", false, cmd === "foreColor"); document.execCommand(cmd, false, val); };

// ---------- plain auto-growing textarea (used for quiz fields, which are rendered as plain text) ----------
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

// ---------- rich (formatted) field: contentEditable that holds the same HTML ContentBody renders ----------
// Uncontrolled by design: we push `value` into the DOM only when the field is NOT focused, so typing
// (and execCommand formatting) never resets the caret. `single` blocks Enter for one-line fields.
function RichField({ value, onChange, onFocus, placeholder, textStyle, single }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || document.activeElement === el) return;
    const html = value || "";
    if (el.innerHTML !== html) el.innerHTML = html;
  }, [value]);
  return (
    <div ref={ref} contentEditable suppressContentEditableWarning className="rf" data-ph={placeholder}
      onFocus={onFocus}
      onInput={(e) => { let h = e.currentTarget.innerHTML; if (h === "<br>") h = ""; onChange(h); }}
      onKeyDown={single ? (e) => { if (e.key === "Enter") e.preventDefault(); } : undefined}
      style={{ display: "block", width: "100%", boxSizing: "border-box", outline: "none",
               whiteSpace: "pre-wrap", wordBreak: "break-word", ...textStyle }} />
  );
}

// Sticky formatting toolbar (#3) — centered; acts on whichever RichField is focused
// (selection kept via mousedown preventDefault). Each action snapshots first (onSnap) so
// Ctrl+Z reverts formatting AND colors. Active marks (bold/italic/underline) get a clear
// light-blue border + fill. Colors offer presets, recent picks and a full RGB picker.
function FormatToolbar({ t, onSnap }) {
  const [, force] = useState(0);
  const [recent, setRecent] = useState(() => {
    try { return JSON.parse(localStorage.getItem("editorRecentColors") || "[]"); } catch { return []; }
  });
  // re-evaluate active marks on every selection/caret move so the buttons reflect state
  useEffect(() => {
    const bump = () => force((n) => n + 1);
    document.addEventListener("selectionchange", bump);
    return () => document.removeEventListener("selectionchange", bump);
  }, []);
  const active = (cmd) => { try { return document.queryCommandState(cmd); } catch { return false; } };

  const run = (cmd, val) => { onSnap && onSnap(); exec(cmd, val); force((n) => n + 1); };
  const hold = (fn) => (e) => { e.preventDefault(); fn(); };
  const applyColor = (c) => {
    run("foreColor", c);
    setRecent((prev) => {
      const next = [c, ...prev.filter((x) => x.toLowerCase() !== c.toLowerCase())].slice(0, 6);
      try { localStorage.setItem("editorRecentColors", JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };

  const mark = (on) => ({
    border: `1.5px solid ${on ? t.blueBtn : t.line}`,
    background: on ? t.blueSoft : t.surface,
    color: on ? t.blueBtn : t.text,
    boxShadow: on ? `0 0 0 2px ${t.blueBtn}33` : "none",
    borderRadius: 7, width: 32, height: 30, cursor: "pointer", fontSize: 14, display: "grid", placeItems: "center",
  });
  const swatch = (c) => ({ width: 22, height: 22, borderRadius: 6, border: `1px solid ${t.line}`, background: c, cursor: "pointer" });

  return (
    <div style={{ position: "sticky", top: 0, zIndex: 5, display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: 7, padding: "8px 12px", marginBottom: 10, background: t.surfaceAlt, border: `1px solid ${t.line}`, borderRadius: 10 }}>
      <button title="Negrito (selecione o texto)" onMouseDown={hold(() => run("bold"))} style={{ ...mark(active("bold")), fontWeight: 800 }}>B</button>
      <button title="Itálico" onMouseDown={hold(() => run("italic"))} style={{ ...mark(active("italic")), fontStyle: "italic" }}>I</button>
      <button title="Sublinhado" onMouseDown={hold(() => run("underline"))} style={{ ...mark(active("underline")), textDecoration: "underline" }}>U</button>
      <span style={{ width: 1, height: 22, background: t.line, margin: "0 4px" }} />
      <span style={{ fontSize: 12, color: t.muted }}>cor:</span>
      {COLORS.map((c) => (
        <button key={c} title="Aplicar cor ao texto selecionado" onMouseDown={hold(() => applyColor(c))} style={swatch(c)} />
      ))}
      {/* full RGB picker */}
      <label title="Escolher cor (RGB)" onMouseDown={(e) => e.preventDefault()}
        style={{ ...swatch("conic-gradient(red,orange,yellow,lime,cyan,blue,magenta,red)"), display: "grid", placeItems: "center", position: "relative" }}>
        <input type="color" onChange={(e) => applyColor(e.target.value)}
          style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }} />
      </label>
      {recent.length > 0 && (
        <>
          <span style={{ width: 1, height: 22, background: t.line, margin: "0 2px" }} />
          <span style={{ fontSize: 11.5, color: t.muted }}>recentes:</span>
          {recent.map((c) => (
            <button key={c} title="Cor recente" onMouseDown={hold(() => applyColor(c))} style={swatch(c)} />
          ))}
        </>
      )}
    </div>
  );
}

// header strip above each reorderable section: label + ↑/↓
function SectionBar({ t, label, idx, count, onUp, onDown }) {
  const ctl = (disabled) => ({ border: `1px solid ${t.line}`, background: t.surface, color: disabled ? t.line : t.muted, borderRadius: 6, width: 24, height: 22, cursor: disabled ? "default" : "pointer", fontSize: 12, lineHeight: 1, display: "grid", placeItems: "center" });
  return (
    <div className="secbar" style={{ display: "flex", alignItems: "center", gap: 8, margin: "2px 0 6px", fontSize: 11, color: t.muted }}>
      <span style={{ textTransform: "uppercase", letterSpacing: ".06em", fontWeight: 700 }}>{label}</span>
      <div style={{ flex: 1, height: 1, background: t.line }} />
      <button title="Mover para cima" disabled={idx === 0} onClick={onUp} style={ctl(idx === 0)}>↑</button>
      <button title="Mover para baixo" disabled={idx === count - 1} onClick={onDown} style={ctl(idx === count - 1)}>↓</button>
    </div>
  );
}

// ---------- content slide editor — mirrors ContentBody styles 1:1, sections reorderable ----------
function ContentEditor({ t, slide, patch, onSnap, onUpload, onGenImage, onDetachImage, genBusy, moveSection }) {
  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const callouts = Array.isArray(slide.callouts) ? slide.callouts : [];
  const setBullets = (b) => patch({ bullets: b });
  const setCallouts = (c) => patch({ callouts: c });

  // which sections apply to this stage (callouts only for "conteudo"); ordered by slide.order
  const applicable = SECTION_KEYS.filter((k) => k !== "callouts" || slide.stage_type === "conteudo");
  const stored = Array.isArray(slide.order) ? slide.order.filter((k) => applicable.includes(k)) : [];
  const order = [...stored, ...applicable.filter((k) => !stored.includes(k))];

  const editors = {
    title: (
      <RichField value={slide.title} onFocus={onSnap} onChange={(v) => patch({ title: v })} single
        placeholder="Título do slide"
        textStyle={{ fontSize: 28, fontWeight: 800, letterSpacing: "-.4px", margin: "0 0 16px", color: t.text, lineHeight: 1.25 }} />
    ),
    body: (
      <RichField value={slide.body} onFocus={onSnap} onChange={(v) => patch({ body: v })}
        placeholder="Texto do slide…"
        textStyle={{ fontSize: 17.5, lineHeight: 1.7, margin: "0 0 16px", color: t.text }} />
    ),
    bullets: (bullets.length > 0 || slide.stage_type === "objetivos") ? (
      <div style={{ background: t.blueSoft, border: `1px solid ${t.blueBtn}22`, borderRadius: 14, padding: "14px 20px", margin: "4px 0 16px" }}>
        {bullets.map((bb, i) => (
          <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
            <span style={{ color: t.text, paddingTop: 6 }}>•</span>
            <RichField value={typeof bb === "string" ? bb : bb.text || ""} onFocus={onSnap}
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
    ) : (
      <button onClick={() => { onSnap(); setBullets([""]); }}
        style={{ margin: "0 0 16px", border: `1px dashed ${t.dash}`, borderRadius: 8, background: "transparent", color: t.blueBtn, fontWeight: 600, cursor: "pointer", fontSize: 13, padding: "6px 12px" }}>+ Pontos-chave</button>
    ),
    images: (
      <div style={{ margin: "4px 0 16px" }}>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-start" }}>
          {(slide.images || []).map((im) => (
            <div key={im.id} style={{ position: "relative" }}>
              <img src={im.url} alt={im.alt_text || ""}
                style={{ maxWidth: "100%", maxHeight: 320, borderRadius: 14, border: `1px solid ${t.line}`, display: "block" }} />
              <button onClick={() => onDetachImage(im.id)} title="Remover imagem"
                style={{ position: "absolute", top: 8, right: 8, width: 26, height: 26, borderRadius: 8, border: 0, background: "rgba(15,23,42,.6)", color: "#fff", cursor: "pointer", fontSize: 15, display: "grid", placeItems: "center" }}>×</button>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: (slide.images || []).length ? 12 : 0 }}>
          <label style={{ border: `1px dashed ${t.dash}`, borderRadius: 9, background: t.surfaceAlt, color: t.text, cursor: "pointer", padding: "8px 14px", fontSize: 13, fontWeight: 600 }}>
            📤 Enviar imagem<input type="file" accept="image/*" onChange={onUpload} style={{ display: "none" }} />
          </label>
          <button onClick={onGenImage} disabled={genBusy}
            style={{ border: `1px dashed ${t.blueBtn}66`, borderRadius: 9, background: t.blueSoft, color: t.blueBtn, cursor: "pointer", padding: "8px 14px", fontSize: 13, fontWeight: 700, opacity: genBusy ? 0.6 : 1 }}>
            {genBusy ? "Gerando…" : "✦ Gerar imagem com IA"}
          </button>
          <span style={{ alignSelf: "center", fontSize: 12, color: t.muted }}>ou arraste uma imagem para a lâmina</span>
        </div>
      </div>
    ),
    callouts: slide.stage_type === "conteudo"
      ? <CalloutsEditor t={t} callouts={callouts} setCallouts={setCallouts} onSnap={onSnap} />
      : null,
  };

  return (
    <div>
      {order.map((key, idx) => (
        <div key={key}>
          <SectionBar t={t} label={SECTION_LABEL[key]} idx={idx} count={order.length}
            onUp={() => moveSection(order, key, -1)} onDown={() => moveSection(order, key, +1)} />
          {editors[key]}
        </div>
      ))}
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
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 14 }}>
        {callouts.map((c, i) => {
          const itens = c.itens || [];
          return (
            <div key={i} style={{ border: `1px solid ${t.line}`, borderRadius: 14, padding: "14px 16px", background: t.surface }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <select value={c.kind || "revise"} onChange={(e) => { onSnap(); upd(i, { kind: e.target.value }); }}
                  title="Tipo do bloquinho"
                  style={{ border: 0, background: "transparent", fontSize: 16, cursor: "pointer", width: 34, color: t.text }}>
                  <option value="revise">📖</option><option value="aprofunde">🔎</option><option value="lembre">📌</option>
                </select>
                <RichField value={c.titulo} onFocus={onSnap} onChange={(v) => upd(i, { titulo: v })} single
                  placeholder={CALLOUT_META[c.kind]?.[1] || "Título"}
                  textStyle={{ fontWeight: 700, color: t.blueBtn, fontSize: 14.5 }} />
                <button onClick={() => { onSnap(); setCallouts(callouts.filter((_, j) => j !== i)); }} title="Remover bloquinho"
                  style={{ border: 0, background: "transparent", color: t.muted, cursor: "pointer", fontSize: 15 }}>🗑</button>
              </div>
              <div style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 11, color: t.muted, marginBottom: 4 }}>Conteúdo expandido (abre na barra lateral do aluno):</div>
                <RichField value={c.detalhe} onFocus={onSnap} onChange={(v) => upd(i, { detalhe: v })}
                  placeholder="Texto aprofundado — exemplos, analogias, passo a passo…"
                  textStyle={{ fontSize: 13.5, lineHeight: 1.6, color: t.text, background: t.surfaceAlt, border: `1px solid ${t.line}`, borderRadius: 8, padding: "8px 10px", minHeight: 60 }} />
              </div>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {itens.map((it, j) => (
                  <li key={j} style={{ fontSize: 14, lineHeight: 1.7, color: t.text }}>
                    <div style={{ display: "flex", gap: 6 }}>
                      <RichField value={it} onFocus={onSnap}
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

// ---------- quiz slide editor — full-width, one card per question (plain text fields) ----------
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
    : (slide.body || (slide.bullets || []).map((b) => (typeof b === "string" ? b : b.text || "")).join(" · ") || "")
        .replace(/<[^>]*>/g, "").slice(0, 70);
  const title = (slide.title || "").replace(/<[^>]*>/g, "") || "(sem título)";
  return (
    <div style={{ fontSize: 11, color: t.text, lineHeight: 1.35, overflow: "hidden" }}>
      <div style={{ fontWeight: 700, marginBottom: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</div>
      <div style={{ color: t.muted, maxHeight: 28, overflow: "hidden", wordBreak: "break-word" }}>{snippet}</div>
      {(slide.images || []).length > 0 && <div style={{ marginTop: 2 }}>🖼 {(slide.images).length}</div>}
    </div>
  );
}

export default function EditorPage() {
  const { t } = useTheme();
  const mobile = useIsMobile();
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
  const [zoom, setZoom] = useState(1);
  const [dropping, setDropping] = useState(false);

  useEffect(() => { api.getProfile().then((p) => setAvatar(p.avatar_url)).catch(() => {}); }, []);
  useEffect(() => {
    api.getBlockSlides(blockId).then((d) => {
      setBlock(d.block);
      // hoist any stored section order onto the slide so the editor and renderer agree
      setSlides((d.slides || []).map((s) => ({ ...s, order: s.layout && Array.isArray(s.layout.order) ? s.layout.order : undefined })));
    }).catch(() => setBlock({ error: true }));
  }, [blockId]);

  const cur = slides[sel] || {};
  const isQuiz = !!cur.quiz;
  const flash = (kind, text) => { setStatus({ kind, text }); if (kind === "ok") setTimeout(() => setStatus(null), 2600); };

  // --- undo (Ctrl+Z): snapshot when a field gains focus + before structural ops ---
  const history = useRef([]);
  const snap = () => { history.current.push(JSON.stringify(slides)); if (history.current.length > 80) history.current.shift(); };
  const undo = () => {
    const prev = history.current.pop();
    if (prev != null) {
      // blur the focused RichField so its uncontrolled contentEditable re-syncs from state
      // (RichField only pushes innerHTML when not focused) — makes Ctrl+Z revert text/colors too
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      setSlides(JSON.parse(prev)); setDirty(true);
    }
  };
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
  // reorder a design-system section within the current slide
  const moveSection = (order, key, dir) => {
    const i = order.indexOf(key); const j = i + dir;
    if (i < 0 || j < 0 || j >= order.length) return;
    const next = order.slice(); [next[i], next[j]] = [next[j], next[i]];
    snap(); patch({ order: next });
  };

  // --- images (linked to the slide; identical to what the learner sees) ---
  const addImage = (img) => patch({ images: [...(cur.images || []), { id: img.image_id, url: img.url, alt_text: "" }] });
  const uploadFile = async (file) => {
    if (!file || !cur.id) return;
    try { snap(); addImage(await api.uploadSlideImage(cur.id, file)); flash("ok", "Imagem adicionada ✓"); }
    catch (er) { flash("warn", er?.response?.data?.detail || "Falha no upload."); }
  };
  const onUpload = async (e) => { const f = e.target.files?.[0]; await uploadFile(f); e.target.value = ""; };
  const onDrop = async (e) => {
    e.preventDefault(); setDropping(false);
    const file = [...(e.dataTransfer?.files || [])].find((f) => f.type.startsWith("image/"));
    if (file) await uploadFile(file);
  };
  const onGenImage = async () => {
    if (!cur.id || genBusy) return;
    setGenBusy(true); flash("ok", "Gerando imagem com IA… (até ~30s)");
    try {
      const subject = ((cur.title || block?.title || "ilustração do conteúdo").replace(/<[^>]*>/g, "")).slice(0, 200);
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

  // --- save: structured fields + section order in layout.order (NO freeform `elements`, so the
  // learner view stays in the design-system) ---
  const save = async () => {
    setSaving(true);
    try {
      await api.saveBlockSlides(blockId, slides.map((s) => ({
        id: s.id,
        title: s.title ?? null,
        body: s.body ?? null,
        bullets: Array.isArray(s.bullets) ? s.bullets.filter((b) => String(typeof b === "string" ? b : b.text || "").trim()) : s.bullets ?? null,
        callouts: Array.isArray(s.callouts)
          ? s.callouts.map((c) => ({ ...c, itens: (c.itens || []).filter((x) => String(x).trim()) }))
          : s.callouts ?? null,
        layout: Array.isArray(s.order) && s.order.length ? { order: s.order } : null,
        quiz: s.quiz ? { questions: s.quiz.questions.map((q) => ({ id: q.id, body: q.body, answer_index: q.answer_index, alternatives: q.alternatives })) } : undefined,
      })));
      setDirty(false);
      flash("ok", "Slides salvos ✓ — é exatamente assim que o aluno verá.");
    } catch (e) { flash("warn", e?.response?.data?.detail || "Erro ao salvar."); }
    finally { setSaving(false); }
  };

  if (!block) return <Center t={t}>Carregando…</Center>;
  if (block.error) return <Center t={t}>Não foi possível abrir o bloco (você é o dono?).</Center>;

  // floating zoom control (#1): centered at the bottom of the editing canvas
  const zoomBtn = { border: `1px solid ${t.line}`, background: t.surface, color: t.text, width: 30, height: 30, borderRadius: 8, cursor: "pointer", fontSize: 17, display: "grid", placeItems: "center" };

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", background: t.bg, fontFamily: FONT, color: t.text }}>
      {/* placeholder styling for the contentEditable rich fields */}
      <style>{`.rf:empty:before{content:attr(data-ph);color:${t.muted};opacity:.7;pointer-events:none}`}</style>
      {/* header */}
      <header style={{ background: t.blueBar, color: "#fff", padding: "10px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", flex: "0 0 auto", flexWrap: mobile ? "wrap" : "nowrap", gap: mobile ? 8 : 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
          <button onClick={() => navigate(-1)} style={{ border: 0, background: "transparent", color: "#fff", cursor: "pointer", display: "grid", placeItems: "center" }}><Icon d={ICONS.back} size={20} /></button>
          <Owl size={28} />
          <div style={{ minWidth: 0 }}><div style={{ fontSize: 15.5, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{block.title}</div><div style={{ fontSize: 12, opacity: .9 }}>Editor da versão-base{dirty ? " · não salvo" : ""}</div></div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          {!mobile && <RoleChip role={user.role === "admin" ? "admin" : "professor"} name={user.username} avatarUrl={avatar} />}<ThemeToggle onDark />
          <Button variant="ghost" onClick={() => setPreview((v) => !v)} style={{ background: "rgba(255,255,255,.14)", color: "#fff", border: "1px solid rgba(255,255,255,.3)" }}>{preview ? "✎ Editar" : "👁 Pré-visualizar"}</Button>
          <Button onClick={save} style={{ opacity: saving ? 0.6 : 1 }}>{saving ? "Salvando…" : "Salvar slides"}</Button>
        </div>
      </header>

      {status && <div style={{ background: (status.kind === "ok" ? t.ok : t.warn)[0], color: (status.kind === "ok" ? t.ok : t.warn)[1], padding: "7px 20px", fontSize: 13.5, flex: "0 0 auto" }}>{status.text}</div>}

      <div style={{ flex: 1, display: "grid", gridTemplateColumns: mobile ? "1fr" : "210px 1fr", gridTemplateRows: mobile ? "auto 1fr" : "1fr", gap: 12, padding: 12, minHeight: 0 }}>
        {/* slide rail — vertical strip on desktop; horizontal scroll strip on mobile (#10) */}
        <div style={mobile
          ? { background: t.surface, border: `1px solid ${t.line}`, borderRadius: 12, padding: 8, overflowX: "auto", overflowY: "hidden", display: "flex", flexDirection: "row", gap: 8, alignItems: "stretch" }
          : { minWidth: 0, background: t.surface, border: `1px solid ${t.line}`, borderRadius: 12, padding: 8, overflowY: "auto", overflowX: "hidden", display: "grid", gap: 8, alignContent: "start" }}>
          {slides.map((s, i) => (
            <div key={s.id} style={{ position: "relative", minWidth: mobile ? 150 : 0, flex: mobile ? "0 0 150px" : undefined }}>
              <button onClick={() => setSel(i)}
                style={{ width: "100%", minWidth: 0, textAlign: "left", border: `2px solid ${i === sel ? t.blueBtn : t.line}`, background: t.surfaceAlt, borderRadius: 9, padding: 8, cursor: "pointer", color: t.text, overflow: "hidden" }}>
                <div style={{ fontSize: 10.5, color: t.muted, marginBottom: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i + 1} · {STAGE_LABEL[s.stage_type] || s.stage_type}</div>
                <Thumb t={t} slide={s} />
              </button>
              <button onClick={(e) => { e.stopPropagation(); setConfirmDelSlide(i); }} title="Excluir slide"
                style={{ position: "absolute", top: 4, right: 4, width: 22, height: 22, borderRadius: 6, border: 0, background: "rgba(15,23,42,.55)", color: "#fff", cursor: "pointer", fontSize: 14, lineHeight: 1, display: "grid", placeItems: "center" }}>×</button>
            </div>
          ))}
          <button onClick={addSlide}
            style={{ height: mobile ? "auto" : 38, minWidth: mobile ? 96 : 0, flex: mobile ? "0 0 96px" : undefined, border: `1px dashed ${t.dash}`, borderRadius: 9, background: t.surfaceAlt, color: t.blueBtn, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>+ Slide</button>
        </div>

        {/* main editing column — full width, in the design-system frame, drag-and-drop image target */}
        <div style={{ overflow: "auto", minHeight: 0, position: "relative" }}
          onDragOver={(e) => { if (!isQuiz && !preview) { e.preventDefault(); setDropping(true); } }}
          onDragLeave={(e) => { if (e.currentTarget === e.target) setDropping(false); }}
          onDrop={(e) => { if (!isQuiz && !preview) onDrop(e); }}>
          <div style={{ width: `${100 / zoom}%`, zoom, transformOrigin: "top center" }}>
            <div style={{ maxWidth: 920, margin: "0 auto", paddingBottom: 40 }}>
              {!preview && !isQuiz && <FormatToolbar t={t} onSnap={snap} />}
              <SlideShell trail={block.title} kicker={STAGE_LABEL[cur.stage_type] || cur.stage_type} current={sel + 1} total={slides.length}>
                {preview
                  ? (isQuiz
                    ? <QuizEditor t={t} quiz={cur.quiz} patchQuestion={() => {}} onSnap={() => {}} />
                    : <ContentBody stage={cur} />)
                  : (isQuiz
                    ? <QuizEditor t={t} quiz={cur.quiz} patchQuestion={patchQuestion} onSnap={snap} />
                    : <ContentEditor t={t} slide={cur} patch={patch} onSnap={snap} moveSection={moveSection}
                        onUpload={onUpload} onGenImage={onGenImage} onDetachImage={onDetachImage} genBusy={genBusy} />)}
              </SlideShell>
              <div style={{ textAlign: "center", marginTop: 12, fontSize: 12.5, color: t.muted }}>
                {preview ? "Pré-visualização — visão exata do aluno." : "Você edita direto na versão final · negrito/itálico/cor na barra · ↑/↓ reordena seções · Ctrl+Z desfaz."}
              </div>
            </div>
          </div>
          {dropping && (
            <div style={{ position: "absolute", inset: 8, border: `2px dashed ${t.blueBtn}`, borderRadius: 14, background: `${t.blueBtn}10`, display: "grid", placeItems: "center", pointerEvents: "none", color: t.blueBtn, fontWeight: 700, fontSize: 16 }}>
              Solte a imagem para adicionar ao slide
            </div>
          )}
          {/* centered floating zoom control (#1) */}
          <div style={{ position: "absolute", bottom: 16, left: "50%", transform: "translateX(-50%)", display: "flex", alignItems: "center", gap: 5, padding: 5, background: t.surfaceAlt, border: `1px solid ${t.line}`, borderRadius: 999, boxShadow: t.shadow, zIndex: 6 }}>
            <button title="Diminuir zoom" onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.1).toFixed(2)))} style={{ ...zoomBtn, borderRadius: 999 }}>−</button>
            <button title="Restaurar zoom" onClick={() => setZoom(1)} style={{ ...zoomBtn, width: 52, fontSize: 12.5, fontWeight: 700, borderRadius: 999 }}>{Math.round(zoom * 100)}%</button>
            <button title="Aumentar zoom" onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.1).toFixed(2)))} style={{ ...zoomBtn, borderRadius: 999 }}>+</button>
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
