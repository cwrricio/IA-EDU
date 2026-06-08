// ⚠️ PROTOTYPE — THROWAWAY. Issue #16/#17. Delete after the design system is built.
// Reformulated ORIGINAL MentorIA identity (blue + owl), optimized + soft dark mode.
// Round 2 feedback applied: centered login card (original mold) w/ bg shapes ONLY on
// login; drag-to-reorder blocks; student player is slide-like, no top counter bar,
// keyboard navigation (incl. answering quizzes); cleaner dark owl; discreet theme btn.

import { useState, useEffect } from "react";

function tok(dark) {
  return dark
    ? {
      dark: true,
      blue: "#22405f", blueBtn: "#3a9ae0", blueStrong: "#4a78f0", blueSoft: "rgba(58,154,224,.16)",
      blueBar: "#22405f", orange: "#ffa838",
      text: "#e7eef7", muted: "#9fb1c6", line: "#2b3a4f", dash: "#3a4d66",
      bg: "#141c28", surface: "#1e2a3b", surfaceAlt: "#243345", white: "#1e2a3b",
      shadow: "0 10px 30px rgba(0,0,0,.35)",
      owlStroke: "#15446a", owlBody: "#3aa6e8",
      circle1: "rgba(58,154,224,.16)", circle2: "rgba(74,120,240,.12)", circle3: "rgba(120,200,255,.08)",
    }
    : {
      dark: false,
      blue: "#7dbcea", blueBtn: "#2f96df", blueStrong: "#265ee8", blueSoft: "#e7f3fc",
      blueBar: "#2f96df", orange: "#ff9300",
      text: "#3f3f3f", muted: "#7a7a7a", line: "#e5edf5", dash: "#c7d8e9",
      bg: "#fbfbfc", surface: "#fff", surfaceAlt: "#fbfdff", white: "#fff",
      shadow: "0 8px 24px rgba(20,40,70,.06)",
      owlStroke: "#0b6aa4", owlBody: "#22a8e8",
      circle1: "rgba(125,188,234,.30)", circle2: "rgba(47,150,223,.16)", circle3: "rgba(38,94,232,.10)",
    };
}
const FONT = "Inter, 'Segoe UI', Roboto, Arial, sans-serif";

function Owl({ size = 40, t }) {
  const stroke = t?.owlStroke || "#0b6aa4", body = t?.owlBody || "#22a8e8";
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" aria-hidden="true" style={{ flex: `0 0 ${size}px`, filter: "drop-shadow(0 1px 1px rgba(0,0,0,.12))" }}>
      <ellipse cx="40" cy="43" rx="25" ry="28" fill={body} stroke={stroke} strokeWidth="3" />
      <path d="M17 21 29 28 20 35Z" fill={body} stroke={stroke} strokeWidth="3" />
      <path d="M63 21 51 28 60 35Z" fill={body} stroke={stroke} strokeWidth="3" />
      <circle cx="30" cy="38" r="11" fill="#fff" stroke={stroke} strokeWidth="3" />
      <circle cx="50" cy="38" r="11" fill="#fff" stroke={stroke} strokeWidth="3" />
      <circle cx="30" cy="38" r="4" fill="#123a5a" /><circle cx="50" cy="38" r="4" fill="#123a5a" />
      <path d="M40 43 35 50h10Z" fill="#ffb02e" stroke="#9a5d00" strokeWidth="2" />
      <path d="M25 62c5 5 25 5 30 0" fill="none" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
      <path d="M25 70h10M45 70h10" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function Icon({ d, size = 20 }) { return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>; }
const ICONS = {
  home: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5.5 9.5V21h5v-6h3v6h5V9.5" /></>,
  chart: <><path d="M4 5h7a3 3 0 0 1 3 3v11a3 3 0 0 0-3-3H4z" /><path d="M20 5h-7a3 3 0 0 0-3 3v11a3 3 0 0 1 3-3h7z" /></>,
  trail: <><path d="M10 4h4" /><path d="M12 4v6" /><circle cx="12" cy="12" r="2" /><path d="M12 14v6" /><path d="M9 20h6" /></>,
  exit: <><path d="M14 8V5a2 2 0 0 0-2-2H5v18h7a2 2 0 0 0 2-2v-3" /><path d="M10 12h10" /><path d="m17 9 3 3-3 3" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></>,
  menu: <><path d="M3 6h18" /><path d="M3 12h18" /><path d="M3 18h18" /></>,
  book: <><path d="M4 5h7a3 3 0 0 1 3 3v11a3 3 0 0 0-3-3H4z" /><path d="M20 5h-7a3 3 0 0 0-3 3v11a3 3 0 0 1 3-3h7z" /></>,
  back: <><path d="M15 5 8 12l7 7" /><path d="M9 12h12" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  text: <><path d="M4 7V5h16v2" /><path d="M9 19h6" /><path d="M12 5v14" /></>,
  image: <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-5-5L5 21" /></>,
  grip: <><circle cx="9" cy="6" r="1" /><circle cx="9" cy="12" r="1" /><circle cx="9" cy="18" r="1" /><circle cx="15" cy="6" r="1" /><circle cx="15" cy="12" r="1" /><circle cx="15" cy="18" r="1" /></>,
};

const ESTADOS = { concluido: ["#e4f5ea", "#1f7a45", "Concluído"], andamento: ["#dceefa", "#1d77c4", "Em andamento"], nao: ["#eef1f4", "#6c7783", "Não iniciado"], alta: ["#efe8ff", "#6b3fd0", "Avançado · pulado"] };
function Pill({ k }) { const [bg, fg, label] = ESTADOS[k]; return <span style={{ background: bg, color: fg, fontSize: 12.5, fontWeight: 600, padding: "3px 11px", borderRadius: 999 }}>{label}</span>; }

// decorative shapes — LOGIN ONLY now
function BgShapes({ t }) {
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none", zIndex: 0 }}>
      <div style={{ position: "absolute", width: 420, height: 420, borderRadius: 999, background: t.circle1, filter: "blur(10px)", top: -120, left: -90 }} />
      <div style={{ position: "absolute", width: 300, height: 300, borderRadius: 999, background: t.circle2, filter: "blur(8px)", bottom: -90, right: -60 }} />
      <div style={{ position: "absolute", width: 200, height: 200, borderRadius: 999, background: t.circle3, filter: "blur(6px)", top: 80, right: 160 }} />
    </div>
  );
}

