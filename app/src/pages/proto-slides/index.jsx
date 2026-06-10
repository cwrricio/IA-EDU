// Slide design-system PROTOTYPE — visual spec for the learner slide chrome + body.
// Self-contained (no API). Open at /ui/slides. Toggle light/dark to verify both.
import { useTheme, FONT, Owl, Icon, ICONS, ThemeToggle } from "../../ui";

const LETTERS = ["A", "B", "C", "D"];

function TopBar({ trail, subtitle }) {
  const { t } = useTheme();
  return (
    <div style={{ background: t.blueBar, color: "#fff", padding: "12px 22px", display: "flex", alignItems: "center", justifyContent: "space-between", borderRadius: "14px 14px 0 0" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <Icon d={ICONS.menu} size={22} />
        <div style={{ lineHeight: 1.15 }}>
          <div style={{ fontSize: 17, fontWeight: 700 }}>{trail}</div>
          <div style={{ fontSize: 12.5, opacity: .85 }}>{subtitle}</div>
        </div>
      </div>
      <div style={{ display: "flex", gap: 16 }}><Icon d={ICONS.book} size={20} /><Icon d={ICONS.home} size={20} /></div>
    </div>
  );
}

function Shell({ trail, kicker, current, total, children }) {
  const { t } = useTheme();
  return (
    <div style={{ position: "relative" }}>
      <div style={{ background: t.surface, borderRadius: 18, border: `1px solid ${t.line}`, boxShadow: "0 12px 44px rgba(0,0,0,.12)", overflow: "hidden" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 24px", borderBottom: `1px solid ${t.line}` }}>
          <Owl size={26} />
          <span style={{ fontSize: 15, fontWeight: 700, color: t.text }}>{trail}</span>
          <span style={{ fontSize: 13.5, color: t.muted }}>· {kicker} {current}/{total}</span>
        </div>
        <div style={{ padding: "28px 32px" }}>{children}</div>
        <div style={{ display: "flex", justifyContent: "center", paddingBottom: 16 }}>
          <span style={{ fontSize: 13, color: t.muted, border: `1px solid ${t.line}`, borderRadius: 999, padding: "4px 14px" }}>{current} / {total}</span>
        </div>
      </div>
      {["‹", "›"].map((a, i) => (
        <button key={a} style={{ position: "absolute", top: "50%", [i ? "right" : "left"]: -22, transform: "translateY(-50%)", width: 44, height: 44, borderRadius: 999, border: 0, background: t.blueBtn, color: "#fff", fontSize: 22, cursor: "pointer", boxShadow: t.shadow }}>{a}</button>
      ))}
    </div>
  );
}

function SideQuest({ title, pages, q, items }) {
  const { t } = useTheme();
  return (
    <div style={{ flex: 1, border: `1px solid ${t.blueBtn}33`, background: t.blueSoft, borderRadius: 14, padding: "14px 16px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
        <span style={{ fontSize: 14.5, fontWeight: 700, color: t.blueBtn, display: "flex", alignItems: "center", gap: 6 }}><Icon d={ICONS.book} size={16} /> {title} →</span>
        <span style={{ fontSize: 11, color: t.muted, border: `1px solid ${t.line}`, borderRadius: 999, padding: "2px 8px" }}>{pages} PÁGINAS</span>
      </div>
      <div style={{ fontSize: 13.5, fontWeight: 600, color: t.text, marginBottom: 4 }}>{q}</div>
      <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: t.muted, lineHeight: 1.7 }}>{items.map((x) => <li key={x}>{x}</li>)}</ul>
    </div>
  );
}

function ContentExample() {
  const { t } = useTheme();
  return (
    <Shell trail="Segurança da Rede" kicker="Conteúdo" current={5} total={10}>
      <h1 style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-.4px", margin: "0 0 14px", color: t.text }}>🔓 Acessos não autorizados</h1>
      <p style={{ fontSize: 17.5, lineHeight: 1.7, margin: "0 0 14px", color: t.text }}>Ocorrem quando pessoas sem permissão conseguem entrar em redes ou sistemas.</p>
      <div style={{ background: t.blueSoft, border: `1px solid ${t.blueBtn}22`, borderRadius: 14, padding: "16px 20px", margin: "0 0 16px" }}>
        <ul style={{ margin: 0, paddingLeft: 22, fontSize: 16, lineHeight: 1.9, color: t.text }}>
          <li><b>Senhas fracas:</b> fáceis de adivinhar, como "123456" ou "senha".</li>
          <li><b>Falta de autenticação:</b> sistemas sem login ou sem multifator.</li>
          <li><b>Vazamento de credenciais:</b> senhas expostas em ataques anteriores.</li>
        </ul>
      </div>
      <p style={{ fontSize: 16, margin: "0 0 18px", color: t.blueBtn, fontWeight: 600 }}>
        Dica de proteção: <span style={{ fontWeight: 400 }}>use senhas fortes e ative a autenticação em dois fatores sempre que possível.</span>
      </p>
      <div style={{ display: "flex", gap: 14 }}>
        <SideQuest title="Revise conceitos importantes" pages={2} q="Não lembra de algum desses conceitos?" items={["O que é uma credencial?", "O que é autenticação?"]} />
        <SideQuest title="Aprofunde seu conhecimento" pages={2} q="Como um atacante descobre senhas?" items={["Força bruta", "Ferramentas que registram teclas"]} />
      </div>
    </Shell>
  );
}

function QuizExample() {
  const { t } = useTheme();
  const alts = ["Uma senha longa e única", "Seu nome e data de nascimento", "A palavra \"senha\"", "123456"];
  const chosen = 0;
  return (
    <Shell trail="Segurança da Rede" kicker="Pergunta" current={3} total={24}>
      <div style={{ display: "flex", gap: 4, marginBottom: 22 }}>
        {Array.from({ length: 24 }).map((_, i) => (
          <div key={i} style={{ flex: 1, height: 6, borderRadius: 3, background: i === 2 ? t.blueBtn : i < 2 ? `${t.blueBtn}66` : t.line }} />
        ))}
      </div>
      <div style={{ fontSize: 22, fontWeight: 700, margin: "0 0 20px", lineHeight: 1.35, color: t.text }}>O que caracteriza uma senha forte?</div>
      <div style={{ display: "grid", gap: 10 }}>
        {alts.map((a, idx) => {
          const on = idx === chosen;
          return (
            <div key={a} style={{ display: "flex", alignItems: "center", gap: 14, border: `2px solid ${on ? t.blueBtn : t.line}`, background: on ? t.blueSoft : t.surface, borderRadius: 13, padding: "14px 16px", fontSize: 16, color: t.text }}>
              <span style={{ width: 30, height: 30, borderRadius: 9, background: on ? t.blueBtn : t.surfaceAlt, color: on ? "#fff" : t.muted, display: "grid", placeItems: "center", fontWeight: 800, fontSize: 14 }}>{LETTERS[idx]}</span>
              {a}
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 24 }}>
        <span style={{ color: t.muted, fontSize: 14 }}>‹ Anterior</span>
        <span style={{ fontSize: 13.5, color: t.muted }}>3/24 respondidas</span>
        <span style={{ color: t.blueBtn, fontWeight: 600, fontSize: 14 }}>Próxima ›</span>
      </div>
    </Shell>
  );
}

export default function ProtoSlides() {
  const { t } = useTheme();
  return (
    <div style={{ minHeight: "100vh", background: t.bg, fontFamily: FONT, color: t.text, padding: "28px 24px 64px" }}>
      <div style={{ maxWidth: 960, margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
          <h1 style={{ fontSize: 26, fontWeight: 800, margin: 0 }}>Design system dos slides</h1>
          <ThemeToggle />
        </div>
        <p style={{ color: t.muted, fontSize: 15, margin: "0 0 24px" }}>
          Chrome padrão (coruja + nome da trilha + x/x, não-editável) · identidade azul · blocos azul-claro arredondados · quiz uma pergunta por slide. Alterne claro/escuro.
        </p>

        <div style={{ borderRadius: 16, overflow: "hidden", boxShadow: t.shadow, marginBottom: 10 }}>
          <TopBar trail="Segurança da Rede" subtitle="Conectividade e Segurança na Rede" />
        </div>

        <h2 style={{ fontSize: 16, fontWeight: 700, margin: "26px 0 12px", color: t.muted }}>Slide de conteúdo</h2>
        <div style={{ padding: "0 24px" }}><ContentExample /></div>

        <h2 style={{ fontSize: 16, fontWeight: 700, margin: "40px 0 12px", color: t.muted }}>Slide de pergunta (quiz)</h2>
        <div style={{ padding: "0 24px" }}><QuizExample /></div>
      </div>
    </div>
  );
}
