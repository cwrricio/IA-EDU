// App shell for educators: design-system sidebar + topbar with bell + clickable avatar.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Shell } from "../ui";
import api, { currentUser, clearSession } from "../services/api";
import Bell from "./Bell";

const NAV = [["Home", "home"], ["Gerenciar Trilhas", "trail"], ["Monitorar", "chart"], ["Perfil", "user"]];
const NAV_ROUTE = { "Home": "/home", "Gerenciar Trilhas": "/trilhas", "Monitorar": "/monitorar", "Perfil": "/perfil" };

export default function EducatorShell({ active, children }) {
  const navigate = useNavigate();
  const user = currentUser() || {};
  const [avatar, setAvatar] = useState(null);
  useEffect(() => { api.getProfile().then((p) => setAvatar(p.avatar_url)).catch(() => {}); }, []);
  return (
    <Shell
      active={active}
      nav={NAV}
      name={user.username || "Educador"}
      role={user.role === "learner" ? "aluno" : "professor"}
      subtitle="Educador"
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
