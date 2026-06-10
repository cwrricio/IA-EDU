// App shell for learners — same design-system sidebar as the educator (per request),
// with bell + clickable avatar. Nav: Home, Minhas Trilhas, Desempenho, Perfil.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Shell } from "../ui";
import api, { currentUser, clearSession } from "../services/api";
import Bell from "./Bell";

const NAV = [["Início", "home"], ["Minhas Trilhas", "trail"], ["Meu Desempenho", "chart"], ["Perfil", "user"]];
const NAV_ROUTE = { "Início": "/home", "Minhas Trilhas": "/minhas-trilhas", "Meu Desempenho": "/desempenho", "Perfil": "/perfil" };

export default function LearnerShell({ active, children }) {
  const navigate = useNavigate();
  const user = currentUser() || {};
  const [avatar, setAvatar] = useState(null);
  useEffect(() => { api.getProfile().then((p) => setAvatar(p.avatar_url)).catch(() => {}); }, []);
  return (
    <Shell
      active={active}
      nav={NAV}
      name={user.username || "Aluno"}
      role="aluno"
      subtitle="Aluno"
      avatarUrl={avatar}
      topRight={<Bell />}
      onProfile={() => navigate("/perfil")}
      onNav={(label) => NAV_ROUTE[label] && navigate(NAV_ROUTE[label])}
      onLogout={() => { clearSession(); navigate("/login"); }}
    >
      {children}
    </Shell>
  );
}
