// Reusable confirmation modal (#10) — replaces native window.confirm/alert popups with
// an in-app dialog that matches the design system. Controlled via the `open` prop.
import { useTheme, Card, Button } from "../ui";

export default function ConfirmModal({
  open,
  title = "Confirmar",
  message,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}) {
  const { t } = useTheme();
  if (!open) return null;
  return (
    <div onClick={onCancel}
      style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.45)", display: "grid", placeItems: "center", zIndex: 80 }}>
      <Card onClick={(e) => e.stopPropagation()} style={{ padding: 28, width: 440, maxWidth: "90%" }}>
        <h2 style={{ fontSize: 19, fontWeight: 700, margin: "0 0 8px", color: t.text }}>{title}</h2>
        {message && <p style={{ color: t.muted, fontSize: 14.5, lineHeight: 1.55, margin: "0 0 22px" }}>{message}</p>}
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
          <Button variant="ghost" onClick={onCancel} disabled={busy}>{cancelLabel}</Button>
          <Button onClick={onConfirm}
            style={{ opacity: busy ? 0.6 : 1, ...(danger ? { background: "#ef4444", borderColor: "#ef4444", color: "#fff" } : {}) }}>
            {busy ? "…" : confirmLabel}
          </Button>
        </div>
      </Card>
    </div>
  );
}
