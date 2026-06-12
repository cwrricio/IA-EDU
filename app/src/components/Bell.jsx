// Notification bell — unread badge + dropdown. Polls on mount; marks read on open.
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { useTheme, Icon } from "../ui";

const BELL = <><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></>;

export default function Bell() {
  const { t } = useTheme();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ unread: 0, items: [] });
  const ref = useRef(null);

  const load = () => api.getNotifications().then(setData).catch(() => {});
  useEffect(() => { load(); const id = setInterval(load, 60000); return () => clearInterval(id); }, []);
  useEffect(() => {
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", onDoc); return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const toggle = async () => {
    const next = !open; setOpen(next);
    if (next && data.unread) { await api.markNotifications().catch(() => {}); setData((d) => ({ ...d, unread: 0 })); }
  };
  const openItem = (n) => { setOpen(false); if (n.link) navigate(n.link); };

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button onClick={toggle} title="Notificações"
        style={{ position: "relative", width: 36, height: 36, borderRadius: 999, border: 0, background: "transparent", color: t.muted, cursor: "pointer", display: "grid", placeItems: "center", outline: "none", flex: "0 0 36px" }}>
        <Icon d={BELL} size={18} />
        {data.unread > 0 && (
          <span style={{ position: "absolute", top: -5, right: -5, minWidth: 18, height: 18, padding: "0 4px", borderRadius: 999, background: "#ef4444", color: "#fff", fontSize: 11, fontWeight: 700, display: "grid", placeItems: "center", boxSizing: "border-box" }}>
            {data.unread > 9 ? "9+" : data.unread}
          </span>
        )}
      </button>
      {open && (
        <div style={{ position: "absolute", right: 0, top: 44, width: 340, maxHeight: 420, overflowY: "auto", background: t.surface, border: `1px solid ${t.line}`, borderRadius: 14, boxShadow: t.shadow, zIndex: 20 }}>
          <div style={{ padding: "12px 16px", borderBottom: `1px solid ${t.line}`, fontWeight: 700, fontSize: 14 }}>Notificações</div>
          {data.items.length === 0
            ? <div style={{ padding: 24, textAlign: "center", color: t.muted, fontSize: 13.5 }}>Sem notificações.</div>
            : data.items.map((n) => (
              <button key={n.id} onClick={() => openItem(n)}
                style={{ display: "block", width: "100%", textAlign: "left", border: 0, borderBottom: `1px solid ${t.line}`, background: n.read ? "transparent" : t.blueSoft, cursor: n.link ? "pointer" : "default", padding: "12px 16px", color: t.text }}>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>{n.title}</div>
                {n.body && <div style={{ fontSize: 12.5, color: t.muted, marginTop: 2 }}>{n.body}</div>}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
