import type { CSSProperties } from "react";

/** One liquid-glass style shared by every chart tooltip. */
export const glassTooltipStyle: CSSProperties = {
  background: "var(--glass-bg)",
  WebkitBackdropFilter: "blur(40px) saturate(200%)",
  backdropFilter: "blur(40px) saturate(200%)",
  border: "1px solid var(--glass-border)",
  borderRadius: "16px",
  boxShadow: "0 18px 50px rgba(20, 40, 110, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.7)",
  color: "var(--text-primary)",
  fontSize: "13px",
  fontWeight: 600,
  padding: "10px 14px",
};