function RoleChip({ role, t }) {
  const prof = role === "professor";
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "5px 12px 5px 6px", borderRadius: 999, background: t.dark ? t.surfaceAlt : "#fff", border: `1px solid ${t.line}`, fontSize: 13.5, fontWeight: 600, color: t.text }}>
      <span style={{ width: 26, height: 26, borderRadius: 999, background: prof ? t.blueBtn : t.orange, color: "#fff", display: "grid", placeItems: "center" }}><Icon d={ICONS.user} size={15} /></span>
      {prof ? "Ana · Professor" : "João · Aluno"}
    </span>
  );
}

function PrimaryBtn({ children, onClick, t }) { return <button onClick={onClick} style={{ background: t.blueBtn, color: "#fff", border: 0, borderRadius: 9, padding: "11px 20px", fontSize: 15, fontWeight: 600, cursor: "pointer", boxShadow: `0 2px 8px ${t.dark ? "rgba(0,0,0,.3)" : "rgba(47,150,223,.25)"}` }}>{children}</button>; }
function GhostBtn({ children, onClick, t }) { return <button onClick={onClick} style={{ background: t.surface, color: t.muted, border: `1px solid ${t.line}`, borderRadius: 9, padding: "11px 18px", fontSize: 15, fontWeight: 500, cursor: "pointer" }}>{children}</button>; }
function Card({ children, style, t }) { return <div style={{ background: t.surface, border: `1px solid ${t.line}`, borderRadius: 16, boxShadow: t.shadow, ...style }}>{children}</div>; }
// discreet theme toggle (point: ícone do modo noturno mais discreto)
function ThemeBtn({ t, dark, onClick }) { return <button onClick={onClick} title="Alternar tema" style={{ width: 30, height: 30, borderRadius: 999, border: 0, background: "transparent", color: t.muted, cursor: "pointer", fontSize: 15, opacity: .65 }}>{dark ? "☀" : "☾"}</button>; }

function Shell({ active, t, dark, toggleTheme, onNav, children }) {
  const nav = [["Home", "home"], ["Gerenciar Trilhas", "trail"], ["Monitorar Desempenho", "chart"], ["Perfil", "user"]];
  return (
    <div style={{ height: "100vh", display: "flex", background: t.bg, fontFamily: FONT, color: t.text, overflow: "hidden" }}>
      <aside style={{ width: 248, flex: "0 0 248px", background: t.blue, color: "#fff", display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "22px 20px 26px" }}><Owl size={42} t={t} /><div style={{ lineHeight: 1 }}><div style={{ fontSize: 21, fontWeight: 700, letterSpacing: "-.3px" }}>MentorIA</div><div style={{ fontSize: 13, opacity: .95, marginTop: 4 }}>Educador</div></div></div>
        <nav style={{ display: "flex", flexDirection: "column", gap: 2, padding: "0 10px" }}>
          {nav.map(([label, ic]) => { const on = label === active; return <button key={label} onClick={() => onNav && onNav(label)} style={{ display: "flex", alignItems: "center", gap: 14, padding: 12, border: 0, borderRadius: 10, textAlign: "left", cursor: "pointer", color: "#fff", fontSize: 15, fontWeight: on ? 600 : 500, background: on ? "rgba(255,255,255,.20)" : "transparent" }}><span style={{ opacity: .95 }}><Icon d={ICONS[ic]} /></span>{label}</button>; })}
        </nav>
        <div style={{ marginTop: "auto", padding: 10, borderTop: "1px solid rgba(255,255,255,.18)" }}><button style={{ display: "flex", alignItems: "center", gap: 14, padding: 12, border: 0, borderRadius: 10, width: "100%", textAlign: "left", cursor: "pointer", color: "#fff", fontSize: 15, fontWeight: 500, background: "transparent" }}><Icon d={ICONS.exit} />Sair</button></div>
      </aside>
      <main style={{ flex: 1, height: "100vh", overflow: "auto", position: "relative" }}>
        <div style={{ position: "sticky", top: 0, zIndex: 5, display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 12, padding: "12px 32px", background: t.dark ? "rgba(20,28,40,.82)" : "rgba(251,251,252,.82)", backdropFilter: "blur(6px)", borderBottom: `1px solid ${t.line}` }}>
          <RoleChip role="professor" t={t} /><ThemeBtn t={t} dark={dark} onClick={toggleTheme} />
        </div>
        {children}
      </main>
    </div>
  );
}

// ============================================================================
// LOGIN — centered card (original mold), shapes only here
// ============================================================================
function ScreenLogin({ t, dark, toggleTheme }) {
  const field = (icon, type, val) => (
    <div style={{ display: "flex", alignItems: "center", gap: 10, border: `1px solid ${t.line}`, borderRadius: 10, background: t.surfaceAlt, padding: "0 14px" }}>
      <span style={{ color: t.muted }}><Icon d={icon} size={18} /></span>
      <input type={type} defaultValue={val} style={{ flex: 1, border: 0, background: "transparent", color: t.text, fontSize: 15, padding: "12px 0", outline: "none" }} />
    </div>
  );
  return (
    <div style={{ minHeight: "100vh", background: t.bg, fontFamily: FONT, color: t.text, display: "grid", placeItems: "center", position: "relative", overflow: "hidden", padding: 20 }}>
      <BgShapes t={t} />
      <div style={{ position: "absolute", top: 16, right: 18, zIndex: 9 }}><ThemeBtn t={t} dark={dark} onClick={toggleTheme} /></div>
      <Card t={t} style={{ width: 420, maxWidth: "100%", padding: "40px 38px", position: "relative", zIndex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, justifyContent: "center" }}>
          <Owl size={52} t={t} />
          <div style={{ lineHeight: 1.1 }}><div style={{ fontSize: 26, fontWeight: 700, letterSpacing: "-.4px" }}>MentorIA</div><div style={{ fontSize: 14, color: t.muted, marginTop: 3 }}>Trilhas de aprendizagem</div></div>
        </div>
        <h2 style={{ fontSize: 20, fontWeight: 600, textAlign: "center", margin: "26px 0 22px" }}>Faça login na plataforma</h2>
        <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: t.muted, marginBottom: 7 }}>Email</label>
        {field(ICONS.mail, "email", "ana@escola.edu")}
        <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: t.muted, margin: "16px 0 7px" }}>Senha</label>
        {field(ICONS.lock, "password", "123456")}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "16px 0 22px", fontSize: 14 }}>
          <label style={{ display: "flex", gap: 8, alignItems: "center", color: t.muted }}><input type="checkbox" defaultChecked /> Lembrar-me</label>
          <a href="#" style={{ color: t.blueBtn, textDecoration: "none" }}>Esqueceu a senha?</a>
        </div>
        <button style={{ width: "100%", background: t.blueBtn, color: "#fff", border: 0, borderRadius: 10, padding: "13px", fontSize: 16, fontWeight: 600, cursor: "pointer", boxShadow: `0 3px 10px ${t.dark ? "rgba(0,0,0,.4)" : "rgba(47,150,223,.3)"}` }}>Entrar</button>
        <div style={{ textAlign: "center", marginTop: 18, fontSize: 14, color: t.muted }}>Não tem uma conta? <a href="#" style={{ color: t.blueBtn, textDecoration: "none" }}>Fale com sua instituição</a></div>
      </Card>
    </div>
  );
}

