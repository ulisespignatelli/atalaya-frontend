import type { AccessRequest, AccessStatus, Results } from "../types";
import { SEV_LABEL, utc } from "../format";
import { Card, Empty, Stat } from "../components/ui";

const STATUS_LABEL: Record<AccessStatus, string> = {
  pending: "Pendiente", approved: "Aprobada", denied: "Denegada", expired: "Vencida", revoked: "Revocada", completed: "Completada",
};

const ROLE: Record<string, string> = { approver: "aprueba", requester: "solicita" };

function StatusChip({ status }: { status: AccessStatus }) {
  return <span className={`badge acc-${status}`}>{STATUS_LABEL[status]}</span>;
}

function Row({ r }: { r: AccessRequest }) {
  const s = r.session;
  return (
    <li>
      <details>
        <summary>
          <strong>{r.id}</strong> · {r.requester_name || r.requester}
          {r.org ? <span className="muted"> ({r.org})</span> : null} → <strong>{r.target}</strong> ·{" "}
          <StatusChip status={r.status} />
          {r.critical ? <span className="badge sev-medium">Crítico</span> : null}
          {r.problems.length > 0 ? <span className="badge sev-high">{r.problems.length} observación(es)</span> : null}
        </summary>
        <dl className="kv">
          <dt>Ventana</dt><dd>{utc(r.start)} a {utc(r.end)}</dd>
          <dt>Método</dt><dd>{r.method}{r.zone ? ` · zona ${r.zone}` : ""}</dd>
          <dt>Motivo</dt><dd>{r.reason}</dd>
          {r.work_order ? <><dt>Orden de trabajo</dt><dd>{r.work_order}</dd></> : null}
          <dt>Aprobaciones</dt>
          <dd>{r.approvals.length} de {r.required}{r.approvals.length > 0 ? `: ${r.approvals.map((a) => a.by).join(", ")}` : ""}</dd>
          {r.denial ? <><dt>Motivo de la baja</dt><dd>{r.denial}</dd></> : null}
          {s ? (
            <>
              <dt>Sesión</dt>
              <dd>
                {s.id} · {s.status === "active" ? "abierta" : s.status === "closed" ? "cerrada" : "cortada"} · {utc(s.start)}
                {s.end !== null ? ` a ${utc(s.end)}` : ""}{s.source_ip ? ` · desde ${s.source_ip}` : ""}
                {s.commands !== null ? ` · ${s.commands} comando(s)` : ""} · {s.recorded ? "con grabación registrada" : "sin grabación"}
                {s.alerts > 0 ? ` · ${s.alerts} alerta(s) ${s.alert_severity ? `(${SEV_LABEL[s.alert_severity].toLowerCase()})` : ""} coincidieron en el tiempo` : ""}
              </dd>
            </>
          ) : null}
        </dl>
        {r.problems.length > 0 ? <ul className="list">{r.problems.map((p, i) => <li key={i} className="small">{p}</li>)}</ul> : null}
      </details>
    </li>
  );
}

export function Remote({ results }: { results: Results }) {
  const engine = results.engines["access"];
  const a = engine?.access;
  if (!engine || !a) {
    return (
      <Card title="Acceso remoto">
        <Empty>
          Todavía no hay datos de acceso remoto. Cargalos con <code>python -m atalaya access import archivo.json</code> y volvé a cargar.
        </Empty>
      </Card>
    );
  }
  const s = a.summary;
  const open = a.requests.filter((r) => r.status === "pending" || r.status === "approved" || r.session?.status === "active");
  const rest = a.requests.filter((r) => !open.includes(r));
  return (
    <>
      <div className="stats">
        <Stat label="Solicitudes" value={s.requests} note={`${s.pending} pendientes, ${s.completed} completadas`} />
        <Stat label="Sesiones" value={s.sessions} note={`${s.active} abiertas, ${s.third_party_sessions} de terceros`} />
        <Stat label="Observaciones" value={s.findings} note="hallazgos del motor de acceso" />
        <Stat label="Registro de auditoría" value={a.audit.ok ? "íntegro" : "alterado"} note={`${a.audit.events} eventos encadenados`} />
      </div>

      <Card title="En curso" wide hint="Solicitudes pendientes, aprobadas sin usar o con una sesión abierta.">
        {open.length === 0 ? <Empty>No hay nada en curso.</Empty> : <ul className="list">{open.map((r) => <Row key={r.id} r={r} />)}</ul>}
      </Card>

      <Card title="Historial" wide>
        {rest.length === 0 ? <Empty>Todavía no hay historial.</Empty> : <ul className="list">{rest.map((r) => <Row key={r.id} r={r} />)}</ul>}
      </Card>

      <Card title="Registro de auditoría" hint="Cada evento incluye el hash del anterior. Sirve para notar cambios parciales; quien reescriba todo el archivo no queda a la vista, así que conviene anotar el último hash en otro lugar.">
        <p>{a.audit.ok ? "La cadena verifica correctamente." : "La cadena NO verifica:"}</p>
        {a.audit.problems.length > 0 ? <ul className="list">{a.audit.problems.map((p, i) => <li key={i} className="small">{p}</li>)}</ul> : null}
        <p className="small muted">Último hash:</p>
        <pre className="code">{a.audit.head}</pre>
        <p className="small muted">Referencia de tiempo: {utc(a.as_of)}.</p>
      </Card>

      <Card title="Política" hint="Lo que el broker exige antes de emitir una credencial.">
        <dl className="kv">
          <dt>Duración máxima</dt><dd>{a.policy.max_minutes} min</dd>
          <dt>Aprobaciones</dt><dd>{a.policy.min_approvals} (equipos críticos: {a.policy.critical_approvals})</dd>
          <dt>Métodos</dt><dd>{a.policy.methods.join(", ")}</dd>
          <dt>Zona del broker</dt><dd>{a.policy.broker_zone || "sin definir"}</dd>
          <dt>Tolerancia de inicio</dt><dd>{a.policy.grace_minutes} min</dd>
        </dl>
      </Card>

      <Card title="Personas" wide hint="Las cuentas no guardan credenciales. La identidad que se declara en la línea de comandos todavía no se autentica (llega con la etapa 10).">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Cuenta</th><th>Tipo</th><th>Roles</th><th>Vence</th><th className="num">Solicitudes</th></tr></thead>
            <tbody>
              {a.people.map((p) => (
                <tr key={p.id}>
                  <td><strong>{p.id}</strong><br /><span className="small muted">{p.name}{p.org ? ` · ${p.org}` : ""}</span></td>
                  <td>{p.kind === "third_party" ? "Tercero" : "Interno"}</td>
                  <td>{p.roles.map((x) => ROLE[x] ?? x).join(", ")}</td>
                  <td>{p.expires !== null ? utc(p.expires) : p.kind === "third_party" ? "sin vencimiento" : "–"}</td>
                  <td className="num">{p.requests}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
