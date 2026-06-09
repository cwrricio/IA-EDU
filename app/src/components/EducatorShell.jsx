// App-level wrapper that wires the design-system Shell to react-router + the JWT
// session: sidebar navigation, the logged-in educator's name, and logout.
import { useNavigate } from "react-router-dom";
import { Shell } from "../ui";
import { currentUser, clearSession } from "../services/api";

const NAV_ROUTE = {
  "Home": "/home",
  "Gerenciar Trilhas": "/trilhas",
  "Monitorar Desempenho": "/painel",
  "Perfil": "/perfil",
};

export default function EducatorShell({ active, children }) {
  const navigate = useNavigate();
  const user = currentUser() || {};
  return (
    <Shell
      active={active}
      name={user.username || "Educador"}
      role={user.role === "learner" ? "aluno" : "professor"}
      onNav={(label) => NAV_ROUTE[label] && navigate(NAV_ROUTE[label])}
      onLogout={() => { clearSession(); navigate("/login"); }}
    >
      {children}
    </Shell>
  );
}
