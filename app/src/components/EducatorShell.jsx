// App-level wrapper that wires the design-system Shell to react-router + the JWT
// session: sidebar navigation, the logged-in educator's name, and logout.
import { useNavigate } from "react-router-dom";
import { Shell } from "../ui";
import { currentUser, clearSession } from "../services/api";

// Only migrated screens appear in the nav (no fall-through to the old front).
// Add entries here as #21 Monitorar / #22 screens land.
const NAV = [["Home", "home"], ["Gerenciar Trilhas", "trail"], ["Monitorar", "chart"], ["Perfil", "user"]];
const NAV_ROUTE = { "Home": "/home", "Gerenciar Trilhas": "/trilhas", "Monitorar": "/monitorar", "Perfil": "/perfil" };

export default function EducatorShell({ active, children }) {
  const navigate = useNavigate();
  const user = currentUser() || {};
  return (
    <Shell
      active={active}
      nav={NAV}
      name={user.username || "Educador"}
      role={user.role === "learner" ? "aluno" : "professor"}
      onNav={(label) => NAV_ROUTE[label] && navigate(NAV_ROUTE[label])}
      onLogout={() => { clearSession(); navigate("/login"); }}
    >
      {children}
    </Shell>
  );
}
