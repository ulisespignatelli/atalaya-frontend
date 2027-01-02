// La sesión vive solo en sessionStorage (se borra al cerrar la pestaña) y el token nunca se escribe en la URL ni en cookies.
const KEY = "atalaya.session";

export function getToken(): string | null {
  try { return window.sessionStorage.getItem(KEY); } catch { return null; }
}
export function setToken(t: string): void {
  try { window.sessionStorage.setItem(KEY, t); } catch { /* el navegador no deja guardar: la sesión dura hasta recargar */ }
}
export function clearToken(): void {
  try { window.sessionStorage.removeItem(KEY); } catch { /* nada que borrar */ }
}

/** El servidor pide iniciar sesión (no hay token o ya no vale). */
export class AuthRequired extends Error {}
