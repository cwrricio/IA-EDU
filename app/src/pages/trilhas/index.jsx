// Gerenciar Trilhas (#21) — drafts (resume the wizard) vs published (open tracking).
// Surfaces a "resume in-progress generation?" prompt when drafts exist.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import EducatorShell from "../../components/EducatorShell";
import { PathCard, PathGrid, EmptyCard } from "../../components/PathCards";
import { useTheme, Card, Button } from "../../ui";

const Badge = ({ kind }) => kind === "published"
  ? <span style={{ fontSize: 12, fontWeight: 600, color: "#1f7a45", background: "#e4f5ea", padding: "3px 10px", borderRadius: 999 }}>Publicada</span>
  : <span style={{ fontSize: 12, fontWeight: 600, color: "#b07400", background: "#fff3e0", padding: "3px 10px", borderRadius: 999 }}>Rascunho</span>;

export default function TrilhasPage() {
  const { t } = useTheme();
  const navigate = useNavigate();
  const [paths, setPaths] = useState(null);
  const [prompt, setPrompt] = useState(false);   // "resume in-progress?" modal
  const [busy, setBusy] = useState(false);

  const load = () => api.getMyPaths().then(setPaths).catch(() => setPaths([]));
  useEffect(() => { load(); }, []);

  const drafts = (paths || []).filter((p) => p.status !== "published");
  const published = (paths || []).filter((p) => p.status === "published");
  const latestDraft = drafts[drafts.length - 1];

  const onNew = () => { if (drafts.length) setPrompt(true); else navigate("/trilhas/nova"); };
  const resume = (id) => navigate(`/trilhas/${id}/editar`);
  const discard = async (id) => {
    if (!window.confirm("Descartar esta trilha em andamento? Esta ação não pode ser desfeita.")) return;
    setBusy(true);
    try { await api.discardPath(id); await load(); } finally { setBusy(false); }
  };

  return (
    <EducatorShell active="Gerenciar Trilhas">
      <div style={{ padding: "24px 40px 48px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
          <div>
            <h1 style={{ fontSize: 27, fontWeight: 700, margin: 0, letterSpacing: "-.4px" }}>Gerenciar Trilhas</h1>
            <p style={{ color: t.muted, fontSize: 15, margin: "6px 0 0" }}>Rascunhos para retomar; publicadas para acompanhar suas turmas.</p>
          </div>
          <Button onClick={onNew}>+ Nova trilha</Button>
        </div>

        {/* in-progress banner */}
        {drafts.length > 0 && (
          <Card style={{ padding: "14px 18px", marginBottom: 22, background: t.blueSoft, border: `1px solid ${t.blueBtn}33`, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <div style={{ fontSize: 14.5, color: t.text }}>
              <b>Geração em andamento.</b> Você tem {drafts.length} trilha(s) em rascunho.
              {latestDraft && <> Continue de onde parou: <b>{latestDraft.title}</b>.</>}
            </div>
            {latestDraft && <Button onClick={() => resume(latestDraft.id)}>Retomar →</Button>}
          </Card>
        )}

        {paths === null ? <EmptyCard text="Carregando…" />
          : (
            <>
              {drafts.length > 0 && (
                <>
                  <h2 style={{ fontSize: 16, fontWeight: 700, margin: "4px 0 12px", color: t.muted }}>Rascunhos · em andamento</h2>
                  <PathGrid>
                    {drafts.map((p) => (
                      <PathCard key={p.id} p={p} onClick={() => resume(p.id)} badge={<Badge kind="draft" />}
                        sub={<button onClick={(e) => { e.stopPropagation(); discard(p.id); }} disabled={busy}
                          style={{ border: 0, background: "transparent", color: "#ef4444", cursor: "pointer", fontSize: 13, fontWeight: 600, padding: 0 }}>Descartar</button>} />
                    ))}
                  </PathGrid>
                </>
              )}

              <h2 style={{ fontSize: 16, fontWeight: 700, margin: "26px 0 12px", color: t.muted }}>Publicadas</h2>
              {published.length === 0 ? <EmptyCard text="Nenhuma trilha publicada ainda." />
                : <PathGrid>
                    {published.map((p) => (
                      <PathCard key={p.id} p={p} onClick={() => navigate(`/trilhas/${p.id}/acompanhamento`)} badge={<Badge kind="published" />}
                        sub={<span><b style={{ color: t.text, fontWeight: 600 }}>{p.class_count}</b> turmas · ver acompanhamento</span>} />
                    ))}
                  </PathGrid>}
            </>
          )}
      </div>

      {/* resume prompt modal */}
      {prompt && (
        <div onClick={() => setPrompt(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.45)", display: "grid", placeItems: "center", zIndex: 50 }}>
          <Card onClick={(e) => e.stopPropagation()} style={{ padding: 28, width: 440, maxWidth: "90%" }}>
            <h2 style={{ fontSize: 19, fontWeight: 700, margin: "0 0 8px" }}>Geração em andamento</h2>
            <p style={{ color: t.muted, fontSize: 14.5, margin: "0 0 20px" }}>
              Você já tem uma trilha em andamento{latestDraft ? <> (<b>{latestDraft.title}</b>)</> : ""}.
              Deseja retomá-la ou começar uma nova?
            </p>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <Button variant="ghost" onClick={() => { setPrompt(false); navigate("/trilhas/nova"); }}>Começar nova</Button>
              {latestDraft && <Button onClick={() => { setPrompt(false); resume(latestDraft.id); }}>Retomar trilha</Button>}
            </div>
          </Card>
        </div>
      )}
    </EducatorShell>
  );
}