// ============================================================================
// GERENCIAR (no shapes)
// ============================================================================
function ScreenGerenciar({ t, dark, toggleTheme, goGerar }) {
  const trilhas = [
    { tt: "Segurança de Redes", tema: "Redes", blocos: 6, status: "Publicada", turmas: 2, cor: "#2f96df" },
    { tt: "Criptografia Aplicada", tema: "Segurança", blocos: 5, status: "Rascunho", turmas: 0, cor: "#ff9300" },
    { tt: "Sistemas Distribuídos", tema: "Arquitetura", blocos: 8, status: "Publicada", turmas: 1, cor: "#5fa6db" },
    { tt: "Fundamentos de IA", tema: "IA", blocos: 4, status: "Publicada", turmas: 3, cor: "#7c6cff" },
  ];
  return (
    <Shell active="Gerenciar Trilhas" t={t} dark={dark} toggleTheme={toggleTheme}>
      <div style={{ padding: "24px 40px 48px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
          <div><h1 style={{ fontSize: 27, fontWeight: 700, margin: 0, letterSpacing: "-.4px" }}>Gerenciar Trilhas</h1><p style={{ color: t.muted, fontSize: 15, margin: "6px 0 0" }}>Suas trilhas de microaprendizagem.</p></div>
          <PrimaryBtn t={t} onClick={goGerar}>+ Nova trilha</PrimaryBtn>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 18 }}>
          {trilhas.map((x) => (
            <Card key={x.tt} t={t} style={{ padding: 20, cursor: "pointer" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div style={{ width: 40, height: 40, borderRadius: 11, background: x.cor, display: "grid", placeItems: "center", color: "#fff" }}><Icon d={ICONS.trail} /></div>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: x.status === "Publicada" ? "#1f7a45" : "#b07400", background: x.status === "Publicada" ? "#e4f5ea" : "#fff3e0", padding: "3px 10px", borderRadius: 999 }}>{x.status}</span>
              </div>
              <h3 style={{ fontSize: 18, fontWeight: 700, margin: "14px 0 3px", letterSpacing: "-.2px" }}>{x.tt}</h3>
              <div style={{ color: t.muted, fontSize: 13.5 }}>{x.tema}</div>
              <div style={{ display: "flex", gap: 16, marginTop: 16, color: t.muted, fontSize: 13.5, borderTop: `1px solid ${t.line}`, paddingTop: 14 }}><span><b style={{ color: t.text, fontWeight: 600 }}>{x.blocos}</b> blocos</span><span><b style={{ color: t.text, fontWeight: 600 }}>{x.turmas}</b> turmas</span></div>
            </Card>
          ))}
        </div>
      </div>
    </Shell>
  );
}

