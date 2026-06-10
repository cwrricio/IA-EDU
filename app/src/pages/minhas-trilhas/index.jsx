// Minhas Trilhas (learner) — the plain catalog of enrolled trails + join box.
// Distinct from Início, which is the progress dashboard (#1).
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import LearnerShell from "../../components/LearnerShell";
import { JoinBox } from "../home";
import { PathCard, PathGrid, EmptyCard } from "../../components/PathCards";
import { useTheme } from "../../ui";

export default function MinhasTrilhasPage() {
  const { t } = useTheme();
  const navigate = useNavigate();
  const [items, setItems] = useState(null);
  const load = () => api.getMyEnrollments().then(setItems).catch(() => setItems([]));
  useEffect(() => { load(); }, []);

  const onJoined = (r) => { load(); if (r?.enrollment_id && r?.path_id) navigate(`/trilha/${r.enrollment_id}/${r.path_id}`); };

  return (
    <LearnerShell active="Minhas Trilhas">
      <div style={{ padding: "24px 40px 48px" }}>
        <h1 style={{ fontSize: 26, fontWeight: 700, margin: "0 0 6px" }}>Minhas Trilhas</h1>
        <p style={{ color: t.muted, fontSize: 15, margin: "0 0 24px" }}>Todas as trilhas em que você entrou.</p>

        <div style={{ marginBottom: 28, maxWidth: 520 }}><JoinBox onJoined={onJoined} /></div>

        {items === null ? <EmptyCard text="Carregando…" />
          : items.length === 0 ? <EmptyCard text="Nenhuma trilha ainda — use um código acima para entrar." />
            : <PathGrid>{items.map((p) => <PathCard key={p.enrollment_id} p={p}
                onClick={() => navigate(`/trilha/${p.enrollment_id}/${p.path_id}`)} />)}</PathGrid>}
      </div>
    </LearnerShell>
  );
}
