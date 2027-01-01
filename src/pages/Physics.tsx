import type { Results } from "../types";
import { Bar, Card, Empty, SevBadge, Stat } from "../components/ui";

const TYPE_LABEL: Record<string, string> = {
  range: "rango", rate: "velocidad de cambio", flatline: "sensor congelado",
  relation: "relación entre señales", implies: "implicación", balance: "balance",
};

const pct = (v: number | null): string => (v === null ? "—" : `${(v * 100).toFixed(1)} %`);
const secs = (v: number | null): string => (v === null ? "—" : `${v.toFixed(0)} s`);
const clock = (t: number): string => {
  if (t >= 1e8) return new Date(t * 1000).toISOString().replace("T", " ").slice(0, 19) + " UTC";
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  return `t+${h}:${String(m).padStart(2, "0")}`;
};

export function Physics({ results }: { results: Results }) {
  const engine = results.engines["physics"];
  const p = engine?.physics;
  if (!engine || !p) {
    return (
      <Card title="Proceso físico">
        <Empty>
          Todavía no hay series evaluadas en este modelo. En el backend:{" "}
          <code>python -m atalaya physics detect datos.csv -i invariantes.json -m modelo.json</code>.
        </Empty>
      </Card>
    );
  }
  const maxEp = Math.max(1, ...p.invariants.map((i) => i.episodes));
  const fired = p.invariants.filter((i) => i.episodes > 0).length;
  const rows = [...p.invariants].sort((a, b) => b.episodes - a.episodes || a.id.localeCompare(b.id));
  const ev = p.evaluation;

  return (
    <>
      <div className="stats">
        <Stat label="Invariantes" value={p.invariants.length} note={`${fired} violadas, ${p.invariants.length - fired} sin violaciones`} />
        <Stat label="Episodios" value={p.total_alerts} note={p.suppressed > 0 ? `${p.suppressed} omitidos por límite` : "tramos seguidos fuera de lo esperado"} />
        <Stat label="Filas analizadas" value={p.rows.toLocaleString("es-AR")} note={p.files.join(", ") || "sin archivos"} />
        {ev ? (
          <Stat label="Ataques detectados" value={`${ev.detected} de ${ev.attacks}`} note={`${ev.false_episodes} episodios sin ataque`} />
        ) : (
          <Stat label="Hallazgos" value={engine.findings.length} note="se suman al resto en Hallazgos" />
        )}
      </div>

      <Card title="Invariantes físicas" wide hint="Cada invariante dice algo que la física del proceso garantiza. Si una lectura la viola, o el equipo falla o alguien falsifica el dato.">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Invariante</th><th>Severidad</th><th>Episodios</th><th className="num">Muestras</th><th className="num">Desvío máx.</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <details>
                      <summary><strong>{r.title}</strong></summary>
                      <p className="muted small mono">{r.id} · {TYPE_LABEL[r.type] ?? r.type}{r.asset ? ` · equipo ${r.asset}` : ""}</p>
                      <p className="muted small">Señales: {r.signals.join(", ")}</p>
                      {r.description ? <p className="muted">{r.description}</p> : null}
                    </details>
                  </td>
                  <td><SevBadge severity={r.severity} /></td>
                  <td className="barcell">
                    <Bar value={r.episodes} max={maxEp} tone={r.episodes === 0 ? "tone-ok" : r.severity === "high" ? "tone-high" : "tone-medium"}
                      label={`${r.title}: ${r.episodes} episodios`} />
                    <span className="small muted">{r.episodes === 0 ? "sin violaciones" : `${r.episodes} episodio${r.episodes === 1 ? "" : "s"}`}</span>
                  </td>
                  <td className="num">{r.samples}</td>
                  <td className="num">{r.episodes === 0 ? "—" : Number(r.peak.toPrecision(4))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {ev && (
        <Card title="Medición contra las etiquetas" wide hint={`Columna de etiqueta: ${ev.label}. Mide qué tan bien se detectó cada ataque conocido.`}>
          <div className="stats">
            <Stat label="Precisión (por muestra)" value={pct(ev.precision)} note="de lo marcado, cuánto era ataque" />
            <Stat label="Cobertura (por muestra)" value={pct(ev.recall)} note="del ataque, cuánto se marcó" />
            <Stat label="Tiempo medio hasta detectar" value={secs(ev.mean_ttd_s)} note="desde que empieza el ataque" />
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Ataque</th><th>Inicio</th><th>Detectado</th><th className="num">Demora</th><th>Por qué invariante</th></tr></thead>
              <tbody>
                {ev.segments.map((g, i) => (
                  <tr key={`${g.source}-${g.start}-${i}`}>
                    <td>{g.source} #{i + 1}</td>
                    <td className="mono small">{clock(g.start)}</td>
                    <td>{g.detected ? "Sí" : "No"}</td>
                    <td className="num">{secs(g.ttd_s)}</td>
                    <td className="small muted">{g.by.join(", ") || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card title="Qué se detectó" wide>
        {engine.findings.length === 0 ? <Empty>Ninguna invariante se violó en las series analizadas.</Empty> : (
          <ul className="list">
            {engine.findings.map((f) => (
              <li key={f.id}>
                <SevBadge severity={f.severity} /> <strong>{f.title}</strong>
                <div className="muted">{f.detail}</div>
                {f.refs.length > 0 && <div className="muted small">{f.refs.join("; ")}</div>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
