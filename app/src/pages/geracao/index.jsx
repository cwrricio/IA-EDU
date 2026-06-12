// Geração (#21/#22) — HITL authoring wizard driven by the Authoring Agent (AGNO).
// Materiais (upload) → Objetivos → Tópicos → Blocos → Publicar. The Agent SUGGESTS at
// each stage; the professor edits and validates (Curation Gate) before the next.
import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../services/api";
import EducatorShell from "../../components/EducatorShell";
import ShareTrail from "../../components/ShareTrail";
import { useTheme, Card, Button, Switch, Icon, ICONS } from "../../ui";

const STEPS = ["Materiais", "Objetivos", "Tópicos", "Blocos", "Publicar"];

function Stepper({ step }) {
  const { t } = useTheme();
  return (
    <div style={{ display: "flex", gap: 8, marginBottom: 22, flexWrap: "wrap" }}>
      {STEPS.map((s, i) => {
        const done = i < step, on = i === step;
        return (
          <div key={s} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, fontWeight: on ? 700 : 500, color: on ? t.text : done ? t.blueBtn : t.muted }}>
            <span style={{ width: 24, height: 24, borderRadius: 999, display: "grid", placeItems: "center", fontSize: 12, fontWeight: 700, color: "#fff", background: on ? t.blueBtn : done ? t.blueStrong : t.dash }}>{i + 1}</span>
            {s}{i < STEPS.length - 1 && <span style={{ color: t.line }}>›</span>}
          </div>
        );
      })}
    </div>
  );
}

// Small inline spinner used while the IA analyzes a PDF / generates blocks (#2/#5).
function Spinner({ size = 30 }) {
  const { t } = useTheme();
  return (
    <span style={{ width: size, height: size, borderRadius: "50%", border: `3px solid ${t.blueBtn}33`, borderTopColor: t.blueBtn, display: "inline-block", animation: "mentoria-spin .8s linear infinite" }}>
      <style>{"@keyframes mentoria-spin{to{transform:rotate(360deg)}}"}</style>
    </span>
  );
}

const autoGrow = (el) => { if (el) { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; } };

// Editable line list (objectives/topics). Declared at MODULE level — defining it inside the
// page gave it a new component identity on every keystroke, remounting the textarea and
// dropping focus after one character. Textareas auto-grow so long text is fully visible;
// reorder drag starts from the grip handle only.
function LineList({ t, arr, set, placeholder, dnd, drag, setDrag, onDrop }) {
  const setLine = (i, v) => set(arr.map((x, j) => (j === i ? v : x)));
  return (
    <div style={{ display: "grid", gap: 8 }}>
      {arr.map((v, i) => (
        <div key={i}
          onDragOver={(e) => { if (dnd) e.preventDefault(); }}
          onDrop={() => dnd && onDrop(i)}
          style={{ display: "flex", alignItems: "flex-start", gap: 8, border: `1px solid ${dnd && drag === i ? t.blueBtn : t.line}`, background: t.surfaceAlt, borderRadius: 10, padding: "6px 10px", opacity: dnd && drag === i ? 0.5 : 1 }}>
          {dnd && (
            <span draggable onDragStart={() => setDrag(i)} onDragEnd={() => setDrag(null)} title="Arraste para reordenar"
              style={{ color: t.muted, cursor: "grab", paddingTop: 8 }}><Icon d={ICONS.grip} size={18} /></span>
          )}
          <span style={{ color: t.muted, fontSize: 13, width: 18, paddingTop: 9 }}>{i + 1}</span>
          <textarea rows={1} ref={autoGrow}
            style={{ flex: 1, border: 0, background: "transparent", color: t.text, fontSize: 15, outline: "none", padding: "7px 0", resize: "none", overflow: "hidden", fontFamily: "inherit", lineHeight: 1.5 }}
            value={v} onChange={(e) => { setLine(i, e.target.value); autoGrow(e.target); }} placeholder={`${placeholder} ${i + 1}`} />
          <span title="Editável" style={{ color: t.muted, opacity: 0.5, fontSize: 13, paddingTop: 8 }}>✎</span>
          <button onClick={() => set(arr.filter((_, j) => j !== i))} style={{ border: 0, background: "transparent", color: t.muted, cursor: "pointer", fontSize: 18, paddingTop: 6 }}>×</button>
        </div>
      ))}
      <button onClick={() => set([...arr, ""])} style={{ height: 40, border: `1px dashed ${t.dash}`, borderRadius: 10, background: t.surfaceAlt, color: t.blueBtn, fontSize: 14, fontWeight: 600, cursor: "pointer" }}>+ Adicionar</button>
    </div>
  );
}

