// MentorIA brand mark — vectorized owl (design system #17)
import { useTheme } from "./theme";

export default function Owl({ size = 40, t: tOverride }) {
  const { t: tCtx } = useTheme(); // unconditional; falls back to light outside a provider
  const t = tOverride || tCtx;
  const stroke = t?.owlStroke || "#0b6aa4";
  const body = t?.owlBody || "#22a8e8";
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" role="img" aria-label="MentorIA"
      style={{ flex: `0 0 ${size}px`, filter: "drop-shadow(0 1px 1px rgba(0,0,0,.12))" }}>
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
