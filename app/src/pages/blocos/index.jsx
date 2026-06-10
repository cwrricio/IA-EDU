// Blocks of a Path for a learner (#19/#20 nav). Lists the path's Blocks; clicking
// one opens the Block Player. Read via GET /api/paths/{id}/blocks.
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api, { currentUser } from "../../services/api";
import { useTheme, FONT, Owl, Card, Icon, ICONS, RoleChip, ThemeToggle } from "../../ui";

export default function BlocosPage() {
  const { t } = useTheme();
  const { enrollmentId, pathId } = useParams();
  const navigate = useNavigate();
  const user = currentUser() || {};
  const [data, setData] = useState(null);
  const [avatar, setAvatar] = useState(null);
  useEffect(() => { api.getProfile().then((p) => setAvatar(p.avatar_url)).catch(() => {}); }, []);
  // Per-learner blocks with status + sequential lock (#4); falls back to the path list.
  useEffect(() => {
    api.getEnrollmentBlocks(enrollmentId)
      .then(setData)
      .catch(() => api.getPathBlocks(pathId).then(setData).catch(() => setData({ blocks: [] })));
  }, [enrollmentId, pathId]);

  return (
    <div style={{ minHeight: "100vh", background: t.bg, fontFamily: FONT, color: t.text }}>
      <header style={{ background: t.blueBar, color: "#fff", padding: "14px 28px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button onClick={() => navigate("/home")} style={{ border: 0, background: "transparent", color: "#fff", cursor: "pointer", display: "grid", placeItems: "center" }}><Icon d={ICONS.back} size={22} /></button>
          <Owl size={34} /><div style={{ fontSize: 18, fontWeight: 700 }}>Trilha</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <RoleChip role="aluno" name={user.username} avatarUrl={avatar} /><ThemeToggle onDark />
        </div>
      </header>
      <div style={{ maxWidth: 760, margin: "0 auto", padding: "28px 24px 56px" }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, margin: "0 0 18px" }}>Blocos da trilha</h1>
        {data === null ? <Card style={{ padding: 40, textAlign: "center", color: t.muted }}>Carregando…</Card>
          : data.blocks.length === 0 ? <Card style={{ padding: 40, textAlign: "center", color: t.muted }}>Esta trilha ainda não tem blocos.</Card>
            : (
              <div style={{ display: "grid", gap: 12 }}>
                {data.blocks.map((b, i) => {
                  const locked = !!b.locked;
                  const done = !!b.done;
                  const steps = b.stages != null ? b.stages : (b.slides || []).length;
                  return (
                    <Card key={b.id}
                      style={{ padding: "16px 18px", display: "flex", alignItems: "center", gap: 14,
                        cursor: locked ? "not-allowed" : "pointer", opacity: locked ? 0.6 : 1 }}
                      onClick={() => { if (!locked) navigate(`/bloco/${enrollmentId}/${b.id}`); }}>
                      <span style={{ width: 32, height: 32, borderRadius: 9,
                        background: done ? t.ok[0] : locked ? t.surfaceAlt : t.blueSoft,
                        color: done ? t.ok[1] : locked ? t.muted : t.blueBtn,
                        display: "grid", placeItems: "center", fontWeight: 700, flex: "0 0 32px" }}>
                        {done ? "✓" : i + 1}
                      </span>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 16.5, fontWeight: 600 }}>{b.title}</div>
                        <div style={{ fontSize: 13, color: t.muted, marginTop: 2 }}>
                          {locked ? "🔒 Conclua o bloco anterior" : done ? "Concluído" : `${steps} etapas`}
                        </div>
                      </div>
                      <span style={{ color: locked ? t.muted : t.blueBtn }}>
                        {locked
                          ? <Icon d={<path d="M6 10V7a6 6 0 1 1 12 0v3M5 10h14v10H5z" />} />
                          : <Icon d={<path d="m9 6 6 6-6 6" />} />}
                      </span>
                    </Card>
                  );
                })}
              </div>
            )}
      </div>
    </div>
  );
}
