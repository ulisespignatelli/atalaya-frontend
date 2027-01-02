import { useCallback, useEffect, useState, type ReactNode } from "react";
import { getPlant, getResults } from "./api";
import type { Plant, Results } from "./types";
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
const FUTURE = ["Informes"];
type PageId = (typeof PAGES)[number]["id"];

const fromHash = (): PageId => {
  const h = window.location.hash.replace(/^#\/?/, "");
  return PAGES.find((p) => p.id === h)?.id ?? "panel";
};

type Data = { results: Results; plant: Plant };
type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; data: Data };

export function App() {
  const [page, setPage] = useState<PageId>(fromHash());
  const [state, setState] = useState<State>({ kind: "loading" });

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const [results, plant] = await Promise.all([getResults(), getPlant()]);
      setState({ kind: "ready", data: { results, plant } });
    } catch (e) {
      setState({ kind: "error", message: e instanceof Error ? e.message : "error desconocido" });
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const on = () => setPage(fromHash());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  const go = (id: string) => { window.location.hash = `/${id}`; };
  const title = PAGES.find((p) => p.id === page)?.label ?? "";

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
      : page === "incidentes" ? <Incidents results={results} />
      : <Isolation results={results} />;
  }

  return (
    <div className="shell">
      <nav className="side" aria-label="Principal">
        <div className="brand"><span className="logo" aria-hidden="true">▲</span> Atalaya</div>
        {PAGES.map((p) => (
          <a key={p.id} href={`#/${p.id}`} aria-current={p.id === page ? "page" : undefined} className={p.id === page ? "on" : ""}>{p.label}</a>
        ))}
        <div className="future-title">En camino</div>
        {FUTURE.map((f) => <span key={f} className="future">{f}</span>)}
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
