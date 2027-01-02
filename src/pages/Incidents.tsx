import { useState, type FormEvent } from "react";
import { incidentAct, type IncidentAction } from "../api";
import type { IncidentRow, IncidentState, Results, SessionUser, Severity } from "../types";
import { SEV_LABEL, mw, pct, utc } from "../format";
import { Card, Empty, Stat } from "../components/ui";

const STATE_CLASS: Record<IncidentState, string> = {
  new: "acc-pending", investigating: "acc-approved", contained: "acc-completed", closed: "acc-expired", reopened: "acc-denied",
};
const STEP: Record<string, string> = { contain: "Contener", block: "Bloquear", revoke: "Cortar acceso", verify: "Verificar", evidence: "Evidencia" };
const RESOLUTION: Record<string, string> = { true_positive: "Verdadero positivo", false_positive: "Falso positivo", accepted_risk: "Riesgo aceptado" };
const KIND: Record<string, string> = { alert: "Alerta", session: "Sesión remota", action: "Acción", audit: "Auditoría", case: "Caso" };

const sevClass = (s: Severity) => `sev-${s}`;
const minutes = (m: number | null): string => (m === null ? "—" : `${Math.round(m)} min`);

/** Acciones sobre el caso. Quien actúa es la persona con sesión iniciada: el servidor ignora cualquier otra identidad. */
function Work({ r, user, onChanged }: { r: IncidentRow; user: SessionUser; onChanged: () => void }) {
  const [text, setText] = useState("");
  const [resolution, setResolution] = useState<"true_positive" | "false_positive" | "accepted_risk">("true_positive");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lead = user.perms.includes("incident.lead");

  async function run(a: IncidentAction, clear = false) {
    setBusy(true); setError("");
    try {
      await incidentAct(r.id, a);
      if (clear) setText("");
      onChanged();
    } catch (e) { setError(e instanceof Error ? e.message : "error desconocido"); } finally { setBusy(false); }
  }
  const submit = (fn: () => void) => (e: FormEvent) => { e.preventDefault(); fn(); };
  const closed = r.state === "closed";
  return (
    <div className="work">
      <h4>Gestionar como {user.user}</h4>
      {error ? <p className="error" role="alert">{error}</p> : null}
      <div className="row">
        {!closed && r.assignee === null ? <button disabled={busy} onClick={() => void run({ action: "take" })}>Tomarlo</button> : null}
        {!closed ? <button disabled={busy} onClick={() => void run({ action: "status", state: "investigating" })}>En investigación</button> : null}
        {!closed ? <button disabled={busy} onClick={() => void run({ action: "status", state: "contained" })}>Contenido</button> : null}
      </div>
      <form onSubmit={submit(() => void run({ action: "note", text }, true))}>
        <label>Nota o motivo (8 a 500 caracteres)<textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={500} rows={2} /></label>
        <div className="row">
          <button disabled={busy || text.trim().length < 8}>Agregar nota</button>
          {!closed ? (
            <>
              <select value={resolution} onChange={(e) => setResolution(e.target.value as typeof resolution)} aria-label="Resolución">
                <option value="true_positive">Verdadero positivo</option><option value="false_positive">Falso positivo</option><option value="accepted_risk">Riesgo aceptado</option>
              </select>
              <button type="button" disabled={busy || text.trim().length < 8} onClick={() => void run({ action: "close", resolution, text }, true)}>Cerrar con este texto</button>
            </>
          ) : null}
          {closed && lead ? <button type="button" disabled={busy || text.trim().length < 8} onClick={() => void run({ action: "reopen", reason: text }, true)}>Reabrir con este texto</button> : null}
        </div>
      </form>
      {r.severity === "high" ? <p className="small muted">Cerrar un incidente de severidad alta requiere el rol de responsable (lead) en el equipo del caso.</p> : null}
    </div>
  );
}