// Makes it obvious every generated step is editable (#3).
function EditHint({ t, children }) {
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 7, background: t.blueSoft, color: t.blueBtn, borderRadius: 999, padding: "5px 12px", fontSize: 12.5, fontWeight: 600, marginBottom: 14 }}>
      <span>✏️</span> {children}
    </div>
  );
}

export default function GeracaoPage() {
  const { t } = useTheme();
  const navigate = useNavigate();
  const { pathId: resumeId } = useParams();   // /trilhas/:pathId/editar → resume a draft
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(!!resumeId);
  const [status, setStatus] = useState(null);

  const [title, setTitle] = useState("");
  const [context, setContext] = useState("");      // analysis of the uploaded Source
  const [analysis, setAnalysis] = useState("");
  const [images, setImages] = useState(false);
  const [pathId, setPathId] = useState(null);
  const [objectives, setObjectives] = useState([]); // editable lines
  const [topics, setTopics] = useState([]);         // editable lines
  const [drag, setDrag] = useState(null);
  const [blocks, setBlocks] = useState(null);
  const [requiresPrereq, setRequiresPrereq] = useState(true);  // #4 sequential blocks toggle
  const [allowBlank, setAllowBlank] = useState(true);          // #20 allow blank answers
  const [published, setPublished] = useState(null);   // {code} after publishing
  const [uploading, setUploading] = useState(false);  // PDF analysis in flight (#2 loader)
  const [dropFile, setDropFile] = useState(false);    // file drag-over the upload area (#1)

  // Resume an existing draft: load its detail + blocks and jump to the furthest stage.
  useEffect(() => {
    if (!resumeId) return;
    (async () => {
      try {
        const d = await api.getPathDetail(resumeId);
        setPathId(Number(resumeId));
        setTitle(d.title || "");
        const objs = d.objectives || [];
        const tops = (d.topics || []).map((x) => x.title);
        setObjectives(objs);
        setTopics(tops);
        if (typeof d.requires_prerequisite === "boolean") setRequiresPrereq(d.requires_prerequisite);
        if (typeof d.allow_blank_answers === "boolean") setAllowBlank(d.allow_blank_answers);
        let blks = null;
        try {
          const res = await api.getPathBlocks(resumeId);
          if (res.blocks?.length) blks = res.blocks.map((b) => ({ block_id: b.id, title: b.title, slides: (b.slides || []).length }));
        } catch { /* none yet */ }
        setBlocks(blks);
        setStep(blks ? 3 : tops.length ? 2 : objs.length ? 1 : 0);
      } catch (e) {
        flash("warn", "Não foi possível carregar a trilha.");
      } finally { setLoading(false); }
    })();
  }, [resumeId]); // eslint-disable-line

  const flash = (kind, text) => { setStatus({ kind, text }); if (kind === "ok") setTimeout(() => setStatus(null), 4000); };
  const inp = { width: "100%", boxSizing: "border-box", border: `1px solid ${t.line}`, borderRadius: 10, background: t.surfaceAlt, padding: "12px 14px", fontSize: 15, color: t.text };
  const err = (e, fallback) => flash("warn", e?.response?.data?.detail || fallback);

  // editable line list helpers
  const onDrop = (i) => { if (drag === null || drag === i) return; const n = [...topics]; const [m] = n.splice(drag, 1); n.splice(i, 0, m); setTopics(n); setDrag(null); };

  // --- step actions ---
  const [sourceId, setSourceId] = useState(null);

  const uploadMaterial = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const r = await api.uploadSource(file);
      setAnalysis(r.analysis || ""); setContext(r.analysis || "");
      if (r.source_id) setSourceId(r.source_id);
      flash("ok", `Material analisado (${r.chars} caracteres).`);
    } catch (e) { err(e, "Falha ao analisar (verifique sua chave de IA no Perfil)."); }
    finally { setUploading(false); }
  };
  const onDropFile = (e) => {
    e.preventDefault(); setDropFile(false);
    const f = [...(e.dataTransfer?.files || [])].find((x) => /\.(pdf|txt)$/i.test(x.name));
    if (f) uploadMaterial(f); else flash("warn", "Solte um arquivo PDF ou TXT.");
  };

  const startPath = async () => {
    if (!title.trim()) return flash("warn", "Dê um título à trilha.");
    setBusy(true);
    try {
      await api.setImagePrefs(images).catch(() => {});
      if (!pathId) {
        const res = await api.createPath({ title: title.trim(), ...(sourceId ? { source_id: sourceId } : {}) });
        setPathId(res.path_id);
      }
      if (!context) setContext(title.trim());
      setStep(1);
    } catch (e) { err(e, "Erro ao criar a trilha."); }
    finally { setBusy(false); }
  };

  const suggestObjectives = async () => {
    setBusy(true);
    try {
      const r = await api.suggestObjectives(pathId, context);
      const lines = [r.general, ...(r.specific || []).map((s) => s.text)].filter(Boolean);
      setObjectives(lines.length ? lines : [""]);
    } catch (e) { err(e, "Falha ao sugerir (verifique sua chave de IA)."); }
    finally { setBusy(false); }
  };
  const saveObjectives = async () => {
    setBusy(true);
    try { await api.saveObjectives(pathId, objectives.map((s) => s.trim()).filter(Boolean)); setStep(2); }
    catch (e) { err(e, "Erro ao salvar objetivos."); } finally { setBusy(false); }
  };

  const suggestTopics = async () => {
    setBusy(true);
    try {
      const r = await api.suggestTopics(pathId, context, objectives.join("; "));
      setTopics((r.topics || []).map((tp) => tp.title).filter(Boolean));
    } catch (e) { err(e, "Falha ao sugerir tópicos."); }
    finally { setBusy(false); }
  };
  const saveTopics = async () => {
    const clean = topics.map((s) => s.trim()).filter(Boolean);
    if (!clean.length) return flash("warn", "Adicione ao menos um tópico.");
    setBusy(true);
    try { await api.saveTopics(pathId, clean); setStep(3); }
    catch (e) { err(e, "Erro ao salvar tópicos."); } finally { setBusy(false); }
  };

  const generate = async () => {
    setBusy(true); setStatus({ kind: "ok", text: "Gerando blocos com IA na sua chave… pode levar um minuto." });
    try {
      const res = await api.generateBlocks(pathId);
      if (res.error) return flash("warn", res.error);
      setBlocks(res.blocks || []);
      const img = res.images || {};
      if (img.requested && img.failed > 0) {
        flash("warn", `${res.blocks_created} bloco(s) gerado(s), mas ${img.failed} imagem(ns) falharam${img.error ? `: ${img.error}` : ""}. Verifique sua chave/modelo de imagem no Perfil. Você pode gerar imagens manualmente no editor.`);
      } else if (img.requested && img.generated > 0) {
        flash("ok", `${res.blocks_created} bloco(s) e ${img.generated} imagem(ns) gerados. Edite e publique.`);
      } else {
        flash("ok", `${res.blocks_created} bloco(s) gerado(s). Edite e publique.`);
      }
    } catch (e) { err(e, "Falha na geração (verifique sua chave de IA no Perfil)."); }
    finally { setBusy(false); }
  };

  const publish = async () => {
    setBusy(true);
    try { const r = await api.publishPath(pathId); setPublished({ code: r.access_code }); flash("ok", "Trilha publicada!"); }
    catch (e) { err(e, "Erro ao publicar."); } finally { setBusy(false); }
  };

  const SuggestBtn = ({ onClick, has }) => (
    <Button variant="ghost" onClick={onClick} style={{ marginBottom: 14 }}>{busy ? "Consultando IA…" : has ? "Sugerir novamente com IA ✦" : "Sugerir com IA ✦"}</Button>
  );

  if (loading) return (
    <EducatorShell active="Gerenciar Trilhas">
      <div style={{ padding: 40, color: t.muted }}>Carregando trilha…</div>
    </EducatorShell>
  );

  return (
    <EducatorShell active="Gerenciar Trilhas">
      <div style={{ maxWidth: 760, margin: "0 auto", padding: "24px 24px 56px" }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, margin: "0 0 2px" }}>{resumeId ? `Retomar: ${title || "trilha"}` : "Nova trilha"}</h1>
        <p style={{ color: t.muted, fontSize: 15, margin: "0 0 22px" }}>A IA sugere cada etapa; você edita e valida antes de seguir.</p>
        <Stepper step={step} />

        {status && (
          <div style={{ background: (status.kind === "ok" ? t.ok : t.warn)[0], color: (status.kind === "ok" ? t.ok : t.warn)[1], borderRadius: 9, padding: "10px 14px", fontSize: 14, marginBottom: 16 }}>{status.text}</div>
        )}

        <Card style={{ padding: "26px 28px" }}>
          {step === 0 && (
            <>
              <EditHint t={t}>Tudo aqui é editável — a IA sugere, você ajusta antes de seguir.</EditHint>
              <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: t.muted, marginBottom: 7 }}>Título da trilha</label>
              <input style={inp} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Segurança de Redes" />
              <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: t.muted, margin: "18px 0 7px" }}>Material de apoio <span style={{ fontWeight: 400 }}>(PDF/texto, opcional)</span></label>
              <label
                onDragOver={(e) => { e.preventDefault(); setDropFile(true); }}
                onDragLeave={() => setDropFile(false)}
                onDrop={onDropFile}
                style={{ height: 130, border: `2px dashed ${dropFile ? t.blueBtn : t.dash}`, borderRadius: 12, background: dropFile ? t.blueSoft : t.surfaceAlt, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: uploading ? "default" : "pointer", color: t.blueBtn, transition: "all .15s" }}>
                {uploading ? (
                  <>
                    <Spinner />
                    <span style={{ fontSize: 14.5, fontWeight: 600, marginTop: 10 }}>Analisando o material com a IA…</span>
                  </>
                ) : (
                  <>
                    <Icon d={<><path d="M12 16V4" /><path d="m6 10 6-6 6 6" /><path d="M4 20h16" /></>} size={24} />
                    <span style={{ fontSize: 14.5, fontWeight: 600, marginTop: 8 }}>Clique ou arraste o material aqui</span>
                    <span style={{ fontSize: 12.5, color: t.muted, marginTop: 3 }}>PDF ou TXT</span>
                  </>
                )}
                <input type="file" accept=".pdf,.txt" style={{ display: "none" }} disabled={uploading} onChange={(e) => uploadMaterial(e.target.files?.[0])} />
              </label>
              {analysis && (
                <div style={{ marginTop: 14, border: `1px solid ${t.blueBtn}33`, borderRadius: 12, overflow: "hidden", background: t.surface }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 16px", background: t.blueSoft, color: t.blueBtn, fontWeight: 700, fontSize: 13.5 }}>
                    <Icon d={<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></>} size={16} />
                    Resumo do material analisado
                  </div>
                  <div style={{ padding: "14px 18px", fontSize: 14.5, lineHeight: 1.6, color: t.text, maxHeight: 260, overflow: "auto", whiteSpace: "pre-wrap" }}>{analysis}</div>
                </div>
              )}
              <div style={{ marginTop: 16, display: "flex", alignItems: "center", justifyContent: "space-between", background: t.blueSoft, borderRadius: 12, padding: "12px 16px", fontSize: 14 }}>
                <span style={{ color: t.blueBtn }}>Geração na <b>sua chave</b> · OpenAI</span>
                <label style={{ display: "flex", alignItems: "center", gap: 10, color: t.blueBtn }}>Gerar imagens com IA<Switch on={images} onChange={setImages} /></label>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <h2 style={{ fontSize: 19, fontWeight: 700, margin: "0 0 8px" }}>Objetivos de aprendizagem</h2>
              <EditHint t={t}>Clique em qualquer objetivo para editar · arraste para reordenar.</EditHint>
              <SuggestBtn onClick={suggestObjectives} has={objectives.length} />
              <LineList t={t} arr={objectives.length ? objectives : [""]} set={setObjectives} placeholder="Objetivo" />
            </>
          )}

          {step === 2 && (
            <>
              <h2 style={{ fontSize: 19, fontWeight: 700, margin: "0 0 8px" }}>Tópicos · cada um vira um Bloco</h2>
              <EditHint t={t}>Clique para editar cada tópico · arraste pela alça para reordenar.</EditHint>
              <SuggestBtn onClick={suggestTopics} has={topics.length} />
              <LineList t={t} arr={topics.length ? topics : [""]} set={setTopics} placeholder="Tópico" dnd drag={drag} setDrag={setDrag} onDrop={onDrop} />
            </>
          )}

          {step === 3 && (
            <>
              <h2 style={{ fontSize: 19, fontWeight: 700, margin: "0 0 8px" }}>Gerar blocos</h2>
              <EditHint t={t}>Cada bloco é totalmente editável — clique em “Editar ✎” para abrir o editor visual.</EditHint>
              {!blocks
                ? (busy
                  ? <div style={{ textAlign: "center", padding: "26px 0" }}><Spinner /><div style={{ marginTop: 12, color: t.muted, fontSize: 14 }}>Gerando blocos com IA na sua chave… pode levar um minuto.</div></div>
                  : <Button onClick={generate}>Gerar blocos com IA →</Button>)
                : (
                  <div style={{ display: "grid", gap: 10 }}>
                    {blocks.map((b, i) => (
                      <div key={b.block_id} style={{ display: "flex", alignItems: "center", gap: 12, border: `1px solid ${t.line}`, borderRadius: 10, padding: "12px 14px" }}>
                        <span style={{ width: 28, height: 28, borderRadius: 8, background: t.blueSoft, color: t.blueBtn, display: "grid", placeItems: "center", fontWeight: 700, flex: "0 0 28px" }}>{i + 1}</span>
                        <div style={{ flex: 1 }}><div style={{ fontSize: 15.5, fontWeight: 600 }}>{b.title}</div><div style={{ fontSize: 13, color: t.muted }}>{b.slides} etapas</div></div>
                        <Button variant="ghost" onClick={() => navigate(`/editor/${b.block_id}`)}>Editar ✎</Button>
                      </div>
                    ))}
                    <label style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 6, padding: "12px 14px", border: `1px solid ${t.line}`, borderRadius: 10, cursor: "pointer", background: t.surfaceAlt }}>
                      <input type="checkbox" checked={requiresPrereq}
                        onChange={async (e) => {
                          const v = e.target.checked; setRequiresPrereq(v);
                          try { await api.setPrerequisite(pathId, v); flash("ok", v ? "Blocos em sequência (com pré-requisito)." : "Blocos liberados em qualquer ordem."); }
                          catch { setRequiresPrereq(!v); flash("warn", "Não foi possível salvar a preferência."); }
                        }}
                        style={{ width: 18, height: 18, cursor: "pointer" }} />
                      <div>
                        <div style={{ fontSize: 14.5, fontWeight: 600 }}>Exigir pré-requisito (sequência)</div>
                        <div style={{ fontSize: 12.5, color: t.muted }}>O aluno só abre um bloco após concluir o anterior. Desligue para liberar todos.</div>
                      </div>
                    </label>
                    <label style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", border: `1px solid ${t.line}`, borderRadius: 10, cursor: "pointer", background: t.surfaceAlt }}>
                      <input type="checkbox" checked={allowBlank}
                        onChange={async (e) => {
                          const v = e.target.checked; setAllowBlank(v);
                          try { await api.setBlankPolicy(pathId, v); flash("ok", v ? "Respostas em branco permitidas." : "Todas as questões obrigatórias."); }
                          catch { setAllowBlank(!v); flash("warn", "Não foi possível salvar a preferência."); }
                        }}
                        style={{ width: 18, height: 18, cursor: "pointer" }} />
                      <div>
                        <div style={{ fontSize: 14.5, fontWeight: 600 }}>Permitir respostas em branco</div>
                        <div style={{ fontSize: 12.5, color: t.muted }}>Se desligado, o aluno precisa responder todas as questões para enviar. Em branco contam separadamente no painel.</div>
                      </div>
                    </label>
                  </div>
                )}
            </>
          )}

          {step === 4 && !published && (
            <div style={{ textAlign: "center", padding: "10px 0" }}>
              <h2 style={{ fontSize: 20, fontWeight: 700, margin: "0 0 8px" }}>Publicar trilha</h2>
              <p style={{ color: t.muted, fontSize: 15, margin: "0 0 4px" }}>Ao publicar, a versão-base fica disponível e os alunos podem entrar com um código.</p>
              <p style={{ color: t.muted, fontSize: 14, margin: "0 0 20px" }}>{objectives.filter(Boolean).length} objetivos · {topics.filter(Boolean).length} tópicos · {blocks?.length || 0} blocos</p>
              <Button onClick={publish}>{busy ? "Publicando…" : "Publicar trilha ✓"}</Button>
            </div>
          )}
          {step === 4 && published && (
            <div style={{ padding: "4px 0" }}>
              <div style={{ textAlign: "center", marginBottom: 18 }}>
                <div style={{ fontSize: 40, marginBottom: 6 }}>🎉</div>
                <h2 style={{ fontSize: 20, fontWeight: 700, margin: "0 0 6px" }}>Trilha publicada!</h2>
                <p style={{ color: t.muted, fontSize: 14.5, margin: 0 }}>Compartilhe o código com seus alunos.</p>
              </div>
              <ShareTrail code={published.code} title={title} />
              <div style={{ display: "flex", justifyContent: "center", gap: 10, marginTop: 18 }}>
                <Button variant="ghost" onClick={() => navigate(`/trilhas/${pathId}/acompanhamento`)}>Ver acompanhamento</Button>
                <Button onClick={() => navigate("/trilhas")}>Concluir</Button>
              </div>
            </div>
          )}
        </Card>

        <div style={{ marginTop: 18, display: published ? "none" : "flex", justifyContent: "space-between" }}>
          <Button variant="ghost" onClick={() => (step === 0 ? navigate("/trilhas") : setStep(step - 1))}>{step === 0 ? "← Voltar para Trilhas" : "← Etapa anterior"}</Button>
          {step === 0 && <Button onClick={startPath}>{busy ? "…" : "Continuar"}</Button>}
          {step === 1 && <Button onClick={saveObjectives}>{busy ? "Salvando…" : "Salvar e continuar"}</Button>}
          {step === 2 && <Button onClick={saveTopics}>{busy ? "Salvando…" : "Salvar e continuar"}</Button>}
          {step === 3 && blocks && <Button onClick={() => setStep(4)}>Continuar</Button>}
        </div>
      </div>
    </EducatorShell>
  );
}
