// Design-system gallery (issue #17 review surface). Route: /ui
// Renders the REAL ui/ primitives (not the throwaway prototype) so the extracted
// tokens + components can be reviewed before screens are migrated.
import { useState } from "react";
import {
  ThemeProvider, useTheme, FONT,
  Owl, Icon, ICONS, Shell,
  Button, Card, Field, Input, Pill, Tag, RoleChip, ThemeToggle, Switch, Tabs, BgShapes,
} from "./index";

function Section({ title, children }) {
  const { t } = useTheme();
  return (
    <section style={{ marginBottom: 30 }}>
      <h2 style={{ fontSize: 14, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em", color: t.muted, margin: "0 0 14px" }}>{title}</h2>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center" }}>{children}</div>
    </section>
  );
}

function Gallery() {
  const { t } = useTheme();
  const [tab, setTab] = useState("a");
  const [sw, setSw] = useState(true);
  const swatch = (label, c) => (
    <div key={label} style={{ textAlign: "center", fontSize: 11, color: t.muted }}>
      <div style={{ width: 56, height: 56, borderRadius: 12, background: c, border: `1px solid ${t.line}` }} />
      <div style={{ marginTop: 5 }}>{label}</div>
    </div>
  );
  return (
    <div style={{ minHeight: "100vh", background: t.bg, color: t.text, fontFamily: FONT, padding: "28px 36px 80px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 28 }}>
        <Owl size={44} />
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0 }}>Design System · MentorIA</h1>
          <p style={{ color: t.muted, fontSize: 14, margin: "3px 0 0" }}>Issue #17 · componentes reais de <code>app/src/ui/</code></p>
        </div>
        <ThemeToggle />
      </div>

      <Section title="Cores">
        {swatch("blue", t.blue)}{swatch("blueBtn", t.blueBtn)}{swatch("blueStrong", t.blueStrong)}
        {swatch("blueSoft", t.blueSoft)}{swatch("orange", t.orange)}{swatch("bg", t.bg)}
        {swatch("surface", t.surface)}{swatch("line", t.line)}
      </Section>

      <Section title="Botões">
        <Button>Primário</Button>
        <Button variant="ghost">Ghost</Button>
      </Section>

      <Section title="Ícones">
        {Object.keys(ICONS).map((k) => (
          <span key={k} title={k} style={{ color: t.muted }}><Icon d={ICONS[k]} /></span>
        ))}
      </Section>

      <Section title="Pills (banda) e Tags (status)">
        <Pill status="concluido" /><Pill status="andamento" /><Pill status="nao" /><Pill status="alta" />
        <Tag kind="warn" /><Tag kind="ok" />
      </Section>

      <Section title="Chips de papel + tema + switch">
        <RoleChip role="professor" name="Ana" />
        <RoleChip role="aluno" name="João" />
        <Switch on={sw} onChange={setSw} />
      </Section>

      <Section title="Abas">
        <Tabs tabs={[["a", "Materiais"], ["b", "Objetivos"], ["c", "Visão Geral"], ["d", "Blocos"]]} value={tab} onChange={setTab} />
      </Section>

      <Section title="Campos">
        <div style={{ width: 320 }}>
          <Field label="Email"><Input icon={<Icon d={ICONS.mail} size={18} />} defaultValue="ana@escola.edu" /></Field>
          <Field label="Senha" hint="cifrada · nunca exibida inteira"><Input icon={<Icon d={ICONS.lock} size={18} />} type="password" defaultValue="123456" /></Field>
        </div>
      </Section>

      <Section title="Card">
        <Card style={{ padding: 22, width: 300 }}>
          <h3 style={{ margin: "0 0 6px", fontSize: 18, fontWeight: 700 }}>Segurança de Redes</h3>
          <p style={{ margin: 0, color: t.muted, fontSize: 14 }}>Card padrão com sombra suave.</p>
        </Card>
      </Section>

      <Section title="Login (formas decorativas)">
        <div style={{ position: "relative", width: 320, height: 160, borderRadius: 16, overflow: "hidden", border: `1px solid ${t.line}`, background: t.bg }}>
          <BgShapes />
        </div>
      </Section>
    </div>
  );
}

export default function Showcase() {
  return (
    <ThemeProvider>
      <Gallery />
    </ThemeProvider>
  );
}

// exported so the route file can also preview the Shell full-bleed if desired
export function ShellPreview() {
  return (
    <ThemeProvider>
      <Shell active="Gerenciar Trilhas" name="Ana">
        <div style={{ padding: "24px 40px" }}>
          <h1 style={{ fontSize: 27, fontWeight: 700, margin: 0 }}>Conteúdo da tela</h1>
          <p>O Shell fornece a sidebar + topbar; cada tela renderiza aqui dentro.</p>
        </div>
      </Shell>
    </ThemeProvider>
  );
}
