import type { ActionRisk, ActionRow, ActionStatus, AutonomyLevel, Results } from "../types";
import { utc } from "../format";
import { Card, Empty, Stat } from "../components/ui";

const STATUS: Record<ActionStatus, string> = {
  recommended: "Recomendada", pending: "Pendiente", approved: "Aprobada", rejected: "Rechazada", expired: "Vencida",
  executed: "Ejecutada", rolled_back: "Revertida", done_manual: "Hecha a mano",
};
const LEVEL: Record<AutonomyLevel, string> = { observe: "Observar", recommend: "Recomendar", approve: "Aprobar y ejecutar", automatic: "Automático" };
const RISK: Record<ActionRisk, string> = { low: "Riesgo bajo", medium: "Riesgo medio", high: "Riesgo alto", unknown: "Sin medir" };
const RISK_CLASS: Record<ActionRisk, string> = { low: "sev-low", medium: "sev-medium", high: "sev-high", unknown: "sev-high" };
const STATUS_CLASS: Record<ActionStatus, string> = {
  recommended: "acc-approved", pending: "acc-pending", approved: "acc-approved", rejected: "acc-denied", expired: "acc-expired",
  executed: "acc-completed", rolled_back: "acc-expired", done_manual: "acc-completed",
};

function cost(r: { lost: string[]; degraded: string[]; measured: boolean }): string {
  if (!r.measured) return "no se pudo medir: se trata como riesgo alto";
  if (r.lost.length === 0 && r.degraded.length === 0) return "ninguna función afectada";
  const parts: string[] = [];
  if (r.lost.length) parts.push(`pierde ${r.lost.join(", ")}`);
  if (r.degraded.length) parts.push(`degrada ${r.degraded.join(", ")}`);
  return parts.join("; ");
}

function Row({ r }: { r: ActionRow }) {
  return (
    <li>
      <details>
        <summary>
          <strong>{r.id}</strong> · {r.title} · <span className={`badge ${STATUS_CLASS[r.status]}`}>{STATUS[r.status]}</span>
          <span className={`badge ${RISK_CLASS[r.risk]}`}>{RISK[r.risk]}</span>
          {r.critical ? <span className="badge sev-medium">Crítica</span> : null}
          {r.problems.length > 0 ? <span className="badge sev-high">{r.problems.length} observación(es)</span> : null}
        </summary>
        <dl className="kv">
          <dt>Motivo</dt><dd>{r.reason}</dd>
          <dt>Propuso</dt><dd>{r.proposer} · {utc(r.created)}</dd>
          <dt>Nivel</dt><dd>{LEVEL[r.level]}{r.zones.length ? ` · zonas ${r.zones.join(", ")}` : ""}</dd>
          <dt>Costo simulado</dt><dd>{cost(r)} · {r.cuts} flujo(s) afectado(s)</dd>
          <dt>Aprobaciones</dt><dd>{r.approvals.length} de {r.required}{r.approvals.length ? `: ${r.approvals.map((a) => a.by).join(", ")}` : ""}</dd>
          <dt>Vence</dt><dd>{utc(r.expires)}</dd>
          {r.rejection ? <><dt>Rechazo</dt><dd>{r.rejection}</dd></> : null}
          {r.executed ? <><dt>Ejecución</dt><dd>{r.executed.by} · {utc(r.executed.ts)} · modo {r.executed.mode === "lab" ? "laboratorio (no tocó equipos)" : r.executed.mode} · {r.executed.changes} cambio(s)</dd></> : null}
          {r.rolled_back ? <><dt>Reversión</dt><dd>{r.rolled_back}</dd></> : null}
          {r.note ? <><dt>Nota</dt><dd>{r.note}</dd></> : null}
        </dl>
        {r.cut_flows.length > 0 ? <p className="small muted">Flujos: {r.cut_flows.join(", ")}{r.cuts > r.cut_flows.length ? "…" : ""}</p> : null}
        {r.problems.length > 0 ? <ul className="list">{r.problems.map((p, i) => <li key={i} className="small">{p}</li>)}</ul> : null}
      </details>
    </li>
  );
}