// ============================================================================
// GERAÇÃO — centered; drag-to-reorder blocks; image toggle only on Blocos
// ============================================================================
function ScreenGeracao({ t, dark, toggleTheme }) {
  const [tab, setTab] = useState("blocos");
  const [imgs, setImgs] = useState(false);
  const [finalEdit, setFinalEdit] = useState(false);
  const [blocos, setBlocos] = useState([
    { tt: "Introdução a ameaças de rede", d: "Conceitos iniciais, exemplos guiados e checagem rápida." },
    { tt: "Firewalls e filtragem de pacotes", d: "Regras, política padrão e estado de conexão." },
    { tt: "Criptografia simétrica", d: "Chaves, cifras e usos práticos." },
    { tt: "Detecção de intrusão", d: "Assinaturas, anomalias e resposta." },
  ]);
  const [drag, setDrag] = useState(null);
  const tabs = [["materiais", "Materiais"], ["objetivos", "Objetivos"], ["visao", "Visão Geral"], ["blocos", "Blocos"]];
  function onDrop(i) { if (drag === null || drag === i) return; const next = [...blocos]; const [m] = next.splice(drag, 1); next.splice(i, 0, m); setBlocos(next); setDrag(null); }
  if (finalEdit) return <CanvaFinal t={t} dark={dark} toggleTheme={toggleTheme} back={() => setFinalEdit(false)} />;
  return (
    <Shell active="Gerenciar Trilhas" t={t} dark={dark} toggleTheme={toggleTheme}>
      <div style={{ maxWidth: 820, margin: "0 auto", padding: "24px 24px 56px", textAlign: "center" }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, margin: "6px 0 2px", letterSpacing: "-.3px" }}>Nova trilha</h1>
        <p style={{ color: t.muted, fontSize: 15, margin: "0 0 22px" }}>Segurança de Redes</p>
        <div style={{ display: "inline-flex", gap: 36, margin: "0 0 22px", borderBottom: `2px solid ${t.line}` }}>
          {tabs.map(([k, label]) => { const on = k === tab; return <button key={k} onClick={() => setTab(k)} style={{ border: 0, background: "transparent", cursor: "pointer", fontSize: 17, fontWeight: on ? 700 : 500, color: on ? t.text : t.muted, padding: "0 0 12px", marginBottom: -2, borderBottom: `3px solid ${on ? t.orange : "transparent"}` }}>{label}</button>; })}
        </div>

        <Card t={t} style={{ padding: "30px 30px 24px", textAlign: "left" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, paddingBottom: 16, borderBottom: `1px solid ${t.line}` }}>
            <Owl size={44} t={t} />
            <div><h2 style={{ fontSize: 21, fontWeight: 700, margin: 0 }}>{tab === "materiais" ? "Carregue seus materiais (opcional)" : tab === "objetivos" ? "Defina os objetivos" : tab === "visao" ? "Revise a visão geral" : "Organize os blocos"}</h2><p style={{ color: t.muted, fontSize: 14.5, margin: "5px 0 0" }}>{tab === "blocos" ? "Arraste para reordenar · cada tópico vira um Bloco." : tab === "materiais" ? "Arquivos PDF · um material gera uma trilha." : tab === "objetivos" ? "O propósito pedagógico da trilha." : "Resumo do que será gerado."}</p></div>
          </div>

          {tab === "materiais" && (
            <label style={{ marginTop: 24, height: 230, border: `2.5px dashed ${t.dash}`, borderRadius: 13, background: t.surfaceAlt, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
              <div style={{ width: 58, height: 58, borderRadius: 999, background: t.blueSoft, display: "grid", placeItems: "center", marginBottom: 14, color: t.blueBtn }}><Icon d={<><path d="M12 16V4" /><path d="m6 10 6-6 6 6" /><path d="M4 20h16" /></>} size={24} /></div>
              <div style={{ fontSize: 17, fontWeight: 600 }}><span style={{ color: t.blueBtn }}>Clique para enviar</span> ou arraste aqui</div>
              <div style={{ fontSize: 14, color: t.muted, marginTop: 6 }}>Tamanho máximo: 50 MB</div>
            </label>
          )}
          {tab === "objetivos" && (
            <div style={{ marginTop: 22, display: "grid", gap: 18 }}>
              {[["Título da trilha", "Segurança de Redes"], ["Objetivos de aprendizagem", "Compreender ameaças, firewalls e boas práticas."], ["Público-alvo", "Graduação"], ["Duração estimada", "4 semanas"]].map(([l, v]) => (
                <div key={l}><label style={{ display: "block", fontSize: 14, fontWeight: 600, color: t.muted, marginBottom: 7 }}>{l}</label><input defaultValue={v} style={{ width: "100%", boxSizing: "border-box", border: `1px solid ${t.line}`, borderRadius: 10, background: t.surfaceAlt, padding: "12px 14px", fontSize: 15, color: t.text }} /></div>
              ))}
            </div>
          )}
          {tab === "visao" && (
            <div style={{ marginTop: 22, border: `1px solid ${t.line}`, background: t.surfaceAlt, borderRadius: 12, padding: "22px 24px", fontSize: 15.5, lineHeight: 1.6, color: t.muted }}>
              <h3 style={{ fontSize: 19, fontWeight: 700, color: t.text, margin: "0 0 10px" }}>Segurança de Redes</h3>
              <p style={{ margin: "4px 0" }}>Público-alvo: Graduação · Duração: 4 semanas</p>
              <ul style={{ margin: "10px 0 0 20px" }}><li>{blocos.length} blocos de microaprendizagem.</li><li>Cada bloco com diagnóstico, conteúdo e avaliação próprios.</li></ul>
            </div>
          )}
          {tab === "blocos" && (
            <div style={{ marginTop: 22, display: "grid", gap: 12 }}>
              {blocos.map((b, i) => (
                <div key={b.tt} draggable onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()} onDrop={() => onDrop(i)}
                  style={{ border: `1px solid ${drag === i ? t.blueBtn : t.line}`, background: t.surfaceAlt, borderRadius: 12, padding: "14px 14px", display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", opacity: drag === i ? .5 : 1, cursor: "grab" }}>
                  <span style={{ color: t.muted, cursor: "grab" }}><Icon d={ICONS.grip} size={18} /></span>
                  <div style={{ flex: 1 }}><h3 style={{ fontSize: 16.5, fontWeight: 600, margin: "0 0 4px" }}>{i + 1}. {b.tt}</h3><p style={{ fontSize: 14, color: t.muted, margin: 0, lineHeight: 1.4 }}>{b.d}</p></div>
                  <button style={{ border: 0, borderRadius: 8, background: t.blueSoft, color: t.blueBtn, fontSize: 13.5, padding: "7px 11px", cursor: "pointer", fontWeight: 500 }}>Editar</button>
                </div>
              ))}
              <button style={{ height: 48, border: `1px dashed ${t.dash}`, borderRadius: 10, background: t.surfaceAlt, color: t.blueBtn, fontSize: 15, fontWeight: 600, cursor: "pointer" }}>+ Adicionar bloco</button>
              <div style={{ marginTop: 6, display: "flex", alignItems: "center", justifyContent: "space-between", background: t.blueSoft, borderRadius: 12, padding: "12px 18px", fontSize: 14 }}>
                <span style={{ color: t.blueBtn }}>Geração na <b>sua chave</b> · openai · gpt-4o</span>
                <label style={{ display: "flex", alignItems: "center", gap: 10, color: t.blueBtn, cursor: "pointer" }}>Gerar imagens com IA<button onClick={() => setImgs(v => !v)} style={{ width: 42, height: 24, borderRadius: 999, border: 0, cursor: "pointer", background: imgs ? t.blueBtn : t.dash, position: "relative" }}><span style={{ position: "absolute", top: 3, left: imgs ? 21 : 3, width: 18, height: 18, borderRadius: 999, background: "#fff" }} /></button></label>
              </div>
            </div>
          )}

          <div style={{ marginTop: 24, paddingTop: 22, borderTop: `1px solid ${t.line}`, display: "flex", justifyContent: "space-between" }}>
            <GhostBtn t={t}>← Voltar</GhostBtn>
            {tab === "blocos" ? <PrimaryBtn t={t} onClick={() => setFinalEdit(true)}>Gerar e revisar versão final →</PrimaryBtn> : <PrimaryBtn t={t}>Continuar</PrimaryBtn>}
          </div>
        </Card>
      </div>
    </Shell>
  );
}

function CanvaFinal({ t, dark, toggleTheme, back }) {
  const [sel, setSel] = useState("titulo");
  const tools = [["text", ICONS.text], ["image", ICONS.image], ["shape", ICONS.book]];
  return (
    <Shell active="Gerenciar Trilhas" t={t} dark={dark} toggleTheme={toggleTheme}>
      <div style={{ padding: "20px 32px 40px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button onClick={back} style={{ border: `1px solid ${t.line}`, background: t.surface, color: t.text, borderRadius: 9, padding: "8px 14px", cursor: "pointer", fontSize: 14, display: "inline-flex", gap: 8, alignItems: "center" }}><Icon d={ICONS.back} size={16} /> Voltar aos blocos</button>
            <div><h1 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>Versão final · Bloco 2 · Firewalls</h1><p style={{ color: t.muted, fontSize: 13.5, margin: "2px 0 0" }}>Edite os elementos como no Canva. Salva como Versão-base.</p></div>
          </div>
          <PrimaryBtn t={t}>Publicar trilha</PrimaryBtn>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "64px 1fr 260px", gap: 16 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, background: t.surface, border: `1px solid ${t.line}`, borderRadius: 14, padding: 8 }}>
            {tools.map(([k, ic]) => <button key={k} style={{ height: 52, border: 0, borderRadius: 10, background: t.surfaceAlt, color: t.muted, cursor: "pointer", display: "grid", placeItems: "center" }}><Icon d={ic} /></button>)}
          </div>
          <div style={{ background: t.surfaceAlt, border: `1px solid ${t.line}`, borderRadius: 14, padding: 28, minHeight: 460, display: "grid", placeItems: "center" }}>
            <div style={{ width: "100%", maxWidth: 620, aspectRatio: "16/10", background: t.surface, borderRadius: 12, boxShadow: t.shadow, padding: 34, position: "relative" }}>
              <div onClick={() => setSel("titulo")} style={{ outline: sel === "titulo" ? `2px solid ${t.blueBtn}` : "2px solid transparent", borderRadius: 6, padding: 4, cursor: "pointer" }}><div style={{ fontSize: 26, fontWeight: 700, color: t.text }}>🔥 Como um firewall filtra pacotes</div></div>
              <div onClick={() => setSel("texto")} style={{ marginTop: 14, outline: sel === "texto" ? `2px solid ${t.blueBtn}` : "2px solid transparent", borderRadius: 6, padding: 4, cursor: "pointer" }}><p style={{ fontSize: 16, lineHeight: 1.6, color: t.text, margin: 0 }}>Cada pacote é avaliado contra regras ordenadas. A primeira que casa decide: permitir ou descartar.</p><ul style={{ fontSize: 15, lineHeight: 1.7, color: t.muted, margin: "8px 0 0 18px" }}><li>Avaliação de cima para baixo</li><li>Política padrão: negar</li></ul></div>
              <div onClick={() => setSel("img")} style={{ position: "absolute", right: 28, bottom: 24, width: 120, height: 90, borderRadius: 10, background: t.blueSoft, display: "grid", placeItems: "center", color: t.blueBtn, outline: sel === "img" ? `2px solid ${t.blueBtn}` : "2px solid transparent", cursor: "pointer" }}><Icon d={ICONS.image} size={26} /></div>
            </div>
          </div>
          <div style={{ background: t.surface, border: `1px solid ${t.line}`, borderRadius: 14, padding: 16 }}>
            <div style={{ fontSize: 13, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em", color: t.muted, marginBottom: 12 }}>Propriedades · {sel}</div>
            {[["Fonte", "Inter"], ["Tamanho", "26 px"], ["Cor", "#3f3f3f"], ["Alinhamento", "Esquerda"]].map(([l, v]) => <div key={l} style={{ marginBottom: 12 }}><label style={{ fontSize: 13, color: t.muted }}>{l}</label><div style={{ marginTop: 5, border: `1px solid ${t.line}`, borderRadius: 8, padding: "8px 10px", fontSize: 14, background: t.surfaceAlt }}>{v}</div></div>)}
          </div>
        </div>
      </div>
    </Shell>
  );
}

// ============================================================================
// ALUNO — slide presentation, no top counter bar, keyboard nav (incl. quiz)
// ============================================================================
function ScreenAluno({ t, dark, toggleTheme }) {
  const slides = [
    { type: "content" },
    { type: "quiz", q: "Qual prática reduz mais o risco de acesso não autorizado?", opts: ["Reusar a mesma senha", "Autenticação em dois fatores", "Senha curta e fácil", "Anotar a senha no monitor"], answer: 1 },
  ];
  const [i, setI] = useState(0);
  const [modal, setModal] = useState(null);
  const [sel, setSel] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const slide = slides[i];
  const go = (d) => { setI(p => Math.max(0, Math.min(slides.length - 1, p + d))); setSel(null); setConfirmed(false); };

  useEffect(() => {
    const onKey = (e) => {
      if (modal) { if (e.key === "Escape") setModal(null); return; }
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (slide.type === "quiz") {
        if (["1", "2", "3", "4"].includes(e.key)) setSel(+e.key - 1);
        else if (e.key === "Enter" && sel !== null) setConfirmed(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [i, sel, modal, slide.type]);

  return (
    <div style={{ minHeight: "100vh", background: t.bg, fontFamily: FONT, color: t.text, display: "flex", flexDirection: "column" }}>
      <header style={{ background: t.blueBar, color: "#fff", padding: "14px 24px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}><button style={{ border: 0, background: "transparent", color: "#fff", cursor: "pointer" }}><Icon d={ICONS.menu} size={24} /></button><div><div style={{ fontSize: 18, fontWeight: 700 }}>Segurança da Rede</div><div style={{ fontSize: 13, opacity: .92 }}>Conectividade e Segurança na Rede</div></div></div>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}><RoleChip role="aluno" t={t} /><ThemeBtn t={t} dark={dark} onClick={toggleTheme} /></div>
      </header>

      <div style={{ flex: 1, display: "flex", alignItems: "stretch" }}>
        <button onClick={() => go(-1)} style={{ width: 64, border: 0, background: "transparent", color: t.blueBtn, fontSize: 34, cursor: "pointer" }}>‹</button>
        <div style={{ flex: 1, display: "grid", placeItems: "center", padding: "26px 8px" }}>
          <div style={{ width: "100%", maxWidth: 900 }}>
            {slide.type === "content" && (
              <>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14, color: t.muted, fontSize: 14, fontWeight: 600 }}><Owl size={30} t={t} /> Conteúdo · Firewalls <span style={{ marginLeft: "auto" }}><Pill k="andamento" /></span></div>
                <h1 style={{ fontSize: 34, fontWeight: 700, letterSpacing: "-.6px", margin: "0 0 18px" }}>🔓 Acessos não autorizados</h1>
                <p style={{ fontSize: 19, lineHeight: 1.65, margin: "0 0 14px" }}>Ocorrem quando pessoas sem permissão conseguem entrar em redes ou sistemas.</p>
                <ul style={{ fontSize: 18, lineHeight: 1.8, margin: "0 0 18px", paddingLeft: 24 }}>
                  <li><b style={{ fontWeight: 600 }}>Senhas fracas:</b> fáceis de adivinhar.</li>
                  <li><b style={{ fontWeight: 600 }}>Falta de autenticação:</b> sem login ou múltiplo fator.</li>
                  <li><b style={{ fontWeight: 600 }}>Vazamento de credenciais:</b> senhas expostas em ataques.</li>
                </ul>
                <p style={{ fontSize: 18, color: t.blueBtn, margin: "0 0 24px" }}><b style={{ fontWeight: 600 }}>Dica:</b> use senhas fortes e ative a autenticação em dois fatores.</p>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                  {[["revise", "Revise conceitos →", "Uma side-quest mais simples · 2 páginas"], ["aprofunde", "Aprofunde →", "Vá além · 2 páginas"]].map(([k, tt, sub]) => (
                    <button key={k} onClick={() => setModal(k)} style={{ textAlign: "left", border: `1px solid ${t.line}`, background: t.surface, borderRadius: 14, padding: "18px 20px", cursor: "pointer", color: t.text }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, color: t.blueBtn, fontWeight: 600, fontSize: 16 }}><Icon d={ICONS.book} size={18} /> {tt}</div>
                      <div style={{ fontSize: 14, color: t.muted, marginTop: 6 }}>{sub}</div>
                    </button>
                  ))}
                </div>
              </>
            )}
            {slide.type === "quiz" && (
              <>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14, color: t.muted, fontSize: 14, fontWeight: 600 }}><Owl size={30} t={t} /> Avaliação</div>
                <h1 style={{ fontSize: 28, fontWeight: 700, letterSpacing: "-.4px", margin: "0 0 22px" }}>{slide.q}</h1>
                <div style={{ display: "grid", gap: 12 }}>
                  {slide.opts.map((o, idx) => {
                    const chosen = sel === idx;
                    const correct = confirmed && idx === slide.answer;
                    const wrong = confirmed && chosen && idx !== slide.answer;
                    const border = correct ? "#1f7a45" : wrong ? "#c0392b" : chosen ? t.blueBtn : t.line;
                    const bg = correct ? "#e4f5ea" : wrong ? "#fdeef0" : chosen ? t.blueSoft : t.surface;
                    return (
                      <button key={idx} onClick={() => !confirmed && setSel(idx)} style={{ display: "flex", alignItems: "center", gap: 14, textAlign: "left", border: `2px solid ${border}`, background: bg, borderRadius: 12, padding: "14px 16px", fontSize: 17, color: t.text, cursor: "pointer" }}>
                        <span style={{ width: 28, height: 28, borderRadius: 8, border: `1px solid ${t.line}`, display: "grid", placeItems: "center", fontWeight: 700, fontSize: 14, color: t.muted, flex: "0 0 28px" }}>{idx + 1}</span>
                        {o}
                      </button>
                    );
                  })}
                </div>
                <div style={{ marginTop: 20, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 13.5, color: t.muted }}>1–4 escolher · Enter confirmar · ← → navegar</span>
                  <PrimaryBtn t={t} onClick={() => sel !== null && setConfirmed(true)}>Confirmar resposta</PrimaryBtn>
                </div>
              </>
            )}
          </div>
        </div>
        <button onClick={() => go(1)} style={{ width: 64, border: 0, background: "transparent", color: t.blueBtn, fontSize: 34, cursor: "pointer" }}>›</button>
      </div>

      {modal && (
        <div onClick={() => setModal(null)} style={{ position: "fixed", inset: 0, background: "rgba(15,30,50,.55)", display: "grid", placeItems: "center", zIndex: 100, padding: 20 }}>
          <div onClick={e => e.stopPropagation()} style={{ width: 560, maxWidth: "100%", background: t.surface, borderRadius: 18, padding: 30, boxShadow: "0 20px 60px rgba(0,0,0,.4)", animation: "pop .15s ease-out" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
              <span style={{ width: 36, height: 36, borderRadius: 999, background: t.blueSoft, color: t.blueBtn, display: "grid", placeItems: "center" }}><Icon d={ICONS.book} /></span>
              <h2 style={{ fontSize: 21, fontWeight: 700, margin: 0 }}>{modal === "revise" ? "Revisão · Credenciais" : "Aprofundamento · Ataques de senha"}</h2>
              <button onClick={() => setModal(null)} style={{ marginLeft: "auto", border: 0, background: "transparent", fontSize: 22, color: t.muted, cursor: "pointer" }}>×</button>
            </div>
            {modal === "revise"
              ? <p style={{ fontSize: 16, lineHeight: 1.65, color: t.text }}>Uma <b>credencial</b> é o par usuário+senha que prova sua identidade. <b>Autenticação</b> é o processo de verificar essa identidade — e o 2º fator adiciona uma segunda prova.</p>
              : <p style={{ fontSize: 16, lineHeight: 1.65, color: t.text }}>Atacantes descobrem senhas por <b>força bruta</b>, <b>dicionário</b> e <b>keyloggers</b>. Senhas longas e únicas + 2FA reduzem muito o risco.</p>}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 22 }}><span style={{ fontSize: 13, color: t.muted }}>Página 1 de 2 · Esc fecha</span><PrimaryBtn t={t} onClick={() => setModal(null)}>Voltar ao conteúdo</PrimaryBtn></div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// MONITORAR (views + drill-down; "Em dia" tag)
// ============================================================================
function ScreenMonitorar({ t, dark, toggleTheme }) {
  const [view, setView] = useState("aluno");
  const [sel, setSel] = useState(null);
  const dot = { concluido: "#1f7a45", andamento: "#1d77c4", nao: "#9aa7b3", alta: "#6b3fd0" };
  const alunos = [
    { nome: "Ana Ferreira", perfis: ["concluido", "andamento", "nao", "nao", "alta", "nao"], alerta: true },
    { nome: "Bruno Lima", perfis: ["concluido", "concluido", "concluido", "andamento", "nao", "nao"], alerta: false },
    { nome: "Carla Souza", perfis: ["alta", "concluido", "concluido", "concluido", "concluido", "andamento"], alerta: false },
  ];
  const blocos = ["Ameaças", "Firewalls", "Criptografia", "VPN", "Intrusão", "Políticas"];
  const Tag = ({ alerta }) => alerta
    ? <span style={{ fontSize: 12.5, fontWeight: 600, color: "#b07400", background: "#fff3e0", padding: "3px 11px", borderRadius: 999 }}>● Atenção</span>
    : <span style={{ fontSize: 12.5, fontWeight: 600, color: "#1f7a45", background: "#e4f5ea", padding: "3px 11px", borderRadius: 999 }}>● Em dia</span>;

  if (sel) {
    const a = alunos.find(x => x.nome === sel);
    return (
      <Shell active="Monitorar Desempenho" t={t} dark={dark} toggleTheme={toggleTheme}>
        <div style={{ padding: "24px 40px 48px" }}>
          <button onClick={() => setSel(null)} style={{ border: `1px solid ${t.line}`, background: t.surface, color: t.text, borderRadius: 9, padding: "8px 14px", cursor: "pointer", fontSize: 14, display: "inline-flex", gap: 8, alignItems: "center", marginBottom: 18 }}><Icon d={ICONS.back} size={16} /> Voltar</button>
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 8 }}>
            <span style={{ width: 48, height: 48, borderRadius: 999, background: t.blueBtn, color: "#fff", display: "grid", placeItems: "center" }}><Icon d={ICONS.user} /></span>
            <div><h1 style={{ fontSize: 24, fontWeight: 700, margin: 0 }}>{a.nome}</h1><p style={{ color: t.muted, fontSize: 14, margin: "3px 0 0" }}>Segurança de Redes · Turma 2026/1</p></div>
            <span style={{ marginLeft: "auto" }}><Tag alerta={a.alerta} /></span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 320px", gap: 20, marginTop: 14 }}>
            <Card t={t} style={{ padding: 22 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 16px" }}>Perfil por bloco</h3>
              {a.perfis.map((p, idx) => <div key={idx} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderTop: idx ? `1px solid ${t.line}` : "none" }}><span style={{ width: 26, height: 26, borderRadius: 7, background: dot[p], color: "#fff", display: "grid", placeItems: "center", fontSize: 12, fontWeight: 700, opacity: p === "nao" ? .5 : 1 }}>{idx + 1}</span><span style={{ flex: 1, fontSize: 14.5 }}>{blocos[idx]}</span><Pill k={p} /></div>)}
            </Card>
            <Card t={t} style={{ padding: 20, alignSelf: "start" }}>
              <div style={{ fontSize: 13, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em", color: t.muted, marginBottom: 12 }}>Afinidade (macro)</div>
              <p style={{ fontSize: 14.5, lineHeight: 1.55, color: t.text, margin: 0 }}>Responde melhor a <b>exemplos do mundo real</b>. Travou em "Firewalls" — 7 regenerações.</p>
              <div style={{ marginTop: 16 }}><PrimaryBtn t={t}>Intervir</PrimaryBtn></div>
            </Card>
          </div>
        </div>
      </Shell>
    );
  }

  return (
    <Shell active="Monitorar Desempenho" t={t} dark={dark} toggleTheme={toggleTheme}>
      <div style={{ padding: "24px 40px 48px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
          <div><h1 style={{ fontSize: 27, fontWeight: 700, margin: 0, letterSpacing: "-.4px" }}>Monitorar Desempenho</h1><p style={{ color: t.muted, fontSize: 15, margin: "6px 0 0" }}>Segurança de Redes · Turma 2026/1</p></div>
          <div style={{ display: "inline-flex", background: t.surfaceAlt, border: `1px solid ${t.line}`, borderRadius: 10, padding: 4 }}>
            {[["aluno", "Por aluno"], ["trilha", "Por trilha"]].map(([k, l]) => <button key={k} onClick={() => setView(k)} style={{ border: 0, borderRadius: 8, padding: "8px 16px", fontSize: 14, fontWeight: 600, cursor: "pointer", background: view === k ? t.blueBtn : "transparent", color: view === k ? "#fff" : t.muted }}>{l}</button>)}
          </div>
        </div>
        {view === "aluno" && (
          <Card t={t} style={{ padding: "4px 4px" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr style={{ color: t.muted, fontSize: 13, textAlign: "left" }}><th style={{ padding: "14px 16px", fontWeight: 600 }}>Aluno</th><th style={{ padding: "14px 8px", fontWeight: 600 }}>Perfil por bloco</th><th style={{ padding: "14px 16px", fontWeight: 600 }}>Status</th></tr></thead>
              <tbody>{alunos.map(a => <tr key={a.nome} onClick={() => setSel(a.nome)} style={{ borderTop: `1px solid ${t.line}`, cursor: "pointer" }}><td style={{ padding: "14px 16px", fontWeight: 600, fontSize: 15 }}>{a.nome}</td><td style={{ padding: "14px 8px" }}><div style={{ display: "flex", gap: 6 }}>{a.perfis.map((p, idx) => <span key={idx} style={{ width: 22, height: 22, borderRadius: 6, background: dot[p], opacity: p === "nao" ? .45 : 1, color: "#fff", display: "grid", placeItems: "center", fontSize: 11, fontWeight: 700 }}>{idx + 1}</span>)}</div></td><td style={{ padding: "14px 16px" }}><Tag alerta={a.alerta} /></td></tr>)}</tbody>
            </table>
          </Card>
        )}
        {view === "trilha" && (
          <Card t={t} style={{ padding: 22 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 4px" }}>Domínio por bloco (turma toda)</h3>
            <p style={{ color: t.muted, fontSize: 13.5, margin: "0 0 18px" }}>Onde a turma trava — agregado dos {alunos.length} alunos.</p>
            {blocos.map((b, idx) => { const pct = [88, 34, 70, 52, 95, 40][idx]; return <div key={b} style={{ display: "flex", alignItems: "center", gap: 14, padding: "10px 0", borderTop: idx ? `1px solid ${t.line}` : "none" }}><span style={{ width: 150, fontSize: 14.5 }}>{idx + 1}. {b}</span><div style={{ flex: 1, height: 10, borderRadius: 6, background: t.line, overflow: "hidden" }}><div style={{ width: `${pct}%`, height: "100%", background: pct < 50 ? "#e8923a" : t.blueBtn }} /></div><span style={{ width: 44, textAlign: "right", fontSize: 13.5, fontWeight: 600, color: pct < 50 ? "#b07400" : t.text }}>{pct}%</span></div>; })}
          </Card>
        )}
      </div>
    </Shell>
  );
}

// ============================================================================
// PERFIL
// ============================================================================
function ScreenPerfil({ t, dark, toggleTheme }) {
  const [a, setA] = useState(true), [r, setR] = useState(false);
  const Row = ({ label, hint, children }) => <div style={{ display: "grid", gridTemplateColumns: "200px 1fr", gap: 16, alignItems: "center", padding: "15px 0", borderTop: `1px solid ${t.line}` }}><div><div style={{ fontSize: 14.5, fontWeight: 500 }}>{label}</div>{hint && <div style={{ fontSize: 12.5, color: t.muted, marginTop: 2 }}>{hint}</div>}</div><div>{children}</div></div>;
  const inp = { width: 240, boxSizing: "border-box", border: `1px solid ${t.line}`, borderRadius: 9, background: t.surfaceAlt, padding: "10px 12px", fontSize: 14.5, color: t.text };
  const Sw = ({ on, set }) => <button onClick={() => set(v => !v)} style={{ width: 42, height: 24, borderRadius: 999, border: 0, cursor: "pointer", background: on ? t.blueBtn : t.dash, position: "relative" }}><span style={{ position: "absolute", top: 3, left: on ? 21 : 3, width: 18, height: 18, borderRadius: 999, background: "#fff" }} /></button>;
  return (
    <Shell active="Perfil" t={t} dark={dark} toggleTheme={toggleTheme}>
      <div style={{ maxWidth: 820, margin: "0 auto", padding: "24px 24px 56px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 8 }}>
          <span style={{ width: 56, height: 56, borderRadius: 999, background: t.blueBtn, color: "#fff", display: "grid", placeItems: "center" }}><Icon d={ICONS.user} size={26} /></span>
          <div><h1 style={{ fontSize: 24, fontWeight: 700, margin: 0 }}>Ana Ferreira</h1><div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 4 }}><span style={{ color: t.muted, fontSize: 14 }}>ana@escola.edu</span><span style={{ fontSize: 12, fontWeight: 700, color: "#fff", background: t.blueBtn, borderRadius: 6, padding: "2px 9px" }}>PROFESSOR</span></div></div>
        </div>
        <Card t={t} style={{ padding: "6px 24px 18px", marginTop: 18 }}>
          <div style={{ fontSize: 13, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em", color: t.muted, padding: "16px 0 0" }}>Chave de IA · só o professor</div>
          <Row label="Provider"><select style={inp} defaultValue="openai"><option value="openai">OpenAI</option></select></Row>
          <Row label="Modelo" hint="usado em toda a geração da turma"><select style={inp} defaultValue="gpt-4o"><option>gpt-4o</option><option>gpt-4o-mini</option><option>o3-mini</option></select></Row>
          <Row label="API key" hint="cifrada · nunca exibida inteira"><div style={{ display: "flex", gap: 8 }}><input style={{ ...inp, width: 280 }} defaultValue="sk-••••••••••••••••3xQ" /><GhostBtn t={t}>Validar</GhostBtn></div></Row>
          <Row label="Imagens na autoria" hint="gera imagens na Versão-base"><Sw on={a} set={setA} /></Row>
          <Row label="Imagens na regeneração" hint="política da turma · sua chave"><Sw on={r} set={setR} /></Row>
        </Card>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 18 }}><GhostBtn t={t}>Cancelar</GhostBtn><PrimaryBtn t={t}>Salvar</PrimaryBtn></div>
      </div>
    </Shell>
  );
}

export default function MentoriaPrototype() {
  const params = new URLSearchParams(window.location.search);
  const [screen, setScreen] = useState(params.get("screen") || "login");
  const [dark, setDark] = useState(params.get("theme") === "dark");
  const t = tok(dark);
  const set = (v) => { setScreen(v); const p = new URLSearchParams(window.location.search); p.set("screen", v); window.history.replaceState({}, "", `?${p.toString()}`); };
  const toggleTheme = () => { const n = !dark; setDark(n); const p = new URLSearchParams(window.location.search); p.set("theme", n ? "dark" : "light"); window.history.replaceState({}, "", `?${p.toString()}`); };
  const props = { t, dark, toggleTheme };
  const SCREENS = { login: "Login", gerenciar: "Gerenciar", geracao: "Geração", aluno: "Aluno", monitorar: "Monitorar", perfil: "Perfil" };
  return (
    <>
      <style>{`*{box-sizing:border-box} *:focus-visible{outline:2px solid ${t.blueBtn};outline-offset:2px;border-radius:6px} @keyframes pop{from{opacity:.4;transform:scale(.97)}to{opacity:1;transform:none}}`}</style>
      {screen === "login" && <ScreenLogin {...props} />}
      {screen === "gerenciar" && <ScreenGerenciar {...props} goGerar={() => set("geracao")} />}
      {screen === "geracao" && <ScreenGeracao {...props} />}
      {screen === "aluno" && <ScreenAluno {...props} />}
      {screen === "monitorar" && <ScreenMonitorar {...props} />}
      {screen === "perfil" && <ScreenPerfil {...props} />}
      <div style={{ position: "fixed", bottom: 18, left: "50%", transform: "translateX(-50%)", display: "flex", gap: 5, padding: 5, borderRadius: 999, background: dark ? "#1e2a3b" : "#fff", boxShadow: "0 8px 30px rgba(20,40,70,.18)", border: `1px solid ${t.line}`, zIndex: 1000, fontFamily: FONT }}>
        {Object.entries(SCREENS).map(([k, label]) => <button key={k} onClick={() => set(k)} style={{ border: 0, cursor: "pointer", borderRadius: 999, padding: "9px 15px", fontSize: 13.5, fontWeight: 600, color: screen === k ? "#fff" : t.muted, background: screen === k ? t.blueBtn : "transparent" }}>{label}</button>)}
      </div>
    </>
  );
}
