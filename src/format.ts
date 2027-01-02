import type { Asset, Finding, IsolationScenario, Severity, Zone } from "./types";

export const SEV_LABEL: Record<Severity, string> = { high: "Alta", medium: "Media", low: "Baja", info: "Info" };

const nf = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1, minimumFractionDigits: 0 });
export const mw = (v: number): string => `${nf.format(v)} MW`;
export const pct = (v: number): string => `${nf.format(v)} %`;

/** Nivel Purdue más alto que menciona el texto ("Nivel 4", "Niveles 0-1", "Nivel 3.5"). */
export function purdueRank(text: string): number | null {
  const nums = text.match(/\d+(?:\.\d+)?/g);
  if (!nums) return null;
  return Math.max(...nums.map(Number));
}

export function orderZones(zones: Zone[]): Zone[] {
  return [...zones].sort((a, b) => {
    const ra = purdueRank(a.purdue), rb = purdueRank(b.purdue);
    if ((ra === null) !== (rb === null)) return ra === null ? 1 : -1;
    return (rb ?? 0) - (ra ?? 0) || a.id.localeCompare(b.id);
  });
}

const ORDER: Severity[] = ["high", "medium", "low", "info"];
export const worse = (a: Severity | undefined, b: Severity): Severity =>
  a === undefined || ORDER.indexOf(b) < ORDER.indexOf(a) ? b : a;

/** Peor severidad de los hallazgos que mencionan a cada activo. */
export function assetSeverity(findings: Finding[]): Map<string, Severity> {
  const out = new Map<string, Severity>();
  for (const f of findings) for (const id of f.assets) out.set(id, worse(out.get(id), f.severity));
  return out;
}

export function groupByZone(assets: Asset[]): Map<string, Asset[]> {
  const out = new Map<string, Asset[]>();
  for (const a of assets) {
    const k = a.zone ?? "";
    out.set(k, [...(out.get(k) ?? []), a]);
  }
  return out;
}

/** Parámetros de /api/runbook equivalentes a un escenario de aislamiento (null si no hay equivalente). */
export function runbookQuery(s: IsolationScenario): { zone?: string[]; asset?: string[]; outside?: boolean } | null {
  const [kind, ...rest] = s.id.split(":");
  const arg = rest.join(":");
  if (s.kind === "island" || kind === "island") return { outside: true };
  if (kind === "zone" && arg) return { zone: [arg] };
  if (kind === "contain" && arg) return { asset: [arg] };
  return null;
}

export const minutesLabel = (m: number): string =>
  m < 60 ? `${nf.format(m)} min` : `${nf.format(Math.floor(m / 60))} h ${m % 60 ? `${m % 60} min` : ""}`.trim();

/** Fecha y hora en UTC, sin depender de la zona del navegador (los registros de auditoría son UTC). */
export function utc(ts: number | null): string {
  if (ts === null || !Number.isFinite(ts)) return "–";
  const d = new Date(ts * 1000);
  if (Number.isNaN(d.getTime())) return "–";
  return `${d.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}
