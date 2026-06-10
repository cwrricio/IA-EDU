// Shareable trail access — big Kahoot-like code + WhatsApp / e-mail / copy-link.
// Used on the wizard's publish step and the per-trail tracking page.
import { useState } from "react";
import { useTheme, Card } from "../ui";

export default function ShareTrail({ code, title }) {
  const { t } = useTheme();
  const [copied, setCopied] = useState("");
  if (!code) return null;

  const joinUrl = `${window.location.origin}/login?code=${code}`;
  // Multi-line so WhatsApp auto-links the URL (on its own line) and bolds with *…*.
  const msg = [
    `📚 *${title}* — MentorIA`,
    "",
    "Você foi convidado(a) para esta trilha de aprendizagem adaptativa. 🚀",
    "",
    `🔑 Código de acesso: *${code}*`,
    `👉 Entrar direto: ${joinUrl}`,
    "",
    "É só abrir o link, fazer login e você já cai na trilha.",
  ].join("\n");

  const copy = async (text, what) => {
    try { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(""), 1800); }
    catch { setCopied(""); }
  };
  const wa = `https://wa.me/?text=${encodeURIComponent(msg)}`;
  const mail = `mailto:?subject=${encodeURIComponent(`Trilha: ${title}`)}&body=${encodeURIComponent(msg)}`;

  const btn = { display: "inline-flex", alignItems: "center", gap: 8, border: `1px solid ${t.line}`, background: t.surfaceAlt, color: t.text, borderRadius: 9, padding: "9px 14px", fontSize: 14, fontWeight: 600, cursor: "pointer", textDecoration: "none" };

  return (
    <Card style={{ padding: "20px 22px", background: t.blueSoft, border: `1px solid ${t.blueBtn}33` }}>
      <div style={{ fontSize: 13, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em", color: t.blueBtn, marginBottom: 10 }}>
        Código de acesso · alunos entram com ele
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
        <div onClick={() => copy(code, "code")} title="Copiar código"
          style={{ fontSize: 40, fontWeight: 800, letterSpacing: "6px", color: t.blueBtn, background: t.surface, border: `2px dashed ${t.blueBtn}`, borderRadius: 12, padding: "10px 22px", cursor: "pointer", fontFamily: "monospace" }}>
          {code}
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <a href={wa} target="_blank" rel="noreferrer" style={{ ...btn, color: "#1f9d4d", borderColor: "#1f9d4d55" }}>WhatsApp</a>
          <a href={mail} style={btn}>E-mail</a>
          <button onClick={() => copy(joinUrl, "link")} style={btn}>{copied === "link" ? "Link copiado ✓" : "Copiar link"}</button>
          <button onClick={() => copy(code, "code")} style={btn}>{copied === "code" ? "Código copiado ✓" : "Copiar código"}</button>
        </div>
      </div>
      <div style={{ fontSize: 12.5, color: t.muted, marginTop: 10 }}>
        Os alunos entram em <b>Entrar com código</b> na tela inicial e digitam <b>{code}</b>.
      </div>
    </Card>
  );
}
