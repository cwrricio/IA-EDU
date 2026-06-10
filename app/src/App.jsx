import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";
import LoginPage from "./pages/login-page";
import HomePage from "./pages/home"; // migrated (#19)
import ProfessorPage from "./pages/professor";
import TrilhasPage from "./pages/trilhas"; // migrated (#21 gerenciar trilhas)
import SlidesPage from "./pages/slides";
import UploadPage from "./pages/upload";
import PainelPage from "./pages/painel";
import MentoriaPrototype from "./pages/_prototype/MentoriaPrototype"; // ⚠️ PROTOTYPE — issue #16/#17, remove after pick
import Showcase, { ShellPreview } from "./ui/Showcase"; // design-system gallery (issue #17)
import PerfilPage from "./pages/perfil"; // migrated (#21)
import BlocosPage from "./pages/blocos"; // migrated (#19/#20)
import BlockPlayer from "./pages/bloco"; // migrated (#20)
import GeracaoPage from "./pages/geracao"; // migrated (#21)
import EditorPage from "./pages/editor"; // migrated (#21 canva-like)
import MonitorarPage from "./pages/monitorar"; // migrated (#21 monitorar)
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import "./App.css";
import { SidebarProvider } from "./contexts/SidebarContext";
import { ThemeProvider } from "./ui";

function App() {
  return (
    <ThemeProvider>
    <Router>
      <SidebarProvider>
        <Routes>
          <Route path="/" element={<Navigate to="/login" />} />
          <Route path="/login" element={<LoginPage />} />

          {/* ⚠️ PROTOTYPE — throwaway, issue #16/#17. Open /prototype?screen=login */}
          <Route path="/prototype" element={<MentoriaPrototype />} />

          {/* Design system gallery (issue #17) — review surface for ui/ primitives */}
          <Route path="/ui" element={<Showcase />} />
          <Route path="/ui/shell" element={<ShellPreview />} />

          <Route
            path="/perfil"
            element={
              <PrivateRoute>
                <NotStudentRoute>
                  <PerfilPage />
                </NotStudentRoute>
              </PrivateRoute>
            }
          />

          {/* Learner block flow (#20) */}
          <Route path="/trilha/:enrollmentId/:pathId" element={<PrivateRoute><BlocosPage /></PrivateRoute>} />
          <Route path="/bloco/:enrollmentId/:blockId" element={<PrivateRoute><BlockPlayer /></PrivateRoute>} />

          {/* Educator authoring + monitoring (#21) */}
          <Route path="/trilhas/nova" element={<PrivateRoute><NotStudentRoute><GeracaoPage /></NotStudentRoute></PrivateRoute>} />
          <Route path="/editor/:blockId" element={<PrivateRoute><NotStudentRoute><EditorPage /></NotStudentRoute></PrivateRoute>} />
          <Route path="/monitorar" element={<PrivateRoute><NotStudentRoute><MonitorarPage /></NotStudentRoute></PrivateRoute>} />

          <Route
            path="/home"
            element={
              <PrivateRoute>
                <HomePage />
              </PrivateRoute>
            }
          />

          <Route
            path="/professor"
            element={
              <PrivateRoute>
                <NotStudentRoute>
                  <ProfessorPage />
                </NotStudentRoute>
              </PrivateRoute>
            }
          />

          <Route
            path="painel"
            element={
              <PrivateRoute>
                <NotStudentRoute>
                  <PainelPage />
                </NotStudentRoute>
              </PrivateRoute>
            }
          />

          <Route
            path="/painel/:id"
            element={
              <PrivateRoute>
                <NotStudentRoute>
                  <PainelPage />
                </NotStudentRoute>
              </PrivateRoute>
            }
          />

          <Route
            path="/trilhas"
            element={
              <PrivateRoute>
                <TrilhasPage />
              </PrivateRoute>
            }
          />

          <Route
            path="/upload"
            element={
              <PrivateRoute>
                <UploadPage />
              </PrivateRoute>
            }
          />

          <Route
            path="/slides"
            element={
              <PrivateRoute>
                <SlidesPage />
              </PrivateRoute>
            }
          />

          <Route
            path="/slides/:courseId"
            element={
              <PrivateRoute>
                <SlidesPage />
              </PrivateRoute>
            }
          />

          <Route
            path="/slides/:courseId/:contentId?"
            element={
              <PrivateRoute>
                <SlidesPage />
              </PrivateRoute>
            }
          />
        </Routes>
        <ToastContainer position="bottom-right" />
      </SidebarProvider>
    </Router>
    </ThemeProvider>
  );
}

// Fix: Added children prop and useLocation hook
function PrivateRoute({ children }) {
  const location = useLocation();
  const isAuthenticated = localStorage.getItem("user") !== null;

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}

function NotStudentRoute({ children }) {
  const location = useLocation();
  const user = JSON.parse(localStorage.getItem("user"));

  if (user.role === "learner" || user.role === "student") {
    return <Navigate to="/home" state={{ from: location }} replace />;
  }

  return children;
}

export default App;
