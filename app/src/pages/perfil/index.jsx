// Meu Perfil — role-aware. Both roles: avatar, name, bio. Educator also: AI key +
// image policy (ADR-0011). Learner: a link to their performance.
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { currentUser } from "../../services/api";
import EducatorShell from "../../components/EducatorShell";
import LearnerShell from "../../components/LearnerShell";
import { useTheme, Card, Button, Switch, Icon, ICONS } from "../../ui";

function AvatarCard({ profile, onChange, t }) {
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    setBusy(true);
    try { const r = await api.uploadAvatar(f); onChange({ avatar_url: r.avatar_url }); } finally { setBusy(false); e.target.value = ""; }
  };
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
      <div onClick={() => fileRef.current?.click()} title="Trocar foto"
        style={{ width: 84, height: 84, borderRadius: 999, background: t.blueBtn, color: "#fff", display: "grid", placeItems: "center", cursor: "pointer", overflow: "hidden", border: `2px solid ${t.line}`, position: "relative" }}>
        {profile.avatar_url ? <img src={profile.avatar_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <Icon d={ICONS.user} size={36} />}
      </div>
      <div>
        <Button variant="ghost" onClick={() => fileRef.current?.click()}>{busy ? "Enviando…" : "Trocar foto"}</Button>
        <div style={{ fontSize: 12.5, color: t.muted, marginTop: 6 }}>JPG ou PNG.</div>
        <input ref={fileRef} type="file" accept="image/*" onChange={pick} style={{ display: "none" }} />
      </div>
    </div>
  );
}

function ProfileFields({ profile, setProfile, t }) {
  const inp = { width: "100%", boxSizing: "border-box", border: `1px solid ${t.line}`, borderRadius: 9, background: t.surfaceAlt, padding: "10px 12px", fontSize: 14.5, color: t.text, fontFamily: "inherit" };
  return (
    <div style={{ display: "grid", gap: 14, marginTop: 18 }}>
      <div><label style={{ fontSize: 13, color: t.muted, fontWeight: 600 }}>Nome</label>
        <input style={inp} value={profile.username || ""} onChange={(e) => setProfile({ ...profile, username: e.target.value })} /></div>
      <div><label style={{ fontSize: 13, color: t.muted, fontWeight: 600 }}>E-mail</label>
        <input style={{ ...inp, opacity: .7 }} value={profile.email || ""} disabled /></div>
      <div><label style={{ fontSize: 13, color: t.muted, fontWeight: 600 }}>Bio</label>
        <textarea style={{ ...inp, minHeight: 70, resize: "vertical" }} value={profile.bio || ""} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} placeholder="Conte um pouco sobre você…" /></div>
    </div>
  );
}

