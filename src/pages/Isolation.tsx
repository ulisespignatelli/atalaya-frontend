import { useEffect, useRef, useState } from "react";
import { getRunbook } from "../api";
import { minutesLabel, runbookQuery } from "../format";
import type { Results, Runbook } from "../types";
import { Bar, Card, Empty, StatusBadge } from "../components/ui";

const CRIT: Record<string, string> = { high: "alta", medium: "media", low: "baja" };

export function Isolation({ results }: { results: Results }) {
  const iso = results.engines["isolation"]?.isolation;
  const [sel, setSel] = useState<string | null>(null);
  const [rb, setRb] = useState<{ state: "idle" | "loading" | "error" | "ok"; data?: Runbook; error?: string }>({ state: "idle" });
  const seq = useRef(0);

  useEffect(() => { setRb({ state: "idle" }); }, [sel]);

  if (!iso || iso.scenarios.length === 0) {
    return <Card title="Aislamiento y recuperación"><Empty>
      Sin funciones declaradas. Importá <code>functions.json</code> en el backend para ver qué sigue funcionando al aislar la red.</Empty></Card>;
  }
  const current = iso.scenarios.find((s) => s.id === sel) ?? iso.scenarios[0]!;
  const q = runbookQuery(current);
  const maxMin = Math.max(1, ...iso.recovery.map((r) => Math.max(r.finish, r.rto ?? 0)));

  async function makeRunbook() {
    if (!q) return;
    const mine = ++seq.current;
    setRb({ state: "loading" });
    try {
      const data = await getRunbook(q);
      if (mine === seq.current) setRb({ state: "ok", data });
    } catch (e) {
      if (mine === seq.current) setRb({ state: "error", error: e instanceof Error ? e.message : "error desconocido" });
    }
  }

  function download(md: string) {
    const url = URL.createObjectURL(new Blob([md], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = "runbook.md"; a.rel = "noopener";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="grid2">
      <Card title="Escenarios" hint="Qué pasa con las funciones de la planta si se corta cada parte de la red.">
        <ul className="scenarios">
          {iso.scenarios.map((s) => (
            <li key={s.id}>
              <button className={s.id === current.id ? "on" : ""} aria-pressed={s.id === current.id} onClick={() => setSel(s.id)}>
                <span>{s.label}</span>
                <span className="muted small">
                  {s.counts.ok} siguen · {s.counts.degradada} degradadas · {s.counts.perdida} perdidas
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Card>

      <Card title={current.label} hint={`${current.cut_flows} ${current.cut_flows === 1 ? "flujo cortado" : "flujos cortados"}`}>
        <ul className="list">
          {Object.entries(iso.functions).map(([id, f]) => {
            const st = current.status[id];
            return (
              <li key={id}>
                {st ? <StatusBadge status={st.status} /> : null} <strong>{f.name}</strong>
                <span className="muted"> · criticidad {CRIT[f.criticality] ?? "n/d"}</span>
                {st && st.reasons.length > 0 && <div className="muted small">{st.reasons.join("; ")}</div>}
              </li>
            );
          })}
        </ul>
        {q ? (
          <div className="actions">
            <button className="primary" onClick={makeRunbook} disabled={rb.state === "loading"}>
              {rb.state === "loading" ? "Generando…" : "Generar runbook de este escenario"}
            </button>
          </div>
        ) : <p className="muted small">Este escenario no tiene un runbook equivalente.</p>}
        {rb.state === "error" && <p className="error" role="alert">{rb.error}</p>}
      </Card>

      {rb.state === "ok" && rb.data && (
        <Card title={`Runbook: ${rb.data.label}`} wide hint="Solo texto para que lo ejecute una persona; Atalaya no toca ningún equipo.">
          <div className="actions">
            <button onClick={() => download(rb.data!.markdown)}>Descargar .md</button>
            <button onClick={() => { void navigator.clipboard?.writeText(rb.data!.markdown); }}>Copiar</button>
          </div>
          <pre className="runbook">{rb.data.markdown}</pre>
        </Card>
      )}

      <Card title="Orden de recuperación" wide hint="Una función arranca cuando terminó lo que necesita; las independientes se recuperan en paralelo.">
        {iso.cycle.length > 0 && <p className="error" role="alert">Dependencias circulares: {iso.cycle.join(" → ")}</p>}
        <div className="table-wrap">
          <table>
            <thead><tr><th>Función</th><th>Lista al minuto</th><th>Tiempo</th><th className="num">RTO</th><th>¿Se cumple?</th></tr></thead>
            <tbody>
              {iso.recovery.map((r) => (
                <tr key={r.id}>
                  <td><strong>{r.name}</strong>{r.chain.length > 1 && <div className="muted small">Cadena: {r.chain.join(" → ")}</div>}</td>
                  <td className="num">{minutesLabel(r.finish)}</td>
                  <td className="barcell"><Bar value={r.finish} max={maxMin} tone={r.met === false ? "tone-high" : "tone-ok"} label={`${r.name}: ${minutesLabel(r.finish)}`} /></td>
                  <td className="num">{r.rto === null ? "n/d" : minutesLabel(r.rto)}</td>
                  <td>{r.met === null ? "–" : r.met ? <span className="good">Sí</span> : <span className="warn">NO</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