export function Actions({ results }: { results: Results }) {
  const engine = results.engines["actions"];
  const a = engine?.actions;
  if (!engine || !a) {
    return (
      <Card title="Acciones">
        <Empty>
          Todavía no hay acciones. Cargá la política con <code>python -m atalaya actions import acciones.json</code> y volvé a cargar.
        </Empty>
      </Card>
    );
  }
  const s = a.summary;
  const open = a.actions.filter((r) => r.status === "pending" || r.status === "approved" || r.status === "recommended");
  const rest = a.actions.filter((r) => !open.includes(r));
  const zones = Object.entries(a.policy.autonomy.zones);
  return (
    <>
      {a.policy.frozen ? <div className="card" role="alert"><strong>Interruptor general activado:</strong> no se ejecuta ninguna acción hasta levantarlo.</div> : null}
      <div className="stats">
        <Stat label="Acciones" value={s.actions} note={`${s.pending} pendientes, ${s.executed} ejecutadas, ${s.rolled_back} revertidas`} />
        <Stat label="Modo" value={a.policy.mode === "lab" ? "laboratorio" : a.policy.mode} note="registra el cambio, no toca equipos" />
        <Stat label="Sugeridas" value={a.suggestions.length} note="para cerrar hallazgos de segmentación" />
        <Stat label="Registro de auditoría" value={a.audit.ok ? "íntegro" : "alterado"} note={`${a.audit.events} eventos encadenados`} />
      </div>

      <Card title="Para resolver" wide hint="Pendientes de aprobación, aprobadas sin ejecutar o recomendadas a la espera de que una persona las haga.">
        {open.length === 0 ? <Empty>No hay nada para resolver.</Empty> : <ul className="list">{open.map((r) => <Row key={r.id} r={r} />)}</ul>}
      </Card>

      <Card title="Sugeridas para cerrar hallazgos" wide hint="Bloquear cada flujo cierra un hallazgo de segmentación. El costo sale de simular qué funciones de la planta dependen de él.">
        {a.suggestions.length === 0 ? <Empty>No hay sugerencias pendientes.</Empty> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Flujo</th><th>Hallazgo</th><th>Costo</th><th>Nivel</th></tr></thead>
              <tbody>
                {a.suggestions.map((g) => (
                  <tr key={g.flow}>
                    <td><strong>{g.flow}</strong><br /><span className="small muted">zonas {g.zones.join(", ") || "sin zona"}</span></td>
                    <td className="small">{g.title}<br /><span className="muted">{g.finding}</span></td>
                    <td><span className={`badge ${RISK_CLASS[g.risk]}`}>{RISK[g.risk]}</span><br /><span className="small muted">{cost(g)}</span></td>
                    <td>{LEVEL[g.level]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Historial" wide>
        {rest.length === 0 ? <Empty>Todavía no hay historial.</Empty> : <ul className="list">{rest.map((r) => <Row key={r.id} r={r} />)}</ul>}
      </Card>

      <Card title="Autonomía y política" hint="Cuánto puede hacer Atalaya por sí sola en cada zona. Si una acción toca varias zonas, gana la más restrictiva.">
        <dl className="kv">
          <dt>Por defecto</dt><dd>{LEVEL[a.policy.autonomy.default]}</dd>
          {zones.map(([z, l]) => <><dt key={`k${z}`}>Zona {z}</dt><dd key={`v${z}`}>{LEVEL[l]}</dd></>)}
          <dt>Aprobaciones</dt><dd>{a.policy.min_approvals} (críticas: {a.policy.critical_approvals})</dd>
          <dt>Zonas críticas</dt><dd>{a.policy.critical_zones.join(", ") || "ninguna"}</dd>
          <dt>Vigencia</dt><dd>{a.policy.expire_minutes} min</dd>
          <dt>Tope</dt><dd>{a.policy.max_per_hour} ejecución(es) por hora</dd>
        </dl>
      </Card>

      <Card title="Registro de auditoría" hint="Cada evento incluye el hash del anterior. Detecta cambios parciales; no una reescritura completa del archivo: conviene anotar el último hash en otro lugar.">
        <p>{a.audit.ok ? "La cadena verifica correctamente." : "La cadena NO verifica:"}</p>
        {a.audit.problems.length > 0 ? <ul className="list">{a.audit.problems.map((p, i) => <li key={i} className="small">{p}</li>)}</ul> : null}
        <p className="small muted">Último hash:</p>
        <pre className="code">{a.audit.head}</pre>
        <p className="small muted">Referencia de tiempo: {utc(a.as_of)}. Quien actúa se declara, no se autentica, hasta la etapa 10.</p>
      </Card>
    </>
  );
}