export default function PerfilPage() {
  const { t } = useTheme();
  const navigate = useNavigate();
  const me = currentUser() || {};
  const isEducator = me.role !== "learner";
  const [profile, setProfile] = useState({ username: me.username, email: me.email, bio: "", avatar_url: null });
  const [meta, setMeta] = useState({ configured: false, provider: "openai", model: "gpt-4o" });
  const [apiKey, setApiKey] = useState("");
  const [images, setImages] = useState(false);
  const [status, setStatus] = useState(null);
  const [saving, setSaving] = useState(false);
  const flash = (kind, text) => { setStatus({ kind, text }); setTimeout(() => setStatus(null), 3500); };

  useEffect(() => {
    api.getProfile().then((p) => setProfile((prev) => ({ ...prev, ...p }))).catch(() => {});
    if (isEducator) {
      api.getKeyMeta().then((m) => setMeta((prev) => ({ ...prev, ...m }))).catch(() => {});
      api.getImagePrefs().then((r) => setImages(!!r.generate_images)).catch(() => {});
    }
  }, [isEducator]);

  const saveProfile = async () => {
    setSaving(true);
    try {
      const p = await api.updateProfile({ username: profile.username, bio: profile.bio });
      setProfile((prev) => ({ ...prev, ...p }));
      // keep the cached session name fresh
      try { const u = JSON.parse(localStorage.getItem("user")); if (u) { u.username = p.username; localStorage.setItem("user", JSON.stringify(u)); } } catch {}
      flash("ok", "Perfil salvo.");
    } catch (e) { flash("warn", e?.response?.data?.detail || "Erro ao salvar."); } finally { setSaving(false); }
  };

  const saveKey = async () => {
    setSaving(true);
    try {
      if (apiKey) { const m = await api.saveKey({ provider: meta.provider, model: meta.model, api_key: apiKey }); setMeta((prev) => ({ ...prev, ...m, configured: true })); setApiKey(""); }
      await api.setImagePrefs(images);
      flash("ok", "Configurações de IA salvas.");
    } catch (e) { flash("warn", e?.response?.data?.detail || "Erro ao salvar."); } finally { setSaving(false); }
  };
  const validate = async () => {
    try { const r = await api.validateKey(apiKey ? { api_key: apiKey } : {}); flash(r.valid ? "ok" : "warn", r.valid ? "Chave válida ✓" : "Chave inválida."); }
    catch { flash("warn", "Não foi possível validar."); }
  };

  const inp = { width: 240, boxSizing: "border-box", border: `1px solid ${t.line}`, borderRadius: 9, background: t.surfaceAlt, padding: "10px 12px", fontSize: 14.5, color: t.text };
  const Row = ({ label, hint, children }) => (
    <div style={{ display: "grid", gridTemplateColumns: "200px 1fr", gap: 16, alignItems: "center", padding: "15px 0", borderTop: `1px solid ${t.line}` }}>
      <div><div style={{ fontSize: 14.5, fontWeight: 500 }}>{label}</div>{hint && <div style={{ fontSize: 12.5, color: t.muted, marginTop: 2 }}>{hint}</div>}</div>
      <div>{children}</div>
    </div>
  );

  const Body = (
    <div style={{ maxWidth: 820, margin: "0 auto", padding: "24px 24px 56px" }}>
      <h1 style={{ fontSize: 26, fontWeight: 700, margin: "0 0 4px" }}>Meu perfil</h1>
      <p style={{ color: t.muted, fontSize: 14.5, margin: "0 0 18px" }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: "#fff", background: t.blueBtn, borderRadius: 6, padding: "2px 9px", marginRight: 8 }}>{(me.role || "").toUpperCase()}</span>
        {profile.email}
      </p>

      {status && <div style={{ background: (status.kind === "ok" ? t.ok : t.warn)[0], color: (status.kind === "ok" ? t.ok : t.warn)[1], borderRadius: 9, padding: "10px 14px", fontSize: 14, margin: "0 0 16px" }}>{status.text}</div>}

      <Card style={{ padding: "22px 24px" }}>
        <AvatarCard profile={profile} onChange={(patch) => setProfile((p) => ({ ...p, ...patch }))} t={t} />
        <ProfileFields profile={profile} setProfile={setProfile} t={t} />
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 16 }}>
          <Button onClick={saveProfile}>{saving ? "Salvando…" : "Salvar perfil"}</Button>
        </div>
      </Card>

      {!isEducator && (
        <Card style={{ padding: "20px 24px", marginTop: 18, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div><div style={{ fontSize: 15.5, fontWeight: 600 }}>Meu desempenho</div><div style={{ fontSize: 13, color: t.muted, marginTop: 2 }}>Veja seu histórico e progresso por trilha.</div></div>
          <Button onClick={() => navigate("/desempenho")}>Abrir →</Button>
        </Card>
      )}

      {isEducator && (
        <Card style={{ padding: "6px 24px 18px", marginTop: 18 }}>
          <div style={{ fontSize: 13, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em", color: t.muted, padding: "16px 0 0" }}>Chave de IA · só o professor</div>
          <Row label="Provider"><select style={inp} value={meta.provider} onChange={(e) => setMeta({ ...meta, provider: e.target.value })}><option value="openai">OpenAI</option></select></Row>
          <Row label="Modelo" hint="usado em toda a geração da trilha">
            <select style={inp} value={meta.model} onChange={(e) => setMeta({ ...meta, model: e.target.value })}>
              <optgroup label="── GPT-5 ──">
                <option value="gpt-5">gpt-5</option>
                <option value="gpt-5-mini">gpt-5-mini</option>
              </optgroup>
              <optgroup label="── GPT-4.1 ──">
                <option value="gpt-4.1">gpt-4.1</option>
                <option value="gpt-4.1-mini">gpt-4.1-mini</option>
                <option value="gpt-4.1-nano">gpt-4.1-nano</option>
              </optgroup>
              <optgroup label="── GPT-4.5 ──">
                <option value="gpt-4.5">gpt-4.5</option>
                <option value="gpt-4.5-mini">gpt-4.5-mini</option>
              </optgroup>
              <optgroup label="── GPT-4o ──">
                <option value="gpt-4o">gpt-4o</option>
                <option value="gpt-4o-mini">gpt-4o-mini</option>
              </optgroup>
              <optgroup label="── Raciocínio ──">
                <option value="o1">o1</option>
                <option value="o1-mini">o1-mini</option>
                <option value="o3">o3</option>
                <option value="o3-mini">o3-mini</option>
                <option value="o4-mini">o4-mini</option>
              </optgroup>
            </select>
          </Row>
          <Row label="API key" hint={meta.configured ? "cifrada · nunca exibida" : "nenhuma chave configurada"}>
            <div style={{ display: "flex", gap: 8 }}>
              <input style={{ ...inp, width: 280 }} type="password" value={apiKey} placeholder={meta.configured ? (meta.key_masked || "sk-•••") : "sk-…"} onChange={(e) => setApiKey(e.target.value)} />
              <Button variant="ghost" onClick={validate}>Validar</Button>
            </div>
          </Row>
          <Row label="Gerar imagens com IA" hint="na autoria/regeneração · sua chave"><Switch on={images} onChange={setImages} /></Row>
          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 14 }}><Button onClick={saveKey}>{saving ? "Salvando…" : "Salvar IA"}</Button></div>
        </Card>
      )}
    </div>
  );

  return isEducator ? <EducatorShell active="Perfil">{Body}</EducatorShell> : <LearnerShell active="Perfil">{Body}</LearnerShell>;
}
