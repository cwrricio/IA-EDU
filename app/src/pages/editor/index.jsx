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

  const publish = async () => {
    setSaving(true);
    try {
      await api.saveBlockSlides(blockId, slides.map((s) => ({ id: s.id, title: s.title, body: s.body })));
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
              ? <div style={{ color: t.muted, fontSize: 15 }}>As questões do quiz são editadas na regeneração/autoria. Aqui você ajusta o título.</div>
              : <p style={{ fontSize: 16, lineHeight: 1.6, color: t.text, whiteSpace: "pre-wrap" }}>{cur.body || "(sem conteúdo)"}</p>}
            {Array.isArray(cur.bullets) && cur.bullets.length > 0 && (
              <ul style={{ fontSize: 15, lineHeight: 1.7, color: t.muted, marginTop: 10, paddingLeft: 20 }}>{cur.bullets.map((b, i) => <li key={i}>{typeof b === "string" ? b : b.text || JSON.stringify(b)}</li>)}</ul>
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
                style={{ width: "100%", boxSizing: "border-box", marginTop: 5, minHeight: 220, resize: "vertical", border: `1px solid ${t.line}`, borderRadius: 8, padding: "9px 11px", fontSize: 14, background: t.surfaceAlt, color: t.text, fontFamily: "inherit", lineHeight: 1.5 }} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
