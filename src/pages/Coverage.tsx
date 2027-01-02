import type { CoverageAsset, Results } from "../types";
import { Bar, Card, Empty, Stat } from "../components/ui";

type Cell = "ok" | "gap" | "unv" | "na";

function cellOf(a: CoverageAsset, tid: string): Cell {
  if (!a.expected.includes(tid)) return "na";
  if (a.covered[tid]) return "ok";
  if (a.unverified[tid]) return "unv";
  return "gap";
}

const SYMBOL: Record<Cell, string> = { ok: "✔", gap: "✖", unv: "?", na: "–" };
const WORD: Record<Cell, string> = { ok: "cubierta", gap: "sin detección", unv: "sin verificar", na: "no aplica" };

export function Coverage({ results }: { results: Results }) {
  const engine = results.engines["coverage"];
  const c = engine?.coverage;
  if (!engine || !c) {
    return (
      <Card title="Cobertura">
        <Empty>No hay equipos para evaluar. Importá una arquitectura o una captura en el backend y volvé a cargar.</Empty>
      </Card>
    );
  }
  const techniques = Object.keys(c.techniques);
  const open = c.assets.filter((a) => a.gaps.length > 0);
  const maxPrio = Math.max(1, ...c.assets.map((a) => a.priority));
  const s = c.summary;

  return (
    <>
      <div className="stats">
        <Stat label="Cobertura" value={`${s.pct} %`} note={`${s.covered} de ${s.expected} técnicas esperadas`} />
        <Stat label="Equipos con huecos" value={`${open.length} de ${s.assets}`} note="equipos evaluados del inventario" />
        <Stat label="Detectores" value={s.rules + s.invariants} note={`${s.rules} reglas de red, ${s.invariants} invariantes físicas`} />
        <Stat label="Impacto" value={c.impact_source === "consequence" ? "simulado" : "estimado"}
          note={c.impact_source === "consequence" ? "con el flujo de potencia" : "sin pandapower, sin simular la red"} />
      </div>

      <Card title="Mapa de cobertura" wide hint="Equipos contra técnicas de ataque (MITRE ATT&CK for ICS). Cubierta quiere decir que algún detector podría dispararse con el tráfico o las señales que el modelo conoce de ese equipo. Es una estimación, no una prueba.">
        <div className="table-wrap">
          <table className="matrix">
            <thead>
              <tr>
                <th>Equipo</th>
                {techniques.map((t) => (
                  <th key={t} className="num" title={c.techniques[t]?.name}>{t}<br /><span className="small muted">{c.techniques[t]?.es}</span></th>
                ))}
              </tr>
            </thead>
            <tbody>
              {c.assets.map((a) => (
                <tr key={a.id}>
                  <td><strong>{a.id}</strong><br /><span className="small muted">{a.type}</span></td>
                  {techniques.map((t) => {
                    const cell = cellOf(a, t);
                    const by = (a.covered[t] ?? a.unverified[t] ?? []).map((d) => d.id).join(", ");
                    return (
                      <td key={t} className={`num cell cell-${cell}`} title={by ? `${WORD[cell]}: ${by}` : WORD[cell]}>
                        <span aria-hidden="true">{SYMBOL[cell]}</span><span className="sr-only">{WORD[cell]}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small muted">✔ cubierta · ✖ sin detección · ? regla que aplica pero sin tráfico observado del equipo · – no aplica a este tipo de equipo</p>
      </Card>

      <Card title="Dónde conviene invertir primero" wide hint="Prioridad = daño posible al perder el equipo × huecos (pesados por técnica) × exposición desde un punto de entrada no confiable.">
        {open.length === 0 ? <Empty>Todos los equipos evaluados tienen detección para las técnicas esperadas.</Empty> : (
          <ul className="list">
            {open.map((a) => (
              <li key={a.id}>
                <details>
                  <summary>
                    <strong>{a.id}</strong> <span className="muted">({a.type})</span> · prioridad {a.priority} · cobertura {a.coverage_pct} %
                    {a.impact_mw !== null ? ` · ${a.impact_mw} MW en juego` : ""}
                  </summary>
                  <Bar value={a.priority} max={maxPrio} tone={a.priority >= 25 ? "tone-high" : "tone-medium"} label={`Prioridad de ${a.id}: ${a.priority}`} />
                  {a.exposed && a.exposed_from.length > 0 && <p className="muted small">Alcanzable desde: {a.exposed_from.join(", ")}.</p>}
                  {!a.observed && <p className="muted small">Sin tráfico observado de este equipo: una regla de red no lo puede ver.</p>}
                  {a.suggestions.map((g) => (
                    <div key={g.technique} className="suggestion">
                      <strong>{g.technique}</strong> {c.techniques[g.technique]?.es}: {g.text}
                      {g.rule && (
                        <details>
                          <summary className="small muted">Esqueleto de regla (guardalo como .rule.json y agregale pruebas)</summary>
                          <pre className="code">{JSON.stringify(g.rule, null, 2)}</pre>
                        </details>
                      )}
                    </div>
                  ))}
                </details>
              </li>
            ))}
          </ul>
        )}
        {s.untagged.length > 0 && (
          <p className="muted small">Detectores sin técnica ATT&amp;CK en <code>refs</code> (no cuentan para la cobertura): {s.untagged.join(", ")}.</p>
        )}
      </Card>
    </>
  );
}