function Row({ r, user, onChanged }: { r: IncidentRow; user: SessionUser | null; onChanged: () => void }) {
  return (
    <li>
      <details open={r.state === "new" || r.state === "reopened"}>
        <summary>
          <strong>{r.id}</strong> · {r.actors.join(", ") || "origen desconocido"} → {r.targets.join(", ") || "sin destino"}
          <span className={`badge ${sevClass(r.severity)}`}>{SEV_LABEL[r.severity]}</span>
          <span className={`badge ${STATE_CLASS[r.state]}`}>{r.state_es}</span>
        </summary>

        {r.techniques.length > 0 ? (
          <p className="small"><strong>Cadena de ataque:</strong>{" "}
            {r.techniques.map((t, i) => <span key={t.id}>{i ? " → " : ""}{t.tactic_es} ({t.id} {t.name})</span>)}
          </p>
        ) : null}

        <dl className="kv">
          <dt>Período</dt><dd>{utc(r.start)} a {utc(r.end)} · {r.alerts} alerta(s), {r.events} evento(s)</dd>
          <dt>Zonas</dt><dd>{r.zones.join(", ") || "sin zona"}</dd>
          <dt>Reglas</dt><dd>{r.rules.map((x) => `${x.id} ×${x.count}`).join(", ")}</dd>
          <dt>Responsable</dt><dd>{r.assignee ?? "sin asignar"}{r.ack_minutes !== null ? ` · tomado a los ${minutes(r.ack_minutes)}` : ""}</dd>
          {r.impact ? (
            <><dt>Impacto posible</dt>
              <dd>{mw(r.impact.unserved_mw)} ({pct(r.impact.unserved_pct)}) sin servicio{r.impact.collapsed ? ", la red colapsa" : ""}.{" "}
                <span className="muted">Es una simulación de lo que alcanza, no un daño comprobado: {r.impact.basis}.</span></dd></>
          ) : null}
          {r.closed ? <><dt>Cierre</dt><dd>{RESOLUTION[r.closed.resolution] ?? r.closed.resolution} · {r.closed.by} · {utc(r.closed.ts)} · {r.closed.text} ({minutes(r.close_minutes)})</dd></> : null}
        </dl>

        {r.sessions.length > 0 ? (
          <><h4>Sesiones remotas durante el incidente</h4>
            <ul className="list">{r.sessions.map((s) => (
              <li key={s.id} className="small">{s.id} · {s.requester} → {s.target} · {s.status}{s.source_ip ? ` · ${s.source_ip}` : ""}</li>
            ))}</ul></>
        ) : null}

        {r.actions.length > 0 ? (
          <><h4>Acciones relacionadas</h4>
            <ul className="list">{r.actions.map((a) => <li key={a.id} className="small">{a.id} · {a.title} · {a.status} · riesgo {a.risk}</li>)}</ul></>
        ) : null}

        {r.physics.length > 0 ? (
          <><h4>Señales físicas en equipos alcanzables</h4>
            <p className="small muted">Vinculadas por equipo alcanzable, no por hora: las series físicas no tienen hora absoluta.</p>
            <ul className="list">{r.physics.map((p, i) => (
              <li key={i} className="small"><span className={`badge ${sevClass(p.severity)}`}>{SEV_LABEL[p.severity]}</span> {p.invariant} · {p.asset} · {p.samples} muestra(s)</li>
            ))}</ul></>
        ) : null}

        {r.related.length > 0 ? (
          <><h4>Hallazgos relacionados</h4>
            <ul className="list">{r.related.map((f) => (
              <li key={f.id} className="small"><span className={`badge ${sevClass(f.severity)}`}>{SEV_LABEL[f.severity]}</span> {f.title} <span className="muted">({f.engine})</span></li>
            ))}</ul></>
        ) : null}

        {r.steps.length > 0 ? (
          <><h4>Próximos pasos</h4>
            <ul className="list">{r.steps.map((s, i) => (
              <li key={i} className="small"><strong>{STEP[s.kind] ?? s.kind}:</strong> {s.text}
                {s.command ? <pre className="code">{s.command}</pre> : null}</li>
            ))}</ul></>
        ) : null}

        <h4>Línea de tiempo</h4>
        <ul className="list">{r.timeline.map((t, i) => (
          <li key={i} className="small"><span className="muted">{utc(t.ts)}</span> · {KIND[t.kind] ?? t.kind} · {t.text}</li>
        ))}</ul>

        {r.notes.length > 0 ? (
          <><h4>Notas</h4>
            <ul className="list">{r.notes.map((n, i) => <li key={i} className="small">{n.by} · {utc(n.ts)}: {n.text}</li>)}</ul></>
        ) : null}
        {r.captures.length > 0 ? <p className="small muted">Evidencia: {r.captures.join(", ")}</p> : null}
        {user && user.perms.includes("incident.work") ? <Work r={r} user={user} onChanged={onChanged} /> : null}
      </details>
    </li>
  );
}

