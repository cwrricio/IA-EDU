// Gerenciar Trilhas (#21) — the educator's Learning Paths management tab.
// Wired to GET /api/my/paths. (Authoring/Geração lands here next.)
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import EducatorShell from "../../components/EducatorShell";
import { PathCard, PathGrid, EmptyCard } from "../../components/PathCards";
import { useTheme, Button } from "../../ui";

export default function TrilhasPage() {
  const { t } = useTheme();
  const navigate = useNavigate();
  const [paths, setPaths] = useState(null);
  useEffect(() => { api.getMyPaths().then(setPaths).catch(() => setPaths([])); }, []);
  return (
    <EducatorShell active="Gerenciar Trilhas">
      <div style={{ padding: "24px 40px 48px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
          <div>
            <h1 style={{ fontSize: 27, fontWeight: 700, margin: 0, letterSpacing: "-.4px" }}>Gerenciar Trilhas</h1>
            <p style={{ color: t.muted, fontSize: 15, margin: "6px 0 0" }}>Trilhas disponíveis para suas turmas.</p>
          </div>
          <Button onClick={() => navigate("/trilhas/nova")}>+ Nova trilha</Button>
        </div>
        {paths === null ? <EmptyCard text="Carregando…" />
          : paths.length === 0 ? <EmptyCard text="Você ainda não tem trilhas." />
            : <PathGrid>{paths.map((p) => <PathCard key={p.id} p={p}
                badge={p.status === "published"
                  ? <span style={{ fontSize: 12, fontWeight: 600, color: "#1f7a45", background: "#e4f5ea", padding: "3px 10px", borderRadius: 999 }}>Publicada</span>
                  : <span style={{ fontSize: 12, fontWeight: 600, color: "#b07400", background: "#fff3e0", padding: "3px 10px", borderRadius: 999 }}>Rascunho</span>}
                sub={<span><b style={{ color: t.text, fontWeight: 600 }}>{p.class_count}</b> turmas</span>} />)}</PathGrid>}
      </div>
    </EducatorShell>
  );
}
