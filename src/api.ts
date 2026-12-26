import { parsePlant, parseResults, parseRunbook } from "./guards";
import type { Plant, Results, Runbook } from "./types";

const TIMEOUT_MS = 15_000;
const MAX_BYTES = 8 * 1024 * 1024;

/** Base de la API: vacío en desarrollo (proxy de Vite) o una URL http(s) fija por variable de entorno. */
export function apiBase(raw: string | undefined = import.meta.env.VITE_API_URL): string {
  if (!raw) return "";
  if (!/^https?:\/\/[A-Za-z0-9.-]+(:\d{1,5})?$/.test(raw)) {
    throw new Error("VITE_API_URL inválida: se espera http(s)://host[:puerto] sin ruta");
  }
  return raw;
}

async function get(path: string): Promise<unknown> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(apiBase() + path, {
      method: "GET", credentials: "omit", cache: "no-store", redirect: "error", signal: ctl.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      let detail = "";
      try {
        const body: unknown = await res.json();
        if (typeof body === "object" && body && "detail" in body && typeof (body as { detail: unknown }).detail === "string") {
          detail = `: ${(body as { detail: string }).detail}`;
        }
      } catch { /* sin cuerpo útil */ }
      throw new Error(`la API respondió ${res.status}${detail}`);
    }
    if (!(res.headers.get("content-type") ?? "").includes("application/json")) {
      throw new Error("la API no devolvió JSON");
    }
    const text = await res.text();
    if (text.length > MAX_BYTES) throw new Error("respuesta demasiado grande");
    return JSON.parse(text) as unknown;
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw new Error("la API tardó demasiado en responder");
    if (e instanceof TypeError) throw new Error("no se pudo conectar con la API (¿está levantado el backend?)");
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export const getResults = async (): Promise<Results> => parseResults(await get("/api/results"));
export const getPlant = async (): Promise<Plant> => parsePlant(await get("/api/plant"));

export async function getRunbook(q: { zone?: string[]; asset?: string[]; shutdown?: string[]; outside?: boolean }): Promise<Runbook> {
  const p = new URLSearchParams();
  for (const z of q.zone ?? []) p.append("zone", z);
  for (const a of q.asset ?? []) p.append("asset", a);
  for (const s of q.shutdown ?? []) p.append("shutdown", s);
  if (q.outside) p.set("outside", "true");
  return parseRunbook(await get(`/api/runbook?${p.toString()}`));
}
