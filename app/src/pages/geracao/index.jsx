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
  const [published, setPublished] = useState(null);   // {code} after publishing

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
  const setLine = (arr, set, i, v) => set(arr.map((x, j) => (j === i ? v : x)));
  const addLine = (arr, set) => set([...arr, ""]);
  const rmLine = (arr, set, i) => set(arr.filter((_, j) => j !== i));
  const onDrop = (i) => { if (drag === null || drag === i) return; const n = [...topics]; const [m] = n.splice(drag, 1); n.splice(i, 0, m); setTopics(n); setDrag(null); };

  // --- step actions ---
  const [sourceId, setSourceId] = useState(null);

  const uploadMaterial = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const r = await api.uploadSource(file);
      setAnalysis(r.analysis || ""); setContext(r.analysis || "");
      if (r.source_id) setSourceId(r.source_id);
      flash("ok", `Material analisado (${r.chars} caracteres).`);
    } catch (e) { err(e, "Falha ao analisar (verifique sua chave de IA no Perfil)."); }
    finally { setBusy(false); }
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
      flash("ok", `${res.blocks_created} bloco(s) gerado(s). Edite e publique.`);
    } catch (e) { err(e, "Falha na geração (verifique sua chave de IA no Perfil)."); }
    finally { setBusy(false); }
  };

  const publish = async () => {
    setBusy(true);
    try { const r = await api.publishPath(pathId); setPublished({ code: r.access_code }); flash("ok", "Trilha publicada!"); }
    catch (e) { err(e, "Erro ao publicar."); } finally { setBusy(false); }
  };

  const LineList = ({ arr, set, placeholder, drag: dnd }) => (
    <div style={{ display: "grid", gap: 8 }}>
      {arr.map((v, i) => (
        <div key={i} draggable={dnd} onDragStart={() => dnd && setDrag(i)} onDragOver={(e) => dnd && e.preventDefault()} onDrop={() => dnd && onDrop(i)}
          style={{ display: "flex", alignItems: "center", gap: 8, border: `1px solid ${dnd && drag === i ? t.blueBtn : t.line}`, background: t.surfaceAlt, borderRadius: 10, padding: "6px 10px", opacity: dnd && drag === i ? 0.5 : 1 }}>
          {dnd && <span style={{ color: t.muted, cursor: "grab" }}><Icon d={ICONS.grip} size={18} /></span>}
          <span style={{ color: t.muted, fontSize: 13, width: 18 }}>{i + 1}</span>
          <input style={{ flex: 1, border: 0, background: "transparent", color: t.text, fontSize: 15, outline: "none", padding: "6px 0" }}
            value={v} onChange={(e) => setLine(arr, set, i, e.target.value)} placeholder={`${placeholder} ${i + 1}`} />
          <button onClick={() => rmLine(arr, set, i)} style={{ border: 0, background: "transparent", color: t.muted, cursor: "pointer", fontSize: 18 }}>×</button>
        </div>
      ))}
      <button onClick={() => addLine(arr, set)} style={{ height: 40, border: `1px dashed ${t.dash}`, borderRadius: 10, background: t.surfaceAlt, color: t.blueBtn, fontSize: 14, fontWeight: 600, cursor: "pointer" }}>+ Adicionar</button>
    </div>
  );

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
              <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: t.muted, marginBottom: 7 }}>Título da trilha</label>
              <input style={inp} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Segurança de Redes" />
              <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: t.muted, margin: "18px 0 7px" }}>Material de apoio <span style={{ fontWeight: 400 }}>(PDF/texto, opcional)</span></label>
              <label style={{ height: 120, border: `2px dashed ${t.dash}`, borderRadius: 12, background: t.surfaceAlt, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", color: t.blueBtn }}>
                <Icon d={<><path d="M12 16V4" /><path d="m6 10 6-6 6 6" /><path d="M4 20h16" /></>} size={24} />
                <span style={{ fontSize: 14.5, fontWeight: 600, marginTop: 8 }}>Clique para enviar o material</span>
                <input type="file" accept=".pdf,.txt" style={{ display: "none" }} onChange={(e) => uploadMaterial(e.target.files?.[0])} />
              </label>
              {analysis && <div style={{ marginTop: 12, fontSize: 13.5, color: t.muted, background: t.surfaceAlt, borderRadius: 10, padding: "12px 14px", maxHeight: 140, overflow: "auto", whiteSpace: "pre-wrap" }}>{analysis}</div>}
              <div style={{ marginTop: 16, display: "flex", alignItems: "center", justifyContent: "space-between", background: t.blueSoft, borderRadius: 12, padding: "12px 16px", fontSize: 14 }}>
                <span style={{ color: t.blueBtn }}>Geração na <b>sua chave</b> · OpenAI</span>
                <label style={{ display: "flex", alignItems: "center", gap: 10, color: t.blueBtn }}>Gerar imagens com IA<Switch on={images} onChange={setImages} /></label>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <h2 style={{ fontSize: 19, fontWeight: 700, margin: "0 0 4px" }}>Objetivos de aprendizagem</h2>
              <p style={{ color: t.muted, fontSize: 14, margin: "0 0 16px" }}>Peça sugestões à IA e ajuste como quiser.</p>
              <SuggestBtn onClick={suggestObjectives} has={objectives.length} />
              <LineList arr={objectives.length ? objectives : [""]} set={setObjectives} placeholder="Objetivo" />
            </>
          )}

          {step === 2 && (
            <>
              <h2 style={{ fontSize: 19, fontWeight: 700, margin: "0 0 4px" }}>Tópicos · cada um vira um Bloco</h2>
              <p style={{ color: t.muted, fontSize: 14, margin: "0 0 16px" }}>Sugira com a IA, edite e arraste para reordenar.</p>
              <SuggestBtn onClick={suggestTopics} has={topics.length} />
              <LineList arr={topics.length ? topics : [""]} set={setTopics} placeholder="Tópico" drag />
            </>
          )}

          {step === 3 && (
            <>
              <h2 style={{ fontSize: 19, fontWeight: 700, margin: "0 0 4px" }}>Gerar blocos</h2>
              <p style={{ color: t.muted, fontSize: 14, margin: "0 0 16px" }}>A IA gera a versão inicial de cada bloco (na sua chave). Edite no Canva depois.</p>
              {!blocks
                ? <Button onClick={generate}>{busy ? "Gerando…" : "Gerar blocos com IA →"}</Button>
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
          <Button variant="ghost" onClick={() => (step === 0 ? navigate("/trilhas") : setStep(step - 1))}>← Voltar</Button>
          {step === 0 && <Button onClick={startPath}>{busy ? "…" : "Continuar"}</Button>}
          {step === 1 && <Button onClick={saveObjectives}>{busy ? "Salvando…" : "Salvar e continuar"}</Button>}
          {step === 2 && <Button onClick={saveTopics}>{busy ? "Salvando…" : "Salvar e continuar"}</Button>}
          {step === 3 && blocks && <Button onClick={() => setStep(4)}>Continuar</Button>}
        </div>
      </div>
    </EducatorShell>
  );
}
