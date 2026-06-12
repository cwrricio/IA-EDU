// Minhas Trilhas (learner) — the plain catalog of enrolled trails + join box.
// Distinct from Início, which is the progress dashboard (#1).
// Learners can archive a trail to hide it from this list, and review/restore
// archived trails from the "Arquivadas" tab (#6).
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import LearnerShell from "../../components/LearnerShell";
import { JoinBox } from "../home";
import { PathCard, PathGrid, EmptyCard } from "../../components/PathCards";
import { useTheme, Tabs } from "../../ui";

export default function MinhasTrilhasPage() {
  const { t } = useTheme();
  const navigate = useNavigate();
  const [tab, setTab] = useState("ativas");
  const [items, setItems] = useState(null);
  const [busy, setBusy] = useState(null);

  const archived = tab === "arquivadas";
  const load = () => { setItems(null); api.getMyEnrollments(archived).then(setItems).catch(() => setItems([])); };
  useEffect(() => { load(); }, [tab]); // eslint-disable-line

  const onJoined = (r) => { load(); if (r?.enrollment_id && r?.path_id) navigate(`/trilha/${r.enrollment_id}/${r.path_id}`); };

  const setArchived = async (p, value) => {
    setBusy(p.enrollment_id);
    try { await api.archiveEnrollment(p.enrollment_id, value); load(); }
    finally { setBusy(null); }
  };

  const archiveBtn = (p) => {
    const label = archived ? "Restaurar" : "Arquivar";
    return (
      <button onClick={(e) => { e.stopPropagation(); setArchived(p, !archived); }} disabled={busy === p.enrollment_id}
        style={{ border: `1px solid ${t.line}`, background: t.surfaceAlt, color: t.muted, borderRadius: 8, padding: "6px 14px",
                 fontSize: 13, fontWeight: 600, cursor: "pointer", opacity: busy === p.enrollment_id ? 0.5 : 1 }}>
        {busy === p.enrollment_id ? "…" : (archived ? "↩ " : "🗄 ") + label}
      </button>
    );
  };

  return (
    <LearnerShell active="Minhas Trilhas">
      <div style={{ padding: "24px 40px 48px" }}>
        <h1 style={{ fontSize: 26, fontWeight: 700, margin: "0 0 6px" }}>Minhas Trilhas</h1>
        <p style={{ color: t.muted, fontSize: 15, margin: "0 0 24px" }}>Todas as trilhas em que você entrou.</p>

        <div style={{ marginBottom: 24, maxWidth: 520 }}><JoinBox onJoined={onJoined} /></div>

        <div style={{ marginBottom: 22 }}>
          <Tabs tabs={[["ativas", "Ativas"], ["arquivadas", "Arquivadas"]]} value={tab} onChange={setTab} />
        </div>

        {items === null ? <EmptyCard text="Carregando…" />
          : items.length === 0 ? <EmptyCard text={archived ? "Nenhuma trilha arquivada." : "Nenhuma trilha ainda — use um código acima para entrar."} />
            : <PathGrid>{items.map((p) => <PathCard key={p.enrollment_id} p={p}
                onClick={() => navigate(`/trilha/${p.enrollment_id}/${p.path_id}`)}
                action={archiveBtn(p)} />)}</PathGrid>}
      </div>
    </LearnerShell>
  );
}
