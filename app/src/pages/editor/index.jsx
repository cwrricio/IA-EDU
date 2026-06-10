// Canva-like Base Version editor (#21). Loads a Block's slides, edits title/body on a
// canvas + properties panel, and publishes via PUT /api/blocks/{id}/slides.
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api, { currentUser, clearSession } from "../../services/api";
import { useTheme, FONT, Owl, Button, Icon, ICONS, RoleChip, ThemeToggle } from "../../ui";

const STAGE_LABEL = {
  problematizacao: "Problematização", objetivos: "Objetivos", conteudo: "Conteúdo",
  block_recap: "Resumo pré-prova", block_summary: "Resumo do bloco",
  quiz_diagnostico: "Quiz diagnóstico", quiz_avaliativo: "Quiz avaliativo",
};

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

  useEffect(() => {
    api.getBlockSlides(blockId).then((d) => { setBlock(d.block); setSlides(d.slides); }).catch(() => setBlock({ error: true }));
  }, [blockId]);

  const update = (field, value) => {
    setSlides(slides.map((s, i) => (i === sel ? { ...s, [field]: value } : s)));
    setDirty(true);
  };

  // bullet helpers (non-quiz slides)
  const setBullet = (i, v) => update("bullets", (cur.bullets || []).map((b, j) => (j === i ? v : b)));
  const addBullet = () => update("bullets", [...(cur.bullets || []), ""]);
  const rmBullet = (i) => update("bullets", (cur.bullets || []).filter((_, j) => j !== i));

  // quiz helpers (quiz slides)
  const setQ = (qi, patch) => update("quiz", { ...cur.quiz, questions: cur.quiz.questions.map((q, j) => (j === qi ? { ...q, ...patch } : q)) });
  const setAlt = (qi, ai, v) => setQ(qi, { alternatives: cur.quiz.questions[qi].alternatives.map((a, j) => (j === ai ? { ...a, body: v } : a)) });

  // image generation (educator key -> MinIO) #9
  const [imgPrompt, setImgPrompt] = useState("");
  const [genImg, setGenImg] = useState(false);
  const generateImage = async () => {
    if (!imgPrompt.trim()) return setStatus({ kind: "warn", text: "Descreva a imagem." });
    setGenImg(true);
    try {
      const img = await api.generateSlideImage(cur.id, imgPrompt.trim());
      // attach to current slide locally (no full reload)
      setSlides(slides.map((s, i) => (i === sel ? { ...s, images: [...(s.images || []), img] } : s)));
      setImgPrompt("");
      setStatus({ kind: "ok", text: "Imagem gerada e anexada ✓" });
      setTimeout(() => setStatus(null), 3000);
    } catch (e) {
      setStatus({ kind: "warn", text: e?.response?.data?.detail || "Falha ao gerar imagem (verifique sua chave)." });
    } finally { setGenImg(false); }
  };

  const publish = async () => {
    setSaving(true);
    try {
      await api.saveBlockSlides(blockId, slides.map((s) => ({
        id: s.id, title: s.title, body: s.body,
        bullets: Array.isArray(s.bullets) ? s.bullets : undefined,
        quiz: s.quiz ? { questions: s.quiz.questions.map((q) => ({
          id: q.id, body: q.body, answer_index: q.answer_index, alternatives: q.alternatives,
        })) } : undefined,
      })));
      setDirty(false);
      setStatus({ kind: "ok", text: "Versão-base publicada ✓" });
      setTimeout(() => setStatus(null), 3000);
    } catch (e) {
      setStatus({ kind: "warn", text: e?.response?.data?.detail || "Erro ao publicar." });
    } finally { setSaving(false); }
  };

  if (!block) return <div style={{ minHeight: "100vh", background: t.bg, color: t.muted, fontFamily: FONT, display: "grid", placeItems: "center" }}>Carregando…</div>;
  if (block.error) return <div style={{ minHeight: "100vh", background: t.bg, color: t.muted, fontFamily: FONT, display: "grid", placeItems: "center" }}>Não foi possível abrir o bloco (você é o dono?).</div>;

  const cur = slides[sel] || {};
  const isQuiz = (cur.stage_type || "").startsWith("quiz");

  return (
    <div style={{ minHeight: "100vh", background: t.bg, fontFamily: FONT, color: t.text }}>
      <header style={{ background: t.blueBar, color: "#fff", padding: "12px 24px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button onClick={() => navigate(-1)} style={{ border: 0, background: "transparent", color: "#fff", cursor: "pointer", display: "grid", placeItems: "center" }}><Icon d={ICONS.back} size={20} /></button>
          <Owl size={30} />
          <div><div style={{ fontSize: 16, fontWeight: 700 }}>{block.title}</div><div style={{ fontSize: 12.5, opacity: .9 }}>Editor da versão-base{dirty ? " · alterações não salvas" : ""}</div></div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <RoleChip role="professor" name={user.username} /><ThemeToggle />
          <Button onClick={publish} style={{ opacity: saving ? 0.6 : 1 }}>{saving ? "Publicando…" : "Publicar"}</Button>
          <Button variant="ghost" onClick={() => { clearSession(); navigate("/login"); }}>Sair</Button>
        </div>
      </header>

      {status && <div style={{ background: (status.kind === "ok" ? t.ok : t.warn)[0], color: (status.kind === "ok" ? t.ok : t.warn)[1], padding: "8px 24px", fontSize: 14 }}>{status.text}</div>}

      <div style={{ display: "grid", gridTemplateColumns: "220px 1fr 280px", gap: 16, padding: 16, alignItems: "start" }}>
        {/* slide rail */}
        <div style={{ background: t.surface, border: `1px solid ${t.line}`, borderRadius: 14, padding: 8, display: "grid", gap: 6 }}>
          {slides.map((s, i) => (
            <button key={s.id} onClick={() => setSel(i)}
              style={{ textAlign: "left", border: `1px solid ${i === sel ? t.blueBtn : t.line}`, background: i === sel ? t.blueSoft : t.surfaceAlt, borderRadius: 9, padding: "9px 11px", cursor: "pointer", color: t.text }}>
              <div style={{ fontSize: 11, color: t.muted, marginBottom: 2 }}>{i + 1} · {STAGE_LABEL[s.stage_type] || s.stage_type}</div>
              <div style={{ fontSize: 13.5, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.title || "(sem título)"}</div>
            </button>
          ))}
        </div>

        {/* canvas */}
        <div style={{ background: t.surfaceAlt, border: `1px solid ${t.line}`, borderRadius: 14, padding: 28, minHeight: 460, display: "grid", placeItems: "center" }}>
          <div style={{ width: "100%", maxWidth: 640, aspectRatio: "16/10", background: t.surface, borderRadius: 12, boxShadow: t.shadow, padding: 36, overflow: "auto" }}>
            <div style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em", color: t.blueBtn, marginBottom: 10 }}>{STAGE_LABEL[cur.stage_type] || cur.stage_type}</div>
            <div style={{ fontSize: 26, fontWeight: 700, color: t.text, marginBottom: 14 }}>{cur.title || "Sem título"}</div>
            {isQuiz
              ? <div style={{ display: "grid", gap: 14 }}>
                  <div style={{ color: t.muted, fontSize: 13 }}>{cur.quiz?.questions?.length || 0} questões · a resposta correta aparece destacada</div>
                  {(cur.quiz?.questions || []).map((q, qi) => (
                    <div key={q.id} style={{ borderTop: `1px solid ${t.line}`, paddingTop: 10 }}>
                      <div style={{ fontSize: 14.5, fontWeight: 600, marginBottom: 6 }}>{qi + 1}. {q.body || "(sem enunciado)"}</div>
                      <div style={{ display: "grid", gap: 4 }}>
                        {(q.alternatives || []).map((a) => (
                          <div key={a.position} style={{ fontSize: 13.5, color: a.position === q.answer_index ? t.blueBtn : t.muted, fontWeight: a.position === q.answer_index ? 700 : 400 }}>
                            {a.position === q.answer_index ? "✓ " : "○ "}{a.body}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              : <p style={{ fontSize: 16, lineHeight: 1.6, color: t.text, whiteSpace: "pre-wrap" }}>{cur.body || "(sem conteúdo)"}</p>}
            {!isQuiz && Array.isArray(cur.bullets) && cur.bullets.length > 0 && (
              <ul style={{ fontSize: 15, lineHeight: 1.7, color: t.muted, marginTop: 10, paddingLeft: 20 }}>{cur.bullets.map((b, i) => <li key={i}>{typeof b === "string" ? b : b.text || JSON.stringify(b)}</li>)}</ul>
            )}
            {Array.isArray(cur.images) && cur.images.length > 0 && (
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
                {cur.images.map((im) => (
                  <img key={im.id} src={im.url} alt={im.alt_text || ""} title={im.alt_text || ""}
                    style={{ maxWidth: 180, maxHeight: 140, borderRadius: 8, border: `1px solid ${t.line}`, objectFit: "cover" }} />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* properties */}
        <div style={{ background: t.surface, border: `1px solid ${t.line}`, borderRadius: 14, padding: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em", color: t.muted, marginBottom: 12 }}>Propriedades</div>
          <label style={{ fontSize: 13, color: t.muted }}>Título</label>
          <input value={cur.title || ""} onChange={(e) => update("title", e.target.value)}
            style={{ width: "100%", boxSizing: "border-box", marginTop: 5, marginBottom: 14, border: `1px solid ${t.line}`, borderRadius: 8, padding: "9px 11px", fontSize: 14, background: t.surfaceAlt, color: t.text }} />
          {!isQuiz && (
            <>
              <label style={{ fontSize: 13, color: t.muted }}>Conteúdo</label>
              <textarea value={cur.body || ""} onChange={(e) => update("body", e.target.value)}
                style={{ width: "100%", boxSizing: "border-box", marginTop: 5, minHeight: 160, resize: "vertical", border: `1px solid ${t.line}`, borderRadius: 8, padding: "9px 11px", fontSize: 14, background: t.surfaceAlt, color: t.text, fontFamily: "inherit", lineHeight: 1.5 }} />
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "16px 0 6px" }}>
                <label style={{ fontSize: 13, color: t.muted }}>Tópicos (bullets)</label>
                <button onClick={addBullet} style={{ border: 0, background: "transparent", color: t.blueBtn, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>+ Adicionar</button>
              </div>
              <div style={{ display: "grid", gap: 6 }}>
                {(cur.bullets || []).map((b, i) => (
                  <div key={i} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <input value={typeof b === "string" ? b : (b.text || "")} onChange={(e) => setBullet(i, e.target.value)}
                      style={{ flex: 1, boxSizing: "border-box", border: `1px solid ${t.line}`, borderRadius: 8, padding: "7px 10px", fontSize: 13.5, background: t.surfaceAlt, color: t.text }} />
                    <button onClick={() => rmBullet(i)} style={{ border: 0, background: "transparent", color: t.muted, cursor: "pointer", fontSize: 17 }}>×</button>
                  </div>
                ))}
              </div>
              <label style={{ fontSize: 13, color: t.muted, display: "block", margin: "16px 0 6px" }}>Imagem com IA <span style={{ fontWeight: 400 }}>(sua chave)</span></label>
              <textarea value={imgPrompt} onChange={(e) => setImgPrompt(e.target.value)} placeholder="Descreva a imagem a gerar…"
                style={{ width: "100%", boxSizing: "border-box", minHeight: 50, resize: "vertical", border: `1px solid ${t.line}`, borderRadius: 8, padding: "7px 10px", fontSize: 13, background: t.surfaceAlt, color: t.text, fontFamily: "inherit" }} />
              <button onClick={generateImage} disabled={genImg}
                style={{ width: "100%", marginTop: 7, border: 0, borderRadius: 8, padding: "9px", background: t.blueBtn, color: "#fff", fontSize: 13.5, fontWeight: 600, cursor: genImg ? "default" : "pointer", opacity: genImg ? 0.6 : 1 }}>
                {genImg ? "Gerando…" : "Gerar imagem ✦"}
              </button>
            </>
          )}
          {isQuiz && (
            <div style={{ display: "grid", gap: 16 }}>
              {(cur.quiz?.questions || []).map((q, qi) => (
                <div key={q.id} style={{ borderTop: `1px solid ${t.line}`, paddingTop: 12 }}>
                  <label style={{ fontSize: 12, color: t.muted, fontWeight: 600 }}>Questão {qi + 1}</label>
                  <textarea value={q.body || ""} onChange={(e) => setQ(qi, { body: e.target.value })}
                    style={{ width: "100%", boxSizing: "border-box", marginTop: 5, minHeight: 50, resize: "vertical", border: `1px solid ${t.line}`, borderRadius: 8, padding: "7px 10px", fontSize: 13.5, background: t.surfaceAlt, color: t.text, fontFamily: "inherit" }} />
                  <div style={{ display: "grid", gap: 5, marginTop: 7 }}>
                    {(q.alternatives || []).map((a, ai) => (
                      <div key={a.position} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        <input type="radio" name={`correct-${q.id}`} checked={a.position === q.answer_index}
                          onChange={() => setQ(qi, { answer_index: a.position })} title="Marcar como correta" style={{ cursor: "pointer" }} />
                        <input value={a.body || ""} onChange={(e) => setAlt(qi, ai, e.target.value)}
                          style={{ flex: 1, boxSizing: "border-box", border: `1px solid ${a.position === q.answer_index ? t.blueBtn : t.line}`, borderRadius: 7, padding: "6px 9px", fontSize: 13, background: t.surfaceAlt, color: t.text }} />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
