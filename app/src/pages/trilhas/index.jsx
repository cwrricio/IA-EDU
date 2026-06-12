// Gerenciar Trilhas (#21) — drafts (resume the wizard) vs published (open tracking) vs
// archived. Destructive actions use an in-app ConfirmModal (#10), never window.confirm.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import EducatorShell from "../../components/EducatorShell";
import ConfirmModal from "../../components/ConfirmModal";
import { PathCard, PathGrid, EmptyCard } from "../../components/PathCards";
import { useTheme, Card, Button } from "../../ui";

const Badge = ({ kind }) => {
  const map = {
    published: { c: "#1f7a45", bg: "#e4f5ea", label: "Publicada" },
    draft: { c: "#b07400", bg: "#fff3e0", label: "Rascunho" },
    archived: { c: "#64748b", bg: "#eef2f7", label: "Arquivada" },
  };
  const s = map[kind] || map.draft;
  return <span style={{ fontSize: 12, fontWeight: 600, color: s.c, background: s.bg, padding: "3px 10px", borderRadius: 999 }}>{s.label}</span>;
};

// Small inline action link used under a card.
const ActionLink = ({ onClick, color, children, disabled }) => (
  <button onClick={(e) => { e.stopPropagation(); onClick(); }} disabled={disabled}
    style={{ border: 0, background: "transparent", color, cursor: "pointer", fontSize: 13, fontWeight: 600, padding: 0 }}>
    {children}
  </button>
);

export default function TrilhasPage() {
  const { t } = useTheme();
  const navigate = useNavigate();
  const [paths, setPaths] = useState(null);
  const [prompt, setPrompt] = useState(false);   // "resume in-progress?" modal
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(null);   // {title,message,confirmLabel,danger,action}

  const load = () => api.getMyPaths().then(setPaths).catch(() => setPaths([]));
  useEffect(() => { load(); }, []);

  const drafts = (paths || []).filter((p) => p.status !== "published" && p.status !== "archived");
  const published = (paths || []).filter((p) => p.status === "published");
  const archived = (paths || []).filter((p) => p.status === "archived");
  const latestDraft = drafts[drafts.length - 1];

  const onNew = () => { if (drafts.length) setPrompt(true); else navigate("/trilhas/nova"); };
  const resume = (id) => navigate(`/trilhas/${id}/editar`);

  // Run a confirmed destructive/lifecycle action, then reload.
  const runConfirmed = async (action) => {
    setBusy(true);
    try { await action(); await load(); setConfirm(null); }
    finally { setBusy(false); }
  };

  const askDiscardDraft = (p) => setConfirm({
    title: "Descartar rascunho", danger: true, confirmLabel: "Descartar",
    message: `Descartar “${p.title}”? Esta ação não pode ser desfeita.`,
    action: () => api.discardPath(p.id),
  });
  const askDeletePublished = (p) => setConfirm({
    title: "Excluir trilha publicada", danger: true, confirmLabel: "Excluir",
    message: `Excluir “${p.title}” e todos os dados das turmas? Esta ação não pode ser desfeita. Para apenas tirá-la do ar, arquive em vez de excluir.`,
    action: () => api.discardPath(p.id),
  });
  const askArchive = (p) => setConfirm({
    title: "Arquivar trilha", confirmLabel: "Arquivar",
    message: `Arquivar “${p.title}”? Ela sai do ar para os alunos, mas pode ser restaurada depois.`,
    action: () => api.setPathStatus(p.id, "archived"),
  });
  const unarchive = (p) => runConfirmed(() => api.setPathStatus(p.id, "published"));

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
                        sub={<ActionLink onClick={() => askDiscardDraft(p)} color="#ef4444" disabled={busy}>Descartar</ActionLink>} />
                    ))}
                  </PathGrid>
                </>
              )}

              <h2 style={{ fontSize: 16, fontWeight: 700, margin: "26px 0 12px", color: t.muted }}>Publicadas</h2>
              {published.length === 0 ? <EmptyCard text="Nenhuma trilha publicada ainda." />
                : <PathGrid>
                    {published.map((p) => (
                      <PathCard key={p.id} p={p} onClick={() => navigate(`/trilhas/${p.id}/acompanhamento`)} badge={<Badge kind="published" />}
                        sub={
                          <span style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                            <span><b style={{ color: t.text, fontWeight: 600 }}>{p.class_count}</b> turmas</span>
                            <ActionLink onClick={() => navigate(`/trilhas/${p.id}/blocos`)} color={t.blueBtn} disabled={busy}>Editar blocos ✎</ActionLink>
                            <ActionLink onClick={() => askArchive(p)} color={t.muted} disabled={busy}>Arquivar</ActionLink>
                            <ActionLink onClick={() => askDeletePublished(p)} color="#ef4444" disabled={busy}>Excluir</ActionLink>
                          </span>} />
                    ))}
                  </PathGrid>}

              {archived.length > 0 && (
                <>
                  <h2 style={{ fontSize: 16, fontWeight: 700, margin: "26px 0 12px", color: t.muted }}>Arquivadas</h2>
                  <PathGrid>
                    {archived.map((p) => (
                      <PathCard key={p.id} p={p} onClick={() => navigate(`/trilhas/${p.id}/acompanhamento`)} badge={<Badge kind="archived" />}
                        sub={
                          <span style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                            <ActionLink onClick={() => unarchive(p)} color={t.blueBtn} disabled={busy}>Restaurar</ActionLink>
                            <ActionLink onClick={() => askDeletePublished(p)} color="#ef4444" disabled={busy}>Excluir</ActionLink>
                          </span>} />
                    ))}
                  </PathGrid>
                </>
              )}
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

      <ConfirmModal
        open={!!confirm}
        title={confirm?.title}
        message={confirm?.message}
        confirmLabel={confirm?.confirmLabel}
        danger={confirm?.danger}
        busy={busy}
        onConfirm={() => confirm && runConfirmed(confirm.action)}
        onCancel={() => !busy && setConfirm(null)}
      />
    </EducatorShell>
  );
}
