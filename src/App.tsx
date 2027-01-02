import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ApiError, getHealth, getMe, getPlant, getResults, logout } from "./api";
import { AuthRequired, clearToken, getToken } from "./auth";
import type { Plant, Results, SessionUser } from "./types";
import { ChangePassword, Login } from "./pages/Login";
import { Admin } from "./pages/Admin";
import { Panel } from "./pages/Panel";
import { PlantMap } from "./pages/PlantMap";
import { Findings } from "./pages/Findings";
import { Consequences } from "./pages/Consequences";
import { Isolation } from "./pages/Isolation";
import { Detection } from "./pages/Detection";
import { Physics } from "./pages/Physics";
import { Coverage } from "./pages/Coverage";
import { Remote } from "./pages/Remote";
import { Actions } from "./pages/Actions";
import { Incidents } from "./pages/Incidents";
import { Risk } from "./pages/Risk";

const PAGES = [
  { id: "panel", label: "Panel de riesgo" },
  { id: "riesgo", label: "Índice de riesgo" },
  { id: "mapa", label: "Mapa de planta" },
  { id: "hallazgos", label: "Hallazgos" },
  { id: "consecuencias", label: "Consecuencias físicas" },
  { id: "aislamiento", label: "Aislamiento y recuperación" },
  { id: "deteccion", label: "Detección OT" },
  { id: "proceso", label: "Proceso físico" },
  { id: "cobertura", label: "Cobertura" },
  { id: "acceso", label: "Acceso remoto" },
  { id: "acciones", label: "Acciones" },
  { id: "incidentes", label: "Incidentes" },
] as const;
const ADMIN = { id: "cuentas", label: "Cuentas y auditoría" } as const;
const FUTURE = ["Informes"];
type PageId = (typeof PAGES)[number]["id"];

const fromHash = (): PageId | "cuentas" => {
  const h = window.location.hash.replace(/^#\/?/, "");
  if (h === ADMIN.id) return ADMIN.id;
  return PAGES.find((p) => p.id === h)?.id ?? "panel";
};

/** Estado del acceso: sin cuentas en el servidor se usa como siempre; con cuentas hay que iniciar sesión. */
type Gate = { kind: "checking" } | { kind: "login"; notice?: string } | { kind: "change"; user: SessionUser } | { kind: "open" } | { kind: "in"; user: SessionUser };

type Data = { results: Results; plant: Plant };
type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; data: Data };

export function App() {
  const [page, setPage] = useState<PageId | "cuentas">(fromHash());
  const [state, setState] = useState<State>({ kind: "loading" });
  const [gate, setGate] = useState<Gate>({ kind: "checking" });

  const enter = useCallback((u: SessionUser) => setGate(u.must_change ? { kind: "change", user: u } : { kind: "in", user: u }), []);

  useEffect(() => {
    (async () => {
      let auth: boolean;
      try {
        auth = (await getHealth()).auth;
      } catch {
        setGate({ kind: "open" });  // sin backend: la carga muestra el error con su botón de reintento
        return;
      }
      if (!auth) { setGate({ kind: "open" }); return; }
      if (!getToken()) { setGate({ kind: "login" }); return; }
      try {
        enter(await getMe());
      } catch {
        clearToken();
        setGate({ kind: "login" });
      }
    })();
  }, [enter]);

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const [results, plant] = await Promise.all([getResults(), getPlant()]);
      setState({ kind: "ready", data: { results, plant } });
    } catch (e) {
      if (e instanceof AuthRequired || (e instanceof ApiError && e.status === 401)) { setGate({ kind: "login", notice: "La sesión venció: ingresá de nuevo." }); return; }
      setState({ kind: "error", message: e instanceof Error ? e.message : "error desconocido" });
    }
  }, []);

  useEffect(() => { if (gate.kind === "open" || gate.kind === "in") void load(); }, [load, gate.kind]);
  useEffect(() => {
    const on = () => setPage(fromHash());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  const go = (id: string) => { window.location.hash = `/${id}`; };
  const user = gate.kind === "in" ? gate.user : null;
  const isAdmin = !!user && user.perms.includes("users.admin");
  const title = page === "cuentas" ? ADMIN.label : PAGES.find((p) => p.id === page)?.label ?? "";

  let body: ReactNode;
  if (state.kind === "loading") body = <p className="status" role="status">Cargando…</p>;
  else if (state.kind === "error") {
    body = (
      <div className="card" role="alert">
        <h2>No se pudo cargar</h2>
        <p>{state.message}</p>
        <p className="muted">Levantá el backend con <code>python -m atalaya serve -m atalaya-demo/incident-model.json</code>.</p>
        <button className="primary" onClick={() => void load()}>Reintentar</button>
      </div>
    );
  } else {
    const { results, plant } = state.data;
    body = page === "panel" ? <Panel results={results} plant={plant} go={go} />
      : page === "mapa" ? <PlantMap plant={plant} results={results} />
      : page === "hallazgos" ? <Findings results={results} />
      : page === "consecuencias" ? <Consequences results={results} />
      : page === "deteccion" ? <Detection results={results} />
      : page === "proceso" ? <Physics results={results} />
      : page === "cobertura" ? <Coverage results={results} />
      : page === "acceso" ? <Remote results={results} />
      : page === "acciones" ? <Actions results={results} />
      : page === "riesgo" ? <Risk results={results} />
      : page === "incidentes" ? <Incidents results={results} user={user} onChanged={() => void load()} />
      : page === "cuentas" ? (isAdmin ? <Admin canAudit={!!user && user.perms.includes("audit.read")} /> : <p role="alert">No tenés permiso para ver esto.</p>)
      : <Isolation results={results} />;
  }

  if (gate.kind === "checking") return <p className="status" role="status">Cargando…</p>;
  if (gate.kind === "login") return <Login notice={gate.notice} onDone={enter} />;
  if (gate.kind === "change") return <ChangePassword user={gate.user} onDone={() => setGate({ kind: "login", notice: "Contraseña cambiada: ingresá con la nueva." })} />;

  return (
    <div className="shell">
      <nav className="side" aria-label="Principal">
        <div className="brand"><span className="logo" aria-hidden="true">▲</span> Atalaya</div>
        {PAGES.map((p) => (
          <a key={p.id} href={`#/${p.id}`} aria-current={p.id === page ? "page" : undefined} className={p.id === page ? "on" : ""}>{p.label}</a>
        ))}
        {isAdmin ? <a href={`#/${ADMIN.id}`} aria-current={page === "cuentas" ? "page" : undefined} className={page === "cuentas" ? "on" : ""}>{ADMIN.label}</a> : null}
        <div className="future-title">En camino</div>
        {FUTURE.map((f) => <span key={f} className="future">{f}</span>)}
        {user ? (
          <div className="plantbox">
            <div className="muted small">Sesión</div>
            <div>{user.name || user.user}</div>
            <div className="muted small">{user.roles.join(", ")}</div>
            <button onClick={() => void logout().then(() => setGate({ kind: "login" }))}>Cerrar sesión</button>
          </div>
        ) : null}
        <div className="plantbox">
          <div className="muted small">Planta</div>
          <div>{state.kind === "ready" ? state.data.results.model_name || "sin nombre" : "…"}</div>
        </div>
      </nav>
      <main className="main">
        <header className="top">
          <h1>{title}</h1>
          <button onClick={() => void load()}>Actualizar</button>
        </header>
        {body}
      </main>
    </div>
  );
}
