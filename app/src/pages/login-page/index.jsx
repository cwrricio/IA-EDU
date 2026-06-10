// Login (#18) — migrated onto the design system. Real auth via POST /api/login;
// persists the JWT session so the rest of the app can call protected endpoints.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { storeSession } from "../../services/api";
import { useTheme, FONT, Owl, Card, BgShapes, ThemeToggle, Icon, ICONS } from "../../ui";

export default function LoginPage() {
  const { t } = useTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!email || !password) {
      setError("Por favor, preencha todos os campos");
      return;
    }
    setLoading(true);
    try {
      const result = await api.login(email, password);
      if (result.success) {
        storeSession(result); // user + access_token + refresh_token
        // Shared trail link (login?code=ABC123): join and go straight INTO the trail (#12).
        const code = new URLSearchParams(window.location.search).get("code");
        if (code && result.user?.role === "learner") {
          try {
            const r = await api.joinByCode(code);
            if (r?.enrollment_id && r?.path_id) { navigate(`/trilha/${r.enrollment_id}/${r.path_id}`); return; }
          } catch { /* fall through to home if the code is invalid/archived */ }
        }
        navigate("/home");
      } else {
        setError(result.message);
      }
    } catch (err) {
      setError("Erro ao conectar-se ao servidor");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const field = (icon, props) => (
    <div style={{ display: "flex", alignItems: "center", gap: 10, border: `1px solid ${t.line}`, borderRadius: 10, background: t.surfaceAlt, padding: "0 14px" }}>
      <span style={{ color: t.muted }}><Icon d={icon} size={18} /></span>
      <input {...props} disabled={loading}
        style={{ flex: 1, border: 0, background: "transparent", color: t.text, fontSize: 15, padding: "12px 0", outline: "none" }} />
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", background: t.bg, fontFamily: FONT, color: t.text, display: "grid", placeItems: "center", position: "relative", overflow: "hidden", padding: 20 }}>
      <BgShapes />
      <div style={{ position: "absolute", top: 16, right: 18, zIndex: 9 }}><ThemeToggle /></div>
      <Card style={{ width: 420, maxWidth: "100%", padding: "40px 38px", position: "relative", zIndex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, justifyContent: "center" }}>
          <Owl size={52} />
          <div style={{ lineHeight: 1.1 }}>
            <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: "-.4px" }}>MentorIA</div>
            <div style={{ fontSize: 14, color: t.muted, marginTop: 3 }}>Trilhas de aprendizagem</div>
          </div>
        </div>
        <h2 style={{ fontSize: 20, fontWeight: 600, textAlign: "center", margin: "26px 0 22px" }}>Faça login na plataforma</h2>

        {error && (
          <div style={{ background: t.warn[0], color: t.warn[1], borderRadius: 9, padding: "10px 14px", fontSize: 14, marginBottom: 16, textAlign: "center" }}>{error}</div>
        )}

        <form onSubmit={handleSubmit}>
          <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: t.muted, marginBottom: 7 }}>Email</label>
          {field(ICONS.mail, { type: "email", value: email, onChange: (e) => setEmail(e.target.value), placeholder: "exemplo@email.com" })}
          <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: t.muted, margin: "16px 0 7px" }}>Senha</label>
          {field(ICONS.lock, { type: "password", value: password, onChange: (e) => setPassword(e.target.value), placeholder: "••••••••" })}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "16px 0 22px", fontSize: 14 }}>
            <label style={{ display: "flex", gap: 8, alignItems: "center", color: t.muted }}><input type="checkbox" defaultChecked /> Lembrar-me</label>
            <a href="#" style={{ color: t.blueBtn, textDecoration: "none" }}>Esqueceu a senha?</a>
          </div>
          <button type="submit" disabled={loading}
            style={{ width: "100%", background: t.blueBtn, color: "#fff", border: 0, borderRadius: 10, padding: "13px", fontSize: 16, fontWeight: 600, cursor: loading ? "default" : "pointer", opacity: loading ? 0.7 : 1, boxShadow: `0 3px 10px ${t.dark ? "rgba(0,0,0,.4)" : "rgba(47,150,223,.3)"}` }}>
            {loading ? "Entrando…" : "Entrar"}
          </button>
        </form>
        <div style={{ textAlign: "center", marginTop: 18, fontSize: 14, color: t.muted }}>
          Não tem uma conta? <a href="#" style={{ color: t.blueBtn, textDecoration: "none" }}>Fale com sua instituição</a>
        </div>
      </Card>
    </div>
  );
}
