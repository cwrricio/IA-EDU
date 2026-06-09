// Perfil (#21) — educator account + AI key config (ADR-0011: only educators hold
// keys). Wired to /keys, /keys/validate and /image-prefs. The secret is never shown
// (the backend returns only masked metadata).
import { useEffect, useState } from "react";
import api, { currentUser } from "../../services/api";
import EducatorShell from "../../components/EducatorShell";
import { useTheme, Card, Button, Switch, Icon, ICONS } from "../../ui";

export default function PerfilPage() {
  const { t } = useTheme();
  const user = currentUser() || {};
  const [meta, setMeta] = useState({ configured: false, provider: "openai", model: "gpt-4o" });
  const [apiKey, setApiKey] = useState("");
  const [images, setImages] = useState(false);
  const [status, setStatus] = useState(null);   // {kind, text}
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.getKeyMeta().then((m) => setMeta((prev) => ({ ...prev, ...m }))).catch(() => {});
    api.getImagePrefs().then((r) => setImages(!!r.generate_images)).catch(() => {});
  }, []);

  const flash = (kind, text) => { setStatus({ kind, text }); setTimeout(() => setStatus(null), 3500); };

  const save = async () => {
    setSaving(true);
    try {
      if (apiKey) {
        const m = await api.saveKey({ provider: meta.provider, model: meta.model, api_key: apiKey });
        setMeta((prev) => ({ ...prev, ...m, configured: true }));
        setApiKey("");
      }
      await api.setImagePrefs(images);
      flash("ok", "Configurações salvas.");
    } catch (e) {
      flash("warn", e?.response?.data?.detail || "Erro ao salvar.");
    } finally { setSaving(false); }
  };

  const validate = async () => {
    try {
      const r = await api.validateKey(apiKey ? { api_key: apiKey } : {});
      flash(r.valid ? "ok" : "warn", r.valid ? "Chave válida ✓" : "Chave inválida.");
    } catch { flash("warn", "Não foi possível validar."); }
  };

  const inp = { width: 240, boxSizing: "border-box", border: `1px solid ${t.line}`, borderRadius: 9, background: t.surfaceAlt, padding: "10px 12px", fontSize: 14.5, color: t.text };
  const Row = ({ label, hint, children }) => (
    <div style={{ display: "grid", gridTemplateColumns: "200px 1fr", gap: 16, alignItems: "center", padding: "15px 0", borderTop: `1px solid ${t.line}` }}>
      <div><div style={{ fontSize: 14.5, fontWeight: 500 }}>{label}</div>{hint && <div style={{ fontSize: 12.5, color: t.muted, marginTop: 2 }}>{hint}</div>}</div>
      <div>{children}</div>
    </div>
  );

  return (
    <EducatorShell active="Perfil">
      <div style={{ maxWidth: 820, margin: "0 auto", padding: "24px 24px 56px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 8 }}>
          <span style={{ width: 56, height: 56, borderRadius: 999, background: t.blueBtn, color: "#fff", display: "grid", placeItems: "center" }}><Icon d={ICONS.user} size={26} /></span>
          <div>
            <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0 }}>{user.username || "—"}</h1>
            <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 4 }}>
              <span style={{ color: t.muted, fontSize: 14 }}>{user.email}</span>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#fff", background: t.blueBtn, borderRadius: 6, padding: "2px 9px" }}>{(user.role || "").toUpperCase()}</span>
            </div>
          </div>
        </div>

        {status && (
          <div style={{ background: (status.kind === "ok" ? t.ok : t.warn)[0], color: (status.kind === "ok" ? t.ok : t.warn)[1], borderRadius: 9, padding: "10px 14px", fontSize: 14, margin: "12px 0" }}>{status.text}</div>
        )}

        <Card style={{ padding: "6px 24px 18px", marginTop: 18 }}>
          <div style={{ fontSize: 13, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em", color: t.muted, padding: "16px 0 0" }}>Chave de IA · só o professor</div>
          <Row label="Provider">
            <select style={inp} value={meta.provider} onChange={(e) => setMeta({ ...meta, provider: e.target.value })}>
              <option value="openai">OpenAI</option>
            </select>
          </Row>
          <Row label="Modelo" hint="usado em toda a geração da turma">
            <select style={inp} value={meta.model} onChange={(e) => setMeta({ ...meta, model: e.target.value })}>
              <option>gpt-4o</option><option>gpt-4o-mini</option><option>o3-mini</option>
            </select>
          </Row>
          <Row label="API key" hint={meta.configured ? "cifrada · nunca exibida inteira" : "nenhuma chave configurada"}>
            <div style={{ display: "flex", gap: 8 }}>
              <input style={{ ...inp, width: 280 }} type="password" value={apiKey}
                placeholder={meta.configured ? (meta.key_masked || "sk-•••") : "sk-…"}
                onChange={(e) => setApiKey(e.target.value)} />
              <Button variant="ghost" onClick={validate}>Validar</Button>
            </div>
          </Row>
          <Row label="Gerar imagens com IA" hint="gera imagens na autoria · sua chave (ADR-0011)">
            <Switch on={images} onChange={setImages} />
          </Row>
        </Card>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 18 }}>
          <Button variant="ghost" onClick={() => { setApiKey(""); }}>Cancelar</Button>
          <Button onClick={save}>{saving ? "Salvando…" : "Salvar"}</Button>
        </div>
      </div>
    </EducatorShell>
  );
}
