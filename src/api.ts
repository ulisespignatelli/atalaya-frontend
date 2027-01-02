import { AuthRequired, clearToken, getToken, setToken } from "./auth";
import { parseAudit, parseChallenge, parseHealth, parseMfa, parsePlant, parseResults, parseRunbook, parseSessionUser, parseUsers } from "./guards";
import type { AdminUser, AuditData, Plant, Results, Runbook, SessionUser } from "./types";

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

async function request(method: "GET" | "POST", path: string, body?: unknown): Promise<unknown> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  const token = getToken();
  const headers: Record<string, string> = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  try {
    const res = await fetch(apiBase() + path, {
      method, credentials: "omit", cache: "no-store", redirect: "error", signal: ctl.signal, headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!res.ok) {
      let detail = "";
      try {
        const data: unknown = await res.json();
        if (typeof data === "object" && data && "detail" in data && typeof (data as { detail: unknown }).detail === "string") {
          detail = (data as { detail: string }).detail;
        }
      } catch { /* sin cuerpo útil */ }
      if (res.status === 401 && token && !path.startsWith("/api/auth/")) { clearToken(); throw new AuthRequired(detail || "sesión vencida"); }
      throw new ApiError(res.status, detail);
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

const get = (path: string) => request("GET", path);
const post = (path: string, body: unknown) => request("POST", path, body);

/** Error de la API con el estado HTTP y el motivo que mandó el servidor (texto pensado para mostrarse). */
export class ApiError extends Error {
  constructor(public status: number, public detail: string) {
    super(detail ? detail : `la API respondió ${status}`);
  }
}

export const getHealth = async (): Promise<{ auth: boolean }> => parseHealth(await get("/api/health"));
export const login = async (username: string, password: string): Promise<string> => parseChallenge(await post("/api/auth/login", { username, password }));
export async function verifyMfa(challenge: string, code: string): Promise<SessionUser> {
  const r = parseMfa(await post("/api/auth/mfa", { challenge, code }));
  setToken(r.token);
  return r.user;
}
export const getMe = async (): Promise<SessionUser> => parseSessionUser(await get("/api/auth/me"));
export async function logout(): Promise<void> {
  try { await post("/api/auth/logout", {}); } catch { /* la sesión igual se descarta acá */ }
  clearToken();
}
export async function changePassword(current: string, next: string, code: string): Promise<void> {
  await post("/api/auth/password", { current, new: next, code });
  clearToken();
}
export const getUsers = async (): Promise<AdminUser[]> => parseUsers(await get("/api/admin/users"));
export const getAudit = async (): Promise<AuditData> => parseAudit(await get("/api/admin/audit?limit=100"));

export type IncidentAction =
  | { action: "take"; assign?: string }
  | { action: "note"; text: string }
  | { action: "status"; state: "investigating" | "contained" }
  | { action: "close"; resolution: "true_positive" | "false_positive" | "accepted_risk"; text: string }
  | { action: "reopen"; reason: string };

export async function incidentAct(id: string, a: IncidentAction): Promise<void> {
  const { action, ...body } = a;
  await post(`/api/incidents/${encodeURIComponent(id)}/${action}`, body);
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
