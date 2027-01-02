import type { Results } from "../types";
import { SEV_LABEL, mw, utc } from "../format";
import { Bar, Card, Empty, Stat } from "../components/ui";

const SEV_CLASS = (s: string) => `sev-${s}`;
const tone = (v: number) => (v >= 60 ? "tone-high" : v >= 30 ? "tone-medium" : "tone-ok");

/** Evolución del índice en SVG (sin estilos en línea): un punto por foto y el valor actual al final. */
function Trend({ series, now }: { series: { ts: number; index: number; label: string }[]; now: number }) {
  const pts = [...series.map((s) => s.index), now];
  const n = pts.length;
  if (n < 2) return <p className="small muted">Todavía no hay fotos anteriores para mostrar la tendencia.</p>;
  const x = (i: number) => 10 + (i * 280) / (n - 1);
  const y = (v: number) => 70 - (v * 60) / 100;
  const path = pts.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  return (
    <svg className="trend" viewBox="0 0 300 80" role="img" aria-label={`Evolución del índice: ${pts.map((v) => v.toFixed(0)).join(", ")}`}>
      <line className="trend-grid" x1="10" x2="290" y1={y(50)} y2={y(50)} />
      <path className="trend-line" d={path} fill="none" />
      {pts.map((v, i) => <circle key={i} className={i === n - 1 ? "trend-now" : "trend-dot"} cx={x(i)} cy={y(v)} r="3" />)}
    </svg>
  );
}

export function Risk({ results }: { results: Results }) {
  const r = results.engines["risk"]?.risk;
  if (!r) {
    return <Card title="Índice de riesgo"><Empty>No hay riesgo para calcular: el modelo todavía no tiene equipos.</Empty></Card>;
  }
  const d = r.trend.delta;
  const zones = Object.entries(r.zones).sort((a, b) => b[1] - a[1]);
  return (
    <>
      <div className="stats">
        <Stat label="Índice de riesgo" value={`${r.index.toFixed(0)} / 100`} note={r.level_es} />
        <Stat label="Desde la última foto" value={d === null ? "—" : `${d > 0 ? "+" : ""}${d.toFixed(1)}`} note={d === null ? "sin fotos anteriores" : `antes ${r.trend.previous?.toFixed(0)}`} />
        <Stat label="Pérdida posible" value={r.cost ? `${Math.round(r.cost.amount).toLocaleString("es-AR")} ${r.cost.currency}` : "—"}
          note={r.cost ? `${mw(r.cost.mw)} × ${r.cost.hours} h, simulada` : "falta el costo por MWh en la política"} />
        <Stat label="Incidentes abiertos" value={r.open_incidents} note="suman al componente de alertas" />
      </div>

      <Card title="Qué lo explica" wide hint="Cada componente va de 0 a 100 y pesa según la política. El índice es un instrumento para priorizar y comparar en el tiempo, no una probabilidad.">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Componente</th><th>Valor</th><th /><th>Peso</th><th>Puntos</th></tr></thead>
            <tbody>
              {r.components.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td><td>{c.value.toFixed(0)}</td>
                  <td className="barcell"><Bar value={c.value} max={100} tone={tone(c.value)} label={`${c.name}: ${c.value.toFixed(0)} de 100`} /></td>
                  <td>{c.weight}</td><td>{c.points.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {r.weakest_link.applies ? <p className="small muted">El eslabón más débil ({r.weakest_link.name}) fija un piso de {r.weakest_link.floor.toFixed(0)}: un punto crítico no se diluye entre componentes buenos.</p> : null}
        {r.components.filter((c) => c.drivers.length > 0).map((c) => (
          <details key={c.id}>
            <summary>{c.name}: principales impulsores</summary>
            <ul className="list">{c.drivers.map((x) => (
              <li key={x.id} className="small"><span className={`badge ${SEV_CLASS(x.severity)}`}>{SEV_LABEL[x.severity]}</span> {x.title} <span className="muted">({x.id})</span></li>
            ))}</ul>
          </details>
        ))}
      </Card>

      <Card title="Plan de reducción" wide hint="Acumulativo: resolver un camino solo no baja nada si otro lleva al mismo daño. Cada fila muestra cómo quedaría el índice después de resolver esa y las anteriores.">
        {r.plan.length === 0 ? <Empty>No hay nada que resolver.</Empty> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Paso</th><th>Qué resolver</th><th>Baja</th><th>Índice después</th></tr></thead>
              <tbody>{r.plan.map((w, i) => (
                <tr key={w.id}><td>{i + 1}</td><td><span className={`badge ${SEV_CLASS(w.severity)}`}>{SEV_LABEL[w.severity]}</span> {w.title}<br /><span className="small muted">{w.id}</span></td>
                  <td>{w.gain.toFixed(1)}</td><td><strong>{w.index_after.toFixed(0)}</strong></td></tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Tendencia" hint="Fotos del índice guardadas con el comando risk snapshot. No están encadenadas: muestran evolución, no son prueba.">
        <Trend series={r.trend.series} now={r.index} />
        <ul className="list">{r.trend.series.slice(-6).map((s) => <li key={s.ts} className="small">{utc(s.ts)} · {s.index.toFixed(0)}{s.label ? ` · ${s.label}` : ""}</li>)}</ul>
      </Card>

      <Card title="Por zona" hint="Puntaje según los hallazgos que tocan equipos de cada zona.">
        {zones.length === 0 ? <Empty>Ninguna zona tiene hallazgos.</Empty> : (
          <table><tbody>{zones.map(([z, v]) => (
            <tr key={z}><td>{z}</td><td>{v.toFixed(0)}</td><td className="barcell"><Bar value={v} max={100} tone={tone(v)} label={`${z}: ${v.toFixed(0)} de 100`} /></td></tr>
          ))}</tbody></table>
        )}
      </Card>

      <Card title="Equipos con más peso" wide>
        {r.assets.length === 0 ? <Empty>Ningún equipo acumula hallazgos.</Empty> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Equipo</th><th>Zona</th><th>Tipo</th><th>Puntos</th><th>En juego</th></tr></thead>
              <tbody>{r.assets.map((a) => (
                <tr key={a.id}><td><strong>{a.id}</strong></td><td>{a.zone}</td><td>{a.type}</td><td>{a.points}</td><td>{a.impact_mw === null ? "—" : mw(a.impact_mw)}</td></tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
