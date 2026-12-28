import { SEV_LABEL } from "../format";
import type { Results } from "../types";
import { Bar, Card, Empty, SevBadge, Stat } from "../components/ui";

export function Detection({ results }: { results: Results }) {
  const engine = results.engines["detection"];
  const d = engine?.detection;
  if (!engine || !d) {
    return (
      <Card title="Detección OT">
        <Empty>
          Todavía no hay detecciones en este modelo. En el backend: <code>python -m atalaya detect captura.pcap -m modelo.json</code>
          {" "}aplica las reglas incluidas y guarda las alertas.
        </Empty>
      </Card>
    );
  }
  const maxAlerts = Math.max(1, ...d.rules.map((r) => r.alerts));
  const fired = d.rules.filter((r) => r.alerts > 0).length;
  const rules = [...d.rules].sort((a, b) => b.alerts - a.alerts || a.id.localeCompare(b.id));

  return (
    <>
      <div className="stats">
        <Stat label="Reglas aplicadas" value={d.rules.length} note={`${fired} con alertas, ${d.rules.length - fired} en silencio`} />
        <Stat label="Alertas" value={d.total_alerts} note={d.suppressed > 0 ? `${d.suppressed} omitidas por límite` : "agrupadas por regla y origen"} />
        <Stat label="Eventos analizados" value={d.events.toLocaleString("es-AR")} note={d.captures.join(", ") || "sin capturas"} />
        <Stat label="Hallazgos de detección" value={engine.findings.length} note="se suman al resto en Hallazgos" />
      </div>

      <Card title="Reglas" wide hint="Cada regla es un archivo JSON con sus propias pruebas contra capturas. Las que no dispararon también importan: demuestran que no hay falsos positivos en el tráfico normal.">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Regla</th><th>Severidad</th><th>Alertas</th><th className="num">Eventos</th><th className="num">Orígenes</th></tr></thead>
            <tbody>
              {rules.map((r) => (
                <tr key={r.id}>
                  <td>
                    <details>
                      <summary><strong>{r.title}</strong></summary>
                      <p className="muted small mono">{r.id}</p>
                      {r.description ? <p className="muted">{r.description}</p> : null}
                    </details>
                  </td>
                  <td><SevBadge severity={r.severity} /><span className="sr-only"> {SEV_LABEL[r.severity]}</span></td>
                  <td className="barcell">
                    <Bar value={r.alerts} max={maxAlerts} tone={r.alerts === 0 ? "tone-ok" : r.severity === "high" ? "tone-high" : "tone-medium"}
                      label={`${r.title}: ${r.alerts} alertas`} />
                    <span className="small muted">{r.alerts === 0 ? "sin alertas" : `${r.alerts} alerta${r.alerts === 1 ? "" : "s"}`}</span>
                  </td>
                  <td className="num">{r.events}</td>
                  <td className="num">{r.hosts}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Qué se detectó" wide>
        {engine.findings.length === 0 ? <Empty>Ninguna regla disparó con las capturas analizadas.</Empty> : (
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
