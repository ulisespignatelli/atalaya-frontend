import { mw, pct } from "../format";
import type { Results } from "../types";
import { Bar, Card, Empty, SevBadge } from "../components/ui";

export function Consequences({ results }: { results: Results }) {
  const c = results.engines["consequence"]?.consequence;
  if (!c) {
    return <Card title="Consecuencias físicas"><Empty>
      Este análisis necesita pandapower y el proceso eléctrico de la planta. En el backend:
      <code> pip install "atalaya[consequence]"</code> e importá <code>process.json</code>.</Empty></Card>;
  }
  const rows = [...c.scenarios].sort((a, b) => b.unserved_mw - a.unserved_mw || b.new_overloads.length - a.new_overloads.length);
  return (
    <Card title="Consecuencias físicas" wide
      hint={`${c.grid}. Carga base: ${mw(c.base_mw)}. Cada fila supone que el atacante controla ese punto y dispara los elementos eléctricos que ese equipo opera, o los de todo lo que alcanza.`}>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Punto de entrada</th><th>Sin servicio</th><th className="num">MW</th><th className="num">%</th><th>Sobrecargas nuevas</th><th>Tensión fuera de rango</th><th>Severidad</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><strong>{r.label}</strong>{r.reason ? <div className="muted small">{r.reason}</div> : null}
                  <div className="muted small">Dispara: {r.trips.join(", ") || "nada"}</div></td>
                <td className="barcell"><Bar value={r.unserved_mw} max={c.base_mw} tone={r.severity === "high" ? "tone-high" : "tone-medium"} label={`${r.label}: ${mw(r.unserved_mw)}`} /></td>
                <td className="num">{mw(r.unserved_mw)}</td><td className="num">{pct(r.unserved_pct)}</td>
                <td>{r.new_overloads.join(", ") || "–"}</td><td>{r.voltage_violations.join(", ") || "–"}</td>
                <td><SevBadge severity={r.severity} />{r.collapsed ? <div className="warn small">colapso del sistema</div> : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
