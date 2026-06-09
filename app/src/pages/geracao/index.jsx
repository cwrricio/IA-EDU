// Geração (#21) — create a Trilha (course+path+objectives+topics) then generate its
// Blocks on the educator's key. Each topic becomes a Block; each Block can then be
// opened in the Canva-like editor.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import EducatorShell from "../../components/EducatorShell";
import { useTheme, Card, Button, Switch, Icon, ICONS } from "../../ui";

export default function GeracaoPage() {
  const { t } = useTheme();
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [objectives, setObjectives] = useState("");
  const [topics, setTopics] = useState(["", ""]);
  const [drag, setDrag] = useState(null);
  const [images, setImages] = useState(false);
  const [pathId, setPathId] = useState(null);
  const [blocks, setBlocks] = useState(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);

  const flash = (kind, text) => { setStatus({ kind, text }); if (kind === "ok") setTimeout(() => setStatus(null), 4000); };
  const setTopic = (i, v) => setTopics(topics.map((x, j) => (j === i ? v : x)));
  const addTopic = () => setTopics([...topics, ""]);
  const rmTopic = (i) => setTopics(topics.filter((_, j) => j !== i));
  const onDrop = (i) => { if (drag === null || drag === i) return; const n = [...topics]; const [m] = n.splice(drag, 1); n.splice(i, 0, m); setTopics(n); setDrag(null); };

  const cleanTopics = () => topics.map((s) => s.trim()).filter(Boolean);

  const create = async () => {
    const tps = cleanTopics();
    if (!title.trim()) return flash("warn", "Dê um título à trilha.");
    if (tps.length === 0) return flash("warn", "Adicione ao menos um tópico (vira um bloco).");
    setBusy(true);
    try {
      await api.setImagePrefs(images).catch(() => {});
      const res = await api.createPath({
        title: title.trim(),
        objectives: objectives.split("\n").map((s) => s.trim()).filter(Boolean),
        topics: tps,
      });
      setPathId(res.path_id);
      flash("ok", `Trilha criada com ${res.topics_created} tópico(s). Agora gere os blocos.`);
    } catch (e) {
      flash("warn", e?.response?.data?.detail || "Erro ao criar a trilha.");
    } finally { setBusy(false); }
  };

  const generate = async () => {
    setBusy(true); setStatus({ kind: "ok", text: "Gerando blocos com IA na sua chave… pode levar um minuto." });
    try {
      const res = await api.generateBlocks(pathId);
      if (res.error) { flash("warn", res.error); return; }
      setBlocks(res.blocks || []);
      flash("ok", `${res.blocks_created} bloco(s) gerado(s).`);
    } catch (e) {
      flash("warn", e?.response?.data?.detail || "Falha na geração (verifique sua chave de IA no Perfil).");
    } finally { setBusy(false); }
  };

  const inp = { width: "100%", boxSizing: "border-box", border: `1px solid ${t.line}`, borderRadius: 10, background: t.surfaceAlt, padding: "12px 14px", fontSize: 15, color: t.text };

  return (
    <EducatorShell active="Gerenciar Trilhas">
      <div style={{ maxWidth: 760, margin: "0 auto", padding: "24px 24px 56px" }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, margin: "0 0 2px" }}>Nova trilha</h1>
        <p style={{ color: t.muted, fontSize: 15, margin: "0 0 22px" }}>Defina os objetivos e os tópicos — cada tópico vira um Bloco.</p>

        {status && (
          <div style={{ background: (status.kind === "ok" ? t.ok : t.warn)[0], color: (status.kind === "ok" ? t.ok : t.warn)[1], borderRadius: 9, padding: "10px 14px", fontSize: 14, marginBottom: 16 }}>{status.text}</div>
        )}

        <Card style={{ padding: "26px 28px" }}>
          <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: t.muted, marginBottom: 7 }}>Título da trilha</label>
          <input style={inp} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Segurança de Redes" disabled={!!pathId} />

          <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: t.muted, margin: "18px 0 7px" }}>Objetivos de aprendizagem <span style={{ fontWeight: 400 }}>(um por linha)</span></label>
          <textarea style={{ ...inp, minHeight: 90, resize: "vertical", fontFamily: "inherit" }} value={objectives} onChange={(e) => setObjectives(e.target.value)} placeholder={"Compreender ameaças\nConfigurar firewalls"} disabled={!!pathId} />

          <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: t.muted, margin: "18px 0 7px" }}>Tópicos · cada um vira um Bloco <span style={{ fontWeight: 400 }}>(arraste para reordenar)</span></label>
          <div style={{ display: "grid", gap: 8 }}>
            {topics.map((tp, i) => (
              <div key={i} draggable={!pathId} onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()} onDrop={() => onDrop(i)}
                style={{ display: "flex", alignItems: "center", gap: 8, border: `1px solid ${drag === i ? t.blueBtn : t.line}`, background: t.surfaceAlt, borderRadius: 10, padding: "6px 10px", opacity: drag === i ? 0.5 : 1 }}>
                <span style={{ color: t.muted, cursor: pathId ? "default" : "grab" }}><Icon d={ICONS.grip} size={18} /></span>
                <span style={{ color: t.muted, fontSize: 13, width: 18 }}>{i + 1}</span>
                <input style={{ flex: 1, border: 0, background: "transparent", color: t.text, fontSize: 15, outline: "none", padding: "6px 0" }}
                  value={tp} onChange={(e) => setTopic(i, e.target.value)} placeholder={`Tópico ${i + 1}`} disabled={!!pathId} />
                {!pathId && topics.length > 1 && <button onClick={() => rmTopic(i)} style={{ border: 0, background: "transparent", color: t.muted, cursor: "pointer", fontSize: 18 }}>×</button>}
              </div>
            ))}
          </div>
          {!pathId && <button onClick={addTopic} style={{ marginTop: 8, height: 42, width: "100%", border: `1px dashed ${t.dash}`, borderRadius: 10, background: t.surfaceAlt, color: t.blueBtn, fontSize: 14.5, fontWeight: 600, cursor: "pointer" }}>+ Adicionar tópico</button>}

          <div style={{ marginTop: 16, display: "flex", alignItems: "center", justifyContent: "space-between", background: t.blueSoft, borderRadius: 12, padding: "12px 16px", fontSize: 14 }}>
            <span style={{ color: t.blueBtn }}>Geração na <b>sua chave</b> · OpenAI</span>
            <label style={{ display: "flex", alignItems: "center", gap: 10, color: t.blueBtn }}>Gerar imagens com IA<Switch on={images} onChange={setImages} /></label>
          </div>
        </Card>

        <div style={{ marginTop: 18, display: "flex", justifyContent: "space-between" }}>
          <Button variant="ghost" onClick={() => navigate("/trilhas")}>← Voltar</Button>
          {!pathId
            ? <Button onClick={create}>{busy ? "Criando…" : "Criar trilha"}</Button>
            : !blocks
              ? <Button onClick={generate}>{busy ? "Gerando…" : "Gerar blocos com IA →"}</Button>
              : <Button onClick={() => navigate("/trilhas")}>Concluir</Button>}
        </div>

        {blocks && (
          <Card style={{ padding: "20px 24px", marginTop: 18 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 12px" }}>Blocos gerados</h3>
            <div style={{ display: "grid", gap: 10 }}>
              {blocks.map((b, i) => (
                <div key={b.block_id} style={{ display: "flex", alignItems: "center", gap: 12, border: `1px solid ${t.line}`, borderRadius: 10, padding: "12px 14px" }}>
                  <span style={{ width: 28, height: 28, borderRadius: 8, background: t.blueSoft, color: t.blueBtn, display: "grid", placeItems: "center", fontWeight: 700, flex: "0 0 28px" }}>{i + 1}</span>
                  <div style={{ flex: 1 }}><div style={{ fontSize: 15.5, fontWeight: 600 }}>{b.title}</div><div style={{ fontSize: 13, color: t.muted }}>{b.slides} etapas</div></div>
                  <Button variant="ghost" onClick={() => navigate(`/editor/${b.block_id}`)}>Editar ✎</Button>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </EducatorShell>
  );
}
