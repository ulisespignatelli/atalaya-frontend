import { mw, pct } from "../format";
import type { Plant, Results } from "../types";
import { Bar, Card, Empty, SevBadge, Stat } from "../components/ui";

export function Panel({ results, plant, go }: { results: Results; plant: Plant; go: (page: string) => void }) {
  const s = results.summary;
  const conseq = results.engines["consequence"]?.consequence;
  const iso = results.engines["isolation"]?.isolation;
  const worst = conseq ? [...conseq.scenarios].sort((a, b) => b.unserved_mw - a.unserved_mw)[0] : undefined;
  const island = iso?.scenarios.find((x) => x.kind === "island");
  const top = Object.values(results.engines).flatMap((e) => e.findings)
    .sort((a, b) => ["high", "medium", "low", "info"].indexOf(a.severity) - ["high", "medium", "low", "info"].indexOf(b.severity))
    .slice(0, 5);
  const fns = iso ? Object.keys(iso.functions).length : 0;

  return (
    <>
      <div className="stats">
        <Stat label="Hallazgos abiertos" value={s.findings.high + s.findings.medium + s.findings.low + s.findings.info}
          note={<><span className="badge sev-high">{s.findings.high} altos</span> <span className="badge sev-medium">{s.findings.medium} medios</span></>} />
        <Stat label="Carga en riesgo (peor caso)"
          value={worst ? <>{mw(worst.unserved_mw)} <small className="warn">{pct(worst.unserved_pct)}</small></> : "Sin datos"}
          note={worst ? `Desde: ${worst.label}` : "Instalá pandapower para calcularlo"} />
        <Stat label="Si se aísla IT, terceros y exterior"
          value={island && fns ? <>{island.counts.ok} de {fns} <small className="good">siguen</small></> : "Sin datos"}
          note={island ? `${island.cut_flows} ${island.cut_flows === 1 ? "flujo cortado" : "flujos cortados"}` : "Cargá funciones para calcularlo"} />
        <Stat label="Planta" value={`${s.assets} equipos`} note={`${s.zones} zonas · ${s.flows} flujos`} />
      </div>

      <div className="grid2">
        <Card title="Hallazgos principales">
          {top.length === 0 ? <Empty>Sin hallazgos.</Empty> : (
            <ul className="list">
              {top.map((f) => (
                <li key={f.id}><SevBadge severity={f.severity} /> <strong>{f.title}</strong>
                  <div className="muted clamp">{f.detail}</div></li>
              ))}
            </ul>
          )}
          <button className="link" onClick={() => go("hallazgos")}>Ver todos los hallazgos</button>
        </Card>

        <Card title="Consecuencia física por punto de entrada" hint={conseq ? `${conseq.grid}, carga base ${mw(conseq.base_mw)}` : undefined}>
          {!conseq ? <Empty>El motor de consecuencias no corrió (falta pandapower o el proceso eléctrico).</Empty> : (
            <ul className="rows">
              {conseq.scenarios.slice(0, 6).map((c) => (
                <li key={c.id}>
                  <span className="rlabel">{c.label}</span>
                  <Bar value={c.unserved_mw} max={conseq.base_mw} tone={c.severity === "high" ? "tone-high" : "tone-medium"}
                    label={`${c.label}: ${mw(c.unserved_mw)}`} />
                  <span className="rval">{mw(c.unserved_mw)}</span>
                </li>
              ))}
            </ul>
          )}
          <button className="link" onClick={() => go("consecuencias")}>Ver el detalle</button>
        </Card>
      </div>

      {plant.problems.length > 0 && (
        <Card title="Avisos del modelo">
          <ul className="list">{plant.problems.map((p) => <li key={p}>{p}</li>)}</ul>
        </Card>
      )}
    </>
  );
}
