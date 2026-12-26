import { useMemo, useState } from "react";
import { SEV_LABEL } from "../format";
import { SEVERITIES, type Results, type Severity } from "../types";
import { Card, Empty, SevBadge } from "../components/ui";

export function Findings({ results }: { results: Results }) {
  const [sev, setSev] = useState<Severity | "all">("all");
  const [engine, setEngine] = useState("all");
  const rows = useMemo(() => Object.entries(results.engines).flatMap(([name, e]) =>
    e.findings.map((f) => ({ ...f, engine: name, engineTitle: e.title }))), [results]);
  const shown = rows.filter((r) => (sev === "all" || r.severity === sev) && (engine === "all" || r.engine === engine));

  return (
    <Card title="Hallazgos" hint="Cada hallazgo sale de un motor sobre el modelo de planta; nada se escanea ni se envía a la red.">
      <div className="filters" role="group" aria-label="Filtros">
        <button className={sev === "all" ? "on" : ""} aria-pressed={sev === "all"} onClick={() => setSev("all")}>Todas</button>
        {SEVERITIES.map((s) => (
          <button key={s} className={sev === s ? "on" : ""} aria-pressed={sev === s} onClick={() => setSev(s)}>
            {SEV_LABEL[s]} ({rows.filter((r) => r.severity === s).length})
          </button>
        ))}
        <label className="sel">Motor
          <select value={engine} onChange={(e) => setEngine(e.target.value)}>
            <option value="all">Todos</option>
            {Object.entries(results.engines).map(([n, e]) => <option key={n} value={n}>{e.title}</option>)}
          </select>
        </label>
      </div>
      {shown.length === 0 ? <Empty>No hay hallazgos con esos filtros.</Empty> : (
        <ul className="finds">
          {shown.map((f) => (
            <li key={f.id}>
              <details>
                <summary><SevBadge severity={f.severity} /> <strong>{f.title}</strong> <span className="muted">· {f.engineTitle}</span></summary>
                <p>{f.detail}</p>
                {f.assets.length > 0 && <p className="muted">Equipos: <span className="mono">{f.assets.join(", ")}</span></p>}
                {f.flows.length > 0 && <p className="muted">Flujos: <span className="mono">{f.flows.join(", ")}</span></p>}
                {f.refs.length > 0 && <p className="muted">Referencias: {f.refs.join("; ")}</p>}
              </details>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
