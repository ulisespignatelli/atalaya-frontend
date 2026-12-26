import { useMemo, useState } from "react";
import { assetSeverity, groupByZone, orderZones } from "../format";
import type { Plant, Results } from "../types";
import { Card, SevBadge } from "../components/ui";

export function PlantMap({ plant, results }: { plant: Plant; results: Results }) {
  const [sel, setSel] = useState<string | null>(null);
  const findings = useMemo(() => Object.values(results.engines).flatMap((e) => e.findings), [results]);
  const sev = useMemo(() => assetSeverity(findings), [findings]);
  const byZone = useMemo(() => groupByZone(plant.assets), [plant.assets]);
  const zones = useMemo(() => orderZones(plant.zones), [plant.zones]);
  const asset = plant.assets.find((a) => a.id === sel);
  const related = findings.filter((f) => sel && f.assets.includes(sel));
  const flows = plant.flows.filter((f) => sel && (f.src === sel || f.dst === sel));

  const band = (id: string, title: string, sub: string) => {
    const list = byZone.get(id) ?? [];
    if (id === "" && list.length === 0) return null;
    return (
      <div className="band" key={id || "__none__"}>
        <div className="band-head"><strong>{title}</strong><span className="muted">{sub}</span></div>
        <div className="chips">
          {list.length === 0 ? <span className="muted">Sin equipos</span> : list.map((a) => {
            const s = sev.get(a.id);
            return (
              <button key={a.id} className={`chip${s ? ` sev-${s}` : ""}${sel === a.id ? " selected" : ""}`}
                aria-pressed={sel === a.id} onClick={() => setSel(sel === a.id ? null : a.id)}>
                {a.id}{a.ip ? <small> {a.ip}</small> : null}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="grid2 map-grid">
      <Card title="Mapa de planta" hint="Zonas ordenadas por nivel Purdue. En rojo y ámbar, los equipos mencionados por hallazgos." wide>
        {zones.map((z) => band(z.id, z.name || z.id, z.purdue))}
        {band("", "Sin zona", "no asignados")}
      </Card>

      <Card title={asset ? asset.id : "Detalle"}>
        {!asset ? <p className="empty">Elegí un equipo del mapa.</p> : (
          <>
            <dl className="dl">
              <dt>Zona</dt><dd>{asset.zone ?? "sin asignar"}</dd>
              <dt>Tipo</dt><dd>{asset.type || "desconocido"}</dd>
              <dt>IP</dt><dd className="mono">{asset.ip || "n/d"}</dd>
              <dt>Nivel</dt><dd>{asset.level ?? "n/d"}</dd>
              <dt>Fuentes</dt><dd>{asset.sources.join(", ") || "n/d"}</dd>
            </dl>
            <h3>Hallazgos</h3>
            {related.length === 0 ? <p className="empty">Ninguno.</p> : (
              <ul className="list">{related.map((f) => <li key={f.id}><SevBadge severity={f.severity} /> {f.title}</li>)}</ul>
            )}
            <h3>Flujos ({flows.length})</h3>
            <ul className="list mono small">
              {flows.map((f) => (
                <li key={f.id}>{f.src} → {f.dst} {f.protocol}{f.port !== null ? `/${f.port}` : ""}
                  {!f.declared ? " · no declarado" : ""}{!f.observed ? " · no observado" : ""}</li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <Card title="Conductos declarados" wide>
        {plant.conduits.length === 0 ? <p className="empty">Sin conductos.</p> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Id</th><th>Desde</th><th>Hacia</th><th>Protocolo</th><th>Motivo</th></tr></thead>
              <tbody>{plant.conduits.map((c) => (
                <tr key={c.id}><td className="mono">{c.id}</td><td>{c.from}</td><td>{c.to}</td>
                  <td>{c.protocol}{c.port !== null ? `/${c.port}` : ""}</td><td>{c.purpose}</td></tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
