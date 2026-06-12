// Base-Version blocks of a published trail (educator): entry point to the structured
// editor AFTER generation/publication — edits change the Base Version in place (ADR-0006).
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../../services/api";
import EducatorShell from "../../components/EducatorShell";
import { useTheme, Card, Button } from "../../ui";

export default function TrilhaBlocosPage() {
  const { t } = useTheme();
  const { pathId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [title, setTitle] = useState("");

  useEffect(() => {
    api.getPathBlocks(pathId).then(setData).catch(() => setData({ blocks: [] }));
    api.getPathDetail(pathId).then((d) => setTitle(d.title)).catch(() => {});
  }, [pathId]);

  return (
    <EducatorShell active="Gerenciar Trilhas">
      <div style={{ padding: "24px 40px 48px", maxWidth: 860 }}>
        <Button variant="ghost" onClick={() => navigate("/trilhas")} style={{ marginBottom: 14 }}>← Voltar para Trilhas</Button>
        <h1 style={{ fontSize: 26, fontWeight: 700, margin: "0 0 4px", letterSpacing: "-.4px" }}>{title || "Trilha"}</h1>
        <p style={{ color: t.muted, fontSize: 15, margin: "0 0 22px" }}>
          Editar a <b>versão-base</b> dos blocos. As edições valem imediatamente para todos os alunos
          (regenerações futuras partem da base editada).
        </p>

        {data === null ? <Card style={{ padding: 40, textAlign: "center", color: t.muted }}>Carregando…</Card>
          : data.blocks.length === 0 ? <Card style={{ padding: 40, textAlign: "center", color: t.muted }}>Esta trilha não tem blocos.</Card>
            : (
              <div style={{ display: "grid", gap: 10 }}>
                {data.blocks.map((b, i) => (
                  <Card key={b.id} style={{ padding: "14px 18px", display: "flex", alignItems: "center", gap: 14 }}>
                    <span style={{ width: 30, height: 30, borderRadius: 9, background: t.blueSoft, color: t.blueBtn, display: "grid", placeItems: "center", fontWeight: 700, flex: "0 0 30px" }}>{i + 1}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 15.5, fontWeight: 600 }}>{b.title}</div>
                      <div style={{ fontSize: 12.5, color: t.muted }}>{(b.slides || []).length} slides</div>
                    </div>
                    <Button onClick={() => navigate(`/editor/${b.id}`)}>Editar ✎</Button>
                  </Card>
                ))}
              </div>
            )}
      </div>
    </EducatorShell>
  );
}