export function Incidents({ results, user, onChanged }: { results: Results; user: SessionUser | null; onChanged: () => void }) {
  const engine = results.engines["incidents"];
  const a = engine?.incidents;
  if (!engine || !a) {
    return (
      <Card title="Incidentes">
        <Empty>No hay incidentes: no hay alertas de detección para agrupar. Cargá capturas con <code>python -m atalaya import capture</code> y volvé a cargar.</Empty>
      </Card>
    );
  }
  const s = a.summary;
  const open = a.incidents.filter((r) => r.state !== "closed");
  const closed = a.incidents.filter((r) => r.state === "closed");
  return (
    <>
      <div className="stats">
        <Stat label="Incidentes" value={s.incidents} note={`de ${s.alerts} alerta(s) agrupadas`} />
        <Stat label="Sin atender" value={s.new + s.reopened} note={`${s.reopened} reabierto(s)`} />
        <Stat label="En curso" value={s.investigating + s.contained} note={`${s.investigating} en investigación, ${s.contained} contenidos`} />
        <Stat label="Registro de auditoría" value={a.audit.ok ? "íntegro" : "alterado"} note={`${a.audit.events} eventos encadenados`} />
      </div>

      <Card title="Abiertos" wide hint="Las alertas se agrupan cuando comparten un equipo y están separadas por menos de lo que marca la política.">
        {open.length === 0 ? <Empty>No hay incidentes abiertos.</Empty> : <ul className="list">{open.map((r) => <Row key={r.id} r={r} user={user} onChanged={onChanged} />)}</ul>}
      </Card>

      <Card title="Cerrados" wide>
        {closed.length === 0 ? <Empty>Todavía no se cerró ninguno.</Empty> : <ul className="list">{closed.map((r) => <Row key={r.id} r={r} user={user} onChanged={onChanged} />)}</ul>}
      </Card>

      <Card title="Equipo y política" hint={user ? "El equipo sale del archivo de incidentes. Quien actúa es la persona con sesión iniciada (ingreso con segundo factor)." : "El equipo sale del archivo de incidentes. Sin cuentas en el servidor, quien actúa se declara y no se autentica."}>
        <dl className="kv">
          <dt>Separación</dt><dd>{a.policy.gap_minutes} min entre alertas del mismo equipo</dd>
          <dt>Cierre de altos</dt><dd>{a.policy.close_high_needs_lead ? "requiere un responsable (lead)" : "cualquier analista"}</dd>
          {a.people.map((p) => <><dt key={`k${p.id}`}>{p.id}</dt><dd key={`v${p.id}`}>{p.name}{p.org ? ` · ${p.org}` : ""} · {p.roles.join(", ")}</dd></>)}
        </dl>
      </Card>

      <Card title="Registro de auditoría" hint="Detecta cambios parciales; no una reescritura completa del archivo: conviene anotar el último hash en otro lugar.">
        <p>{a.audit.ok ? "La cadena verifica correctamente." : "La cadena NO verifica:"}</p>
        {a.audit.problems.length > 0 ? <ul className="list">{a.audit.problems.map((p, i) => <li key={i} className="small">{p}</li>)}</ul> : null}
        <p className="small muted">Último hash:</p>
        <pre className="code">{a.audit.head}</pre>
        <p className="small muted">Referencia de tiempo: {utc(a.as_of)}.</p>
      </Card>
    </>
  );
}
