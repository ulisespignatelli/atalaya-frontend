import type { ReactNode } from "react";
import { SEV_LABEL } from "../format";
import type { FunctionStatus, Severity } from "../types";

export function SevBadge({ severity }: { severity: Severity }) {
  return <span className={`badge sev-${severity}`}>{SEV_LABEL[severity]}</span>;
}

const STATUS_LABEL: Record<FunctionStatus, string> = { ok: "Sigue", degradada: "Degradada", perdida: "Perdida" };
export function StatusBadge({ status }: { status: FunctionStatus }) {
  return <span className={`badge st-${status}`}>{STATUS_LABEL[status]}</span>;
}

/** Barra horizontal dibujada en SVG: los atributos no chocan con una CSP sin estilos en línea. */
export function Bar({ value, max, tone, label }: { value: number; max: number; tone: string; label: string }) {
  const w = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <svg className="bar" viewBox="0 0 100 8" preserveAspectRatio="none" role="img" aria-label={label}>
      <rect className="bar-bg" x="0" y="0" width="100" height="8" rx="4" />
      <rect className={`bar-fg ${tone}`} x="0" y="0" width={w} height="8" rx="4" />
    </svg>
  );
}

export function Card({ title, hint, children, wide }: { title: string; hint?: string; children: ReactNode; wide?: boolean }) {
  return (
    <section className={`card${wide ? " wide" : ""}`}>
      <h2>{title}</h2>
      {hint ? <p className="hint">{hint}</p> : null}
      {children}
    </section>
  );
}

export function Stat({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="card stat">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {note ? <div className="stat-note">{note}</div> : null}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}
