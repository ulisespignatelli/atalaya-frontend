// La API es de confianza limitada: lo que viene del modelo puede salir de capturas o archivos ajenos.
// Cada respuesta se valida y se normaliza antes de llegar a la interfaz, y todo texto se muestra como
// texto (React lo escapa); no se usa HTML en línea en ningún lado.
import type {
  AdminUser, AuditData, SessionUser, ActionRow, ActionsExtra, ActionSuggestion, AutonomyLevel, AccessExtra, AccessPerson, AccessRequest, AccessSession, AccessStatus, Asset, ConsequenceExtra, Conduit, CoverageAsset, CoverageDetector, CoverageExtra, DetectionExtra, Engine, RiskDriver, RiskExtra, RiskLevel, IncidentRow, IncidentsExtra, IncidentState, PhysicsEvaluation, PhysicsExtra, Finding, Flow, IsolationExtra, Plant, Results, Runbook,
  Severity, Zone, FunctionStatus,
} from "./types";
import { SEVERITIES } from "./types";

export class ShapeError extends Error {}

type Rec = Record<string, unknown>;

const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const fail = (what: string): never => { throw new ShapeError(`respuesta inesperada de la API: ${what}`); };

const str = (v: unknown, what: string, fallback?: string): string => {
  if (typeof v === "string") return v;
  if (v === undefined || v === null) { if (fallback !== undefined) return fallback; }
  return fail(what);
};
const num = (v: unknown, what: string): number => (typeof v === "number" && Number.isFinite(v) ? v : fail(what));
const optNum = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const bool = (v: unknown, what: string): boolean => (typeof v === "boolean" ? v : fail(what));
const arr = (v: unknown, what: string): unknown[] => (Array.isArray(v) ? v : fail(what));
const rec = (v: unknown, what: string): Rec => (isRec(v) ? v : fail(what));
const strs = (v: unknown, what: string): string[] => arr(v ?? [], what).map((x, i) => str(x, `${what}[${i}]`));
const sev = (v: unknown, what: string): Severity =>
  (SEVERITIES as unknown[]).includes(v) ? (v as Severity) : fail(what);

function finding(v: unknown): Finding {
  const r = rec(v, "hallazgo");
  return {
    id: str(r.id, "hallazgo.id"), severity: sev(r.severity, "hallazgo.severity"),
    title: str(r.title, "hallazgo.title"), detail: str(r.detail, "hallazgo.detail", ""),
    assets: strs(r.assets, "hallazgo.assets"), flows: strs(r.flows, "hallazgo.flows"),
    refs: strs(r.refs, "hallazgo.refs"),
  };
}

function consequence(v: unknown): ConsequenceExtra {
  const r = rec(v, "consecuencias");
  return {
    grid: str(r.grid, "consecuencias.grid", ""), base_mw: num(r.base_mw, "consecuencias.base_mw"),
    scenarios: arr(r.scenarios, "consecuencias.scenarios").map((s) => {
      const x = rec(s, "escenario");
      return {
        id: str(x.id, "escenario.id"), kind: str(x.kind, "escenario.kind", ""),
        label: str(x.label, "escenario.label"), reason: str(x.reason, "escenario.reason", ""),
        unserved_mw: num(x.unserved_mw, "escenario.unserved_mw"),
        unserved_pct: num(x.unserved_pct, "escenario.unserved_pct"),
        collapsed: bool(x.collapsed, "escenario.collapsed"),
        new_overloads: strs(x.new_overloads, "escenario.new_overloads"),
        voltage_violations: strs(x.voltage_violations, "escenario.voltage_violations"),
        severity: sev(x.severity, "escenario.severity"),
        assets: strs(x.assets, "escenario.assets"), trips: strs(x.trips, "escenario.trips"),
      };
    }),
  };
}

const STATUSES: FunctionStatus[] = ["ok", "degradada", "perdida"];
const status = (v: unknown): FunctionStatus =>
  (STATUSES as unknown[]).includes(v) ? (v as FunctionStatus) : fail("estado de función");

function isolation(v: unknown): IsolationExtra {
  const r = rec(v, "aislamiento");
  const functions: IsolationExtra["functions"] = {};
  for (const [k, f] of Object.entries(rec(r.functions, "aislamiento.functions"))) {
    const x = rec(f, "función");
    functions[k] = { name: str(x.name, "función.name"), criticality: str(x.criticality, "función.criticality", "") };
  }
  return {
    functions,
    scenarios: arr(r.scenarios, "aislamiento.scenarios").map((s) => {
      const x = rec(s, "escenario de aislamiento");
      const c = rec(x.counts, "counts");
      const st: IsolationExtra["scenarios"][number]["status"] = {};
      for (const [k, e] of Object.entries(rec(x.status, "status"))) {
        const y = rec(e, "estado");
        st[k] = { status: status(y.status), reasons: strs(y.reasons, "motivos") };
      }
      return {
        id: str(x.id, "id"), kind: str(x.kind, "kind", ""), label: str(x.label, "label"),
        cut_flows: num(x.cut_flows, "cut_flows"),
        counts: { ok: num(c.ok, "ok"), degradada: num(c.degradada, "degradada"), perdida: num(c.perdida, "perdida") },
        status: st,
      };
    }),
    recovery: arr(r.recovery ?? [], "recovery").map((s) => {
      const x = rec(s, "recuperación");
      return {
        id: str(x.id, "id"), name: str(x.name, "name"), minutes: num(x.minutes, "minutes"),
        finish: num(x.finish, "finish"), rto: optNum(x.rto),
        met: typeof x.met === "boolean" ? x.met : null, chain: strs(x.chain, "chain"),
      };
    }),
    cycle: strs(r.cycle, "cycle"),
  };
}

function detection(v: unknown): DetectionExtra {
  const r = rec(v, "detección");
  return {
    events: num(r.events, "detección.events"),
    captures: strs(r.captures, "detección.captures"),
    total_alerts: num(r.total_alerts, "detección.total_alerts"),
    suppressed: num(r.suppressed ?? 0, "detección.suppressed"),
    rules: arr(r.rules, "detección.rules").map((x) => {
      const y = rec(x, "regla");
      return {
        id: str(y.id, "regla.id"), title: str(y.title, "regla.title"), severity: sev(y.severity, "regla.severity"),
        description: str(y.description, "regla.description", ""), alerts: num(y.alerts, "regla.alerts"),
        events: num(y.events, "regla.events"), hosts: num(y.hosts, "regla.hosts"),
      };
    }),
  };
}

function physicsEvaluation(v: unknown): PhysicsEvaluation | null {
  if (v === undefined || v === null) return null;
  const e = rec(v, "evaluación");
  return {
    label: str(e.label, "evaluación.label", ""), attacks: num(e.attacks, "evaluación.attacks"),
    detected: num(e.detected, "evaluación.detected"), mean_ttd_s: optNum(e.mean_ttd_s),
    episodes: num(e.episodes, "evaluación.episodes"), false_episodes: num(e.false_episodes, "evaluación.false_episodes"),
    precision: optNum(e.precision), recall: optNum(e.recall),
    segments: arr(e.segments ?? [], "evaluación.segments").map((x) => {
      const g = rec(x, "segmento");
      return { source: str(g.source, "segmento.source", ""), start: num(g.start, "segmento.start"),
        end: num(g.end, "segmento.end"), detected: bool(g.detected, "segmento.detected"),
        ttd_s: optNum(g.ttd_s), by: strs(g.by, "segmento.by") };
    }),
  };
}

function physics(v: unknown): PhysicsExtra {
  const r = rec(v, "proceso físico");
  return {
    rows: num(r.rows, "proceso.rows"), files: strs(r.files, "proceso.files"),
    total_alerts: num(r.total_alerts, "proceso.total_alerts"), suppressed: num(r.suppressed ?? 0, "proceso.suppressed"),
    evaluation: physicsEvaluation(r.evaluation),
    invariants: arr(r.invariants, "proceso.invariants").map((x) => {
      const y = rec(x, "invariante");
      return {
        id: str(y.id, "invariante.id"), title: str(y.title, "invariante.title"), severity: sev(y.severity, "invariante.severity"),
        asset: str(y.asset, "invariante.asset", ""), type: str(y.type, "invariante.type"), signals: strs(y.signals, "invariante.signals"),
        description: str(y.description, "invariante.description", ""), episodes: num(y.episodes, "invariante.episodes"),
        samples: num(y.samples, "invariante.samples"), peak: num(y.peak, "invariante.peak"),
      };
    }),
  };
}

function detectors(v: unknown, what: string): Record<string, CoverageDetector[]> {
  const out: Record<string, CoverageDetector[]> = {};
  for (const [tid, list] of Object.entries(rec(v ?? {}, what))) {
    out[tid] = arr(list, `${what}.${tid}`).map((x) => {
      const d = rec(x, `${what}.${tid}[]`);
      return { id: str(d.id, "detector.id"), kind: str(d.kind, "detector.kind"), title: str(d.title, "detector.title", "") };
    });
  }
  return out;
}

function coverageAsset(v: unknown): CoverageAsset {
  const x = rec(v, "equipo");
  return {
    id: str(x.id, "equipo.id"), type: str(x.type, "equipo.type", ""), kind: str(x.kind, "equipo.kind", ""),
    zone: str(x.zone, "equipo.zone", ""), observed: bool(x.observed, "equipo.observed"), impact_mw: optNum(x.impact_mw),
    expected: strs(x.expected, "equipo.expected"), covered: detectors(x.covered, "equipo.covered"),
    unverified: detectors(x.unverified, "equipo.unverified"), gaps: strs(x.gaps, "equipo.gaps"),
    exposed: bool(x.exposed, "equipo.exposed"), exposed_from: strs(x.exposed_from, "equipo.exposed_from"),
    coverage_pct: num(x.coverage_pct, "equipo.coverage_pct"), priority: num(x.priority, "equipo.priority"),
    suggestions: arr(x.suggestions ?? [], "equipo.suggestions").map((y) => {
      const g = rec(y, "sugerencia");
      return { technique: str(g.technique, "sugerencia.technique"), text: str(g.text, "sugerencia.text"),
        rule: g.rule === null || g.rule === undefined ? null : rec(g.rule, "sugerencia.rule") };
    }),
  };
}

function coverage(v: unknown): CoverageExtra {
  const r = rec(v, "cobertura");
  const s = rec(r.summary, "cobertura.summary");
  const techniques: CoverageExtra["techniques"] = {};
  for (const [tid, t] of Object.entries(rec(r.techniques, "cobertura.techniques"))) {
    const y = rec(t, "técnica");
    techniques[tid] = { name: str(y.name, "técnica.name"), es: str(y.es, "técnica.es"), weight: num(y.weight, "técnica.weight"), via: str(y.via, "técnica.via") };
  }
  return {
    impact_source: str(r.impact_source, "cobertura.impact_source", "none"),
    summary: { assets: num(s.assets, "summary.assets"), expected: num(s.expected, "summary.expected"), covered: num(s.covered, "summary.covered"),
      pct: num(s.pct, "summary.pct"), rules: num(s.rules, "summary.rules"), invariants: num(s.invariants, "summary.invariants"),
      blind: strs(s.blind, "summary.blind"), untagged: strs(s.untagged, "summary.untagged") },
    techniques,
    assets: arr(r.assets, "cobertura.assets").map(coverageAsset),
  };
}

const ACCESS_STATUS: string[] = ["pending", "approved", "denied", "expired", "revoked", "completed"];
const optSev = (v: unknown, what: string): Severity | null => (v === null || v === undefined || v === "" ? null : sev(v, what));

function accessSession(v: unknown): AccessSession {
  const x = rec(v, "sesión");
  return { id: str(x.id, "sesión.id"), start: optNum(x.start), end: optNum(x.end), status: str(x.status, "sesión.status"),
    source_ip: str(x.source_ip, "sesión.source_ip", ""), commands: optNum(x.commands), recorded: bool(x.recorded, "sesión.recorded"),
    alerts: num(x.alerts, "sesión.alerts"), alert_severity: optSev(x.alert_severity, "sesión.alert_severity") };
}

function accessRequest(v: unknown): AccessRequest {
  const x = rec(v, "solicitud");
  const status = str(x.status, "solicitud.status");
  if (!ACCESS_STATUS.includes(status)) fail("solicitud.status");
  return {
    id: str(x.id, "solicitud.id"), requester: str(x.requester, "solicitud.requester"), requester_name: str(x.requester_name, "solicitud.requester_name", ""),
    org: str(x.org, "solicitud.org", ""), kind: str(x.kind, "solicitud.kind", ""), target: str(x.target, "solicitud.target"),
    zone: str(x.zone, "solicitud.zone", ""), critical: bool(x.critical, "solicitud.critical"), method: str(x.method, "solicitud.method"),
    reason: str(x.reason, "solicitud.reason", ""), work_order: str(x.work_order, "solicitud.work_order", ""),
    start: num(x.start, "solicitud.start"), end: num(x.end, "solicitud.end"), status: status as AccessStatus,
    required: num(x.required, "solicitud.required"),
    approvals: arr(x.approvals ?? [], "solicitud.approvals").map((a) => { const y = rec(a, "aprobación"); return { by: str(y.by, "aprobación.by"), ts: num(y.ts, "aprobación.ts") }; }),
    denial: str(x.denial, "solicitud.denial", ""), problems: strs(x.problems, "solicitud.problems"),
    session: x.session === null || x.session === undefined ? null : accessSession(x.session),
  };
}

function accessPerson(v: unknown): AccessPerson {
  const x = rec(v, "persona");
  return { id: str(x.id, "persona.id"), name: str(x.name, "persona.name", ""), org: str(x.org, "persona.org", ""), kind: str(x.kind, "persona.kind", ""),
    roles: strs(x.roles, "persona.roles"), expires: optNum(x.expires), requests: num(x.requests, "persona.requests") };
}

function access(v: unknown): AccessExtra {
  const r = rec(v, "acceso");
  const s = rec(r.summary, "acceso.summary");
  const a = rec(r.audit, "acceso.audit");
  const p = rec(r.policy, "acceso.policy");
  const n = (k: string) => num(s[k], `acceso.summary.${k}`);
  return {
    summary: { people: n("people"), requests: n("requests"), pending: n("pending"), approved: n("approved"), completed: n("completed"),
      denied: n("denied"), expired: n("expired"), revoked: n("revoked"), sessions: n("sessions"), active: n("active"),
      third_party_sessions: n("third_party_sessions"), findings: n("findings") },
    as_of: optNum(r.as_of),
    audit: { ok: bool(a.ok, "audit.ok"), events: num(a.events, "audit.events"), head: str(a.head, "audit.head"), problems: strs(a.problems, "audit.problems") },
    policy: { max_minutes: num(p.max_minutes, "policy.max_minutes"), min_approvals: num(p.min_approvals, "policy.min_approvals"),
      critical_approvals: num(p.critical_approvals, "policy.critical_approvals"), broker_zone: str(p.broker_zone, "policy.broker_zone", ""),
      methods: strs(p.methods, "policy.methods"), grace_minutes: num(p.grace_minutes, "policy.grace_minutes") },
    people: arr(r.people ?? [], "acceso.people").map(accessPerson),
    requests: arr(r.requests ?? [], "acceso.requests").map(accessRequest),
  };
}

const ACTION_STATUS: string[] = ["recommended", "pending", "approved", "rejected", "expired", "executed", "rolled_back", "done_manual"];
const RISKS: string[] = ["low", "medium", "high", "unknown"];
const LEVELS: string[] = ["observe", "recommend", "approve", "automatic"];
const oneOf = <T extends string>(v: unknown, set: string[], what: string): T => (typeof v === "string" && set.includes(v) ? (v as T) : fail(what));

function actionRow(v: unknown): ActionRow {
  const x = rec(v, "acción");
  const ex = x.executed === null || x.executed === undefined ? null : rec(x.executed, "acción.executed");
  return {
    id: str(x.id, "acción.id"), type: str(x.type, "acción.type"), title: str(x.title, "acción.title", ""), reason: str(x.reason, "acción.reason", ""),
    proposer: str(x.proposer, "acción.proposer"), created: num(x.created, "acción.created"), expires: num(x.expires, "acción.expires"),
    status: oneOf(x.status, ACTION_STATUS, "acción.status"), level: oneOf<AutonomyLevel>(x.level, LEVELS, "acción.level"),
    critical: bool(x.critical, "acción.critical"), zones: strs(x.zones, "acción.zones"), risk: oneOf(x.risk, RISKS, "acción.risk"),
    measured: bool(x.measured, "acción.measured"), lost: strs(x.lost, "acción.lost"), degraded: strs(x.degraded, "acción.degraded"),
    cuts: num(x.cuts, "acción.cuts"), cut_flows: strs(x.cut_flows, "acción.cut_flows"), required: num(x.required, "acción.required"),
    approvals: arr(x.approvals ?? [], "acción.approvals").map((a) => { const y = rec(a, "aprobación"); return { by: str(y.by, "aprobación.by"), ts: num(y.ts, "aprobación.ts") }; }),
    rejection: str(x.rejection, "acción.rejection", ""),
    executed: ex === null ? null : { by: str(ex.by, "executed.by"), ts: num(ex.ts, "executed.ts"), mode: str(ex.mode, "executed.mode"), changes: num(ex.changes, "executed.changes") },
    rolled_back: str(x.rolled_back, "acción.rolled_back", ""), note: str(x.note, "acción.note", ""), problems: strs(x.problems, "acción.problems"),
  };
}

function actionSuggestion(v: unknown): ActionSuggestion {
  const x = rec(v, "sugerencia");
  return { flow: str(x.flow, "sugerencia.flow"), finding: str(x.finding, "sugerencia.finding"), finding_severity: sev(x.finding_severity, "sugerencia.severity"),
    title: str(x.title, "sugerencia.title", ""), risk: oneOf(x.risk, RISKS, "sugerencia.risk"), measured: bool(x.measured, "sugerencia.measured"),
    lost: strs(x.lost, "sugerencia.lost"), degraded: strs(x.degraded, "sugerencia.degraded"), zones: strs(x.zones, "sugerencia.zones"),
    level: oneOf<AutonomyLevel>(x.level, LEVELS, "sugerencia.level") };
}

function actionsExtra(v: unknown): ActionsExtra {
  const r = rec(v, "acciones");
  const s = rec(r.summary, "acciones.summary");
  const a = rec(r.audit, "acciones.audit");
  const p = rec(r.policy, "acciones.policy");
  const au = rec(p.autonomy, "policy.autonomy");
  const zones: Record<string, AutonomyLevel> = {};
  for (const [z, l] of Object.entries(rec(au.zones ?? {}, "policy.autonomy.zones"))) zones[z] = oneOf<AutonomyLevel>(l, LEVELS, "policy.autonomy.zones");
  const n = (k: string) => num(s[k], `acciones.summary.${k}`);
  return {
    summary: { people: n("people"), actions: n("actions"), recommended: n("recommended"), pending: n("pending"), approved: n("approved"),
      executed: n("executed"), rolled_back: n("rolled_back"), rejected: n("rejected"), expired: n("expired"), done_manual: n("done_manual"), findings: n("findings") },
    as_of: optNum(r.as_of),
    audit: { ok: bool(a.ok, "audit.ok"), events: num(a.events, "audit.events"), head: str(a.head, "audit.head"), problems: strs(a.problems, "audit.problems") },
    policy: { mode: str(p.mode, "policy.mode"), frozen: bool(p.frozen, "policy.frozen"),
      autonomy: { default: oneOf<AutonomyLevel>(au.default, LEVELS, "policy.autonomy.default"), zones },
      min_approvals: num(p.min_approvals, "policy.min_approvals"), critical_approvals: num(p.critical_approvals, "policy.critical_approvals"),
      critical_zones: strs(p.critical_zones, "policy.critical_zones"), expire_minutes: num(p.expire_minutes, "policy.expire_minutes"),
      max_per_hour: num(p.max_per_hour, "policy.max_per_hour") },
    people: arr(r.people ?? [], "acciones.people").map((q) => { const y = rec(q, "persona"); return { id: str(y.id, "persona.id"), name: str(y.name, "persona.name", ""), org: str(y.org, "persona.org", ""), roles: strs(y.roles, "persona.roles") }; }),
    actions: arr(r.actions ?? [], "acciones.actions").map(actionRow),
    suggestions: arr(r.suggestions ?? [], "acciones.suggestions").map(actionSuggestion),
  };
}

const INC_STATES: string[] = ["new", "investigating", "contained", "closed", "reopened"];
const optStr = (v: unknown, what: string): string | null => (v === null || v === undefined ? null : str(v, what));

function incidentRow(v: unknown): IncidentRow {
  const x = rec(v, "incidente");
  const imp = x.impact === null || x.impact === undefined ? null : rec(x.impact, "incidente.impact");
  const cl = x.closed === null || x.closed === undefined ? null : rec(x.closed, "incidente.closed");
  const list = (k: string) => arr(x[k] ?? [], `incidente.${k}`);
  return {
    id: str(x.id, "incidente.id"), severity: sev(x.severity, "incidente.severity"),
    start: num(x.start, "incidente.start"), end: num(x.end, "incidente.end"), alerts: num(x.alerts, "incidente.alerts"), events: num(x.events, "incidente.events"),
    actors: strs(x.actors, "incidente.actors"), targets: strs(x.targets, "incidente.targets"), zones: strs(x.zones, "incidente.zones"),
    rules: list("rules").map((q) => { const y = rec(q, "regla"); return { id: str(y.id, "regla.id"), count: num(y.count, "regla.count") }; }),
    techniques: list("techniques").map((q) => {
      const y = rec(q, "técnica");
      return { id: str(y.id, "técnica.id"), name: str(y.name, "técnica.name"), tactic: str(y.tactic, "técnica.tactic"),
        tactic_es: str(y.tactic_es, "técnica.tactic_es"), rules: strs(y.rules, "técnica.rules") };
    }),
    impact: imp === null ? null : {
      unserved_mw: num(imp.unserved_mw, "impact.unserved_mw"), unserved_pct: num(imp.unserved_pct, "impact.unserved_pct"),
      severity: sev(imp.severity, "impact.severity"), collapsed: bool(imp.collapsed, "impact.collapsed"),
      basis: str(imp.basis, "impact.basis", ""), reach: strs(imp.reach, "impact.reach"),
    },
    sessions: list("sessions").map((q) => {
      const y = rec(q, "sesión");
      return { id: str(y.id, "sesión.id"), request: str(y.request, "sesión.request", ""), requester: str(y.requester, "sesión.requester", ""),
        target: str(y.target, "sesión.target", ""), start: num(y.start, "sesión.start"), end: optNum(y.end),
        status: str(y.status, "sesión.status", ""), source_ip: str(y.source_ip, "sesión.source_ip", "") };
    }),
    actions: list("actions").map((q) => { const y = rec(q, "acción"); return { id: str(y.id, "acción.id"), title: str(y.title, "acción.title", ""), status: str(y.status, "acción.status", ""), risk: str(y.risk, "acción.risk", "") }; }),
    physics: list("physics").map((q) => { const y = rec(q, "física"); return { invariant: str(y.invariant, "física.invariant"), severity: sev(y.severity, "física.severity"), asset: str(y.asset, "física.asset", ""), samples: num(y.samples, "física.samples") }; }),
    related: list("related").map((q) => { const y = rec(q, "relacionado"); return { engine: str(y.engine, "relacionado.engine"), id: str(y.id, "relacionado.id"), severity: sev(y.severity, "relacionado.severity"), title: str(y.title, "relacionado.title", "") }; }),
    steps: list("steps").map((q) => { const y = rec(q, "paso"); return { kind: str(y.kind, "paso.kind"), text: str(y.text, "paso.text"), command: str(y.command, "paso.command", "") }; }),
    timeline: list("timeline").map((q) => { const y = rec(q, "línea"); return { ts: num(y.ts, "línea.ts"), kind: str(y.kind, "línea.kind"), severity: sev(y.severity, "línea.severity"), text: str(y.text, "línea.text", "") }; }),
    captures: strs(x.captures, "incidente.captures"),
    state: oneOf<IncidentState>(x.state, INC_STATES, "incidente.state"), state_es: str(x.state_es, "incidente.state_es", ""),
    assignee: optStr(x.assignee, "incidente.assignee"),
    notes: list("notes").map((q) => { const y = rec(q, "nota"); return { by: str(y.by, "nota.by"), ts: num(y.ts, "nota.ts"), text: str(y.text, "nota.text", "") }; }),
    closed: cl === null ? null : { by: str(cl.by, "closed.by"), ts: num(cl.ts, "closed.ts"), text: str(cl.text, "closed.text", ""), resolution: str(cl.resolution, "closed.resolution") },
    ack_minutes: optNum(x.ack_minutes), close_minutes: optNum(x.close_minutes),
  };
}

function incidentsExtra(v: unknown): IncidentsExtra {
  const r = rec(v, "incidentes");
  const s = rec(r.summary, "incidentes.summary");
  const a = rec(r.audit, "incidentes.audit");
  const p = rec(r.policy, "incidentes.policy");
  const n = (k: string) => num(s[k], `incidentes.summary.${k}`);
  return {
    summary: { incidents: n("incidents"), new: n("new"), investigating: n("investigating"), contained: n("contained"), closed: n("closed"),
      reopened: n("reopened"), alerts: n("alerts"), people: n("people"), findings: n("findings") },
    as_of: optNum(r.as_of),
    audit: { ok: bool(a.ok, "audit.ok"), events: num(a.events, "audit.events"), head: str(a.head, "audit.head"), problems: strs(a.problems, "audit.problems") },
    policy: { gap_minutes: num(p.gap_minutes, "policy.gap_minutes"), close_high_needs_lead: bool(p.close_high_needs_lead, "policy.close_high_needs_lead") },
    people: arr(r.people ?? [], "incidentes.people").map((q) => { const y = rec(q, "persona"); return { id: str(y.id, "persona.id"), name: str(y.name, "persona.name", ""), org: str(y.org, "persona.org", ""), roles: strs(y.roles, "persona.roles") }; }),
    incidents: arr(r.incidents ?? [], "incidentes.incidents").map(incidentRow),
  };
}

const RISK_LEVELS: string[] = ["low", "moderate", "high", "critical"];
const score100 = (v: unknown, what: string): number => { const x = num(v, what); return x >= 0 && x <= 100 ? x : fail(what); };

function riskDriver(v: unknown): RiskDriver {
  const y = rec(v, "impulsor");
  return { id: str(y.id, "impulsor.id"), engine: str(y.engine, "impulsor.engine", ""), severity: sev(y.severity, "impulsor.severity"),
    title: str(y.title, "impulsor.title", ""), points: num(y.points, "impulsor.points") };
}

function riskExtra(v: unknown): RiskExtra {
  const r = rec(v, "riesgo");
  const w = rec(r.weakest_link, "riesgo.weakest_link");
  const t = rec(r.trend, "riesgo.trend");
  const s = rec(r.summary, "riesgo.summary");
  const c = r.cost === null || r.cost === undefined ? null : rec(r.cost, "riesgo.cost");
  const zones: Record<string, number> = {};
  for (const [z, val] of Object.entries(rec(r.zones ?? {}, "riesgo.zones"))) zones[z] = score100(val, "riesgo.zones");
  return {
    index: score100(r.index, "riesgo.index"), level: oneOf<RiskLevel>(r.level, RISK_LEVELS, "riesgo.level"), level_es: str(r.level_es, "riesgo.level_es", ""),
    raw: score100(r.raw, "riesgo.raw"),
    weakest_link: { component: str(w.component, "weakest.component"), name: str(w.name, "weakest.name", ""), floor: num(w.floor, "weakest.floor"), applies: bool(w.applies, "weakest.applies") },
    components: arr(r.components, "riesgo.components").map((q) => {
      const y = rec(q, "componente");
      return { id: str(y.id, "componente.id"), name: str(y.name, "componente.name", ""), value: score100(y.value, "componente.value"),
        weight: num(y.weight, "componente.weight"), points: num(y.points, "componente.points"), drivers: arr(y.drivers ?? [], "componente.drivers").map(riskDriver) };
    }),
    zones,
    assets: arr(r.assets ?? [], "riesgo.assets").map((q) => { const y = rec(q, "equipo"); return { id: str(y.id, "equipo.id"), zone: str(y.zone, "equipo.zone", ""), type: str(y.type, "equipo.type", ""), points: num(y.points, "equipo.points"), impact_mw: optNum(y.impact_mw) }; }),
    plan: arr(r.plan ?? [], "riesgo.plan").map((q) => {
      const y = rec(q, "paso");
      return { id: str(y.id, "paso.id"), engine: str(y.engine, "paso.engine", ""), title: str(y.title, "paso.title", ""), severity: sev(y.severity, "paso.severity"),
        gain: num(y.gain, "paso.gain"), index_after: score100(y.index_after, "paso.index_after") };
    }),
    cost: c === null ? null : { mw: num(c.mw, "cost.mw"), hours: num(c.hours, "cost.hours"), per_mwh: num(c.per_mwh, "cost.per_mwh"),
      currency: str(c.currency, "cost.currency", ""), amount: num(c.amount, "cost.amount"), scenario: str(c.scenario, "cost.scenario", "") },
    trend: { previous: optNum(t.previous), delta: optNum(t.delta),
      series: arr(t.series ?? [], "trend.series").map((q) => { const y = rec(q, "foto"); return { ts: num(y.ts, "foto.ts"), index: score100(y.index, "foto.index"), label: str(y.label, "foto.label", "") }; }) },
    open_incidents: num(r.open_incidents, "riesgo.open_incidents"),
    summary: { index: score100(s.index, "summary.index"), level: oneOf<RiskLevel>(s.level, RISK_LEVELS, "summary.level"), snapshots: num(s.snapshots, "summary.snapshots"), findings: num(s.findings, "summary.findings") },
  };
}

export const parseHealth = (v: unknown): { auth: boolean } => {
  const r = rec(v, "health");
  return { auth: bool(r.auth ?? false, "health.auth") };
};
export const parseChallenge = (v: unknown): string => str(rec(v, "login").challenge, "login.challenge");

export function parseSessionUser(v: unknown): SessionUser {
  const r = rec(v, "sesión");
  return { user: str(r.user, "sesión.user"), name: str(r.name, "sesión.name", ""), roles: strs(r.roles, "sesión.roles"), perms: strs(r.perms, "sesión.perms"),
    must_change: bool(r.must_change, "sesión.must_change"), expires: num(r.expires, "sesión.expires") };
}
export function parseMfa(v: unknown): { token: string; user: SessionUser } {
  const r = rec(v, "mfa");
  const token = str(r.token, "mfa.token");
  if (token.length < 20 || token.length > 200) fail("mfa.token");
  return { token, user: parseSessionUser(r.user) };
}
export function parseUsers(v: unknown): AdminUser[] {
  return arr(rec(v, "usuarios").users, "usuarios.users").map((q) => {
    const y = rec(q, "usuario");
    return { id: str(y.id, "usuario.id"), name: str(y.name, "usuario.name", ""), roles: strs(y.roles, "usuario.roles"), disabled: bool(y.disabled, "usuario.disabled"),
      must_change: bool(y.must_change, "usuario.must_change"), created: num(y.created, "usuario.created"), locked_until: num(y.locked_until, "usuario.locked_until"),
      recovery_left: num(y.recovery_left, "usuario.recovery_left") };
  });
}
export function parseAudit(v: unknown): AuditData {
  const r = rec(v, "auditoría");
  const ver = rec(r.verify, "auditoría.verify");
  return {
    rows: arr(r.rows, "auditoría.rows").map((q) => {
      const y = rec(q, "evento");
      return { seq: num(y.seq, "evento.seq"), ts: num(y.ts, "evento.ts"), actor: str(y.actor, "evento.actor", ""), action: str(y.action, "evento.action", ""),
        target: str(y.target, "evento.target", ""), detail: str(y.detail, "evento.detail", ""), ip: str(y.ip, "evento.ip", ""), hash: str(y.hash, "evento.hash", "") };
    }),
    verify: { events: num(ver.events, "verify.events"), head: str(ver.head, "verify.head", ""), ok: bool(ver.ok, "verify.ok"), problems: strs(ver.problems, "verify.problems") },
  };
}

export function parseResults(v: unknown): Results {
  const r = rec(v, "resultados");
  const s = rec(r.summary, "summary");
  const f = rec(s.findings, "summary.findings");
  const engines: Record<string, Engine> = {};
  for (const [name, e] of Object.entries(rec(r.engines, "engines"))) {
    const x = rec(e, `motor ${name}`);
    const engine: Engine = {
      title: str(x.title, "motor.title", name),
      findings: arr(x.findings, "motor.findings").map(finding),
    };
    if (x.extra !== undefined && x.extra !== null) {
      const kind = rec(x.extra, "extra").kind;
      if (kind === "consequence") engine.consequence = consequence(x.extra);
      else if (kind === "isolation") engine.isolation = isolation(x.extra);
      else if (kind === "detection") engine.detection = detection(x.extra);
      else if (kind === "physics") engine.physics = physics(x.extra);
      else if (kind === "coverage") engine.coverage = coverage(x.extra);
      else if (kind === "access") engine.access = access(x.extra);
      else if (kind === "actions") engine.actions = actionsExtra(x.extra);
      else if (kind === "incidents") engine.incidents = incidentsExtra(x.extra);
      else if (kind === "risk") engine.risk = riskExtra(x.extra);
    }
    engines[name] = engine;
  }
  return {
    model_name: str(r.model_name, "model_name", ""),
    summary: {
      zones: num(s.zones, "zones"), assets: num(s.assets, "assets"), flows: num(s.flows, "flows"),
      findings: { high: num(f.high, "high"), medium: num(f.medium, "medium"), low: num(f.low, "low"), info: num(f.info, "info") },
    },
    engines,
  };
}

export function parsePlant(v: unknown): Plant {
  const root = rec(v, "planta");
  const p = rec(root.plant, "planta.plant");
  const zones: Zone[] = arr(p.zones, "zones").map((z) => {
    const x = rec(z, "zona");
    return { id: str(x.id, "zona.id"), name: str(x.name, "zona.name", ""), purdue: str(x.purdue, "zona.purdue", ""), cidrs: strs(x.cidrs, "zona.cidrs") };
  });
  const assets: Asset[] = arr(p.assets, "assets").map((a) => {
    const x = rec(a, "activo");
    return {
      id: str(x.id, "activo.id"), zone: typeof x.zone === "string" ? x.zone : null,
      type: str(x.type, "activo.type", ""), ip: str(x.ip, "activo.ip", ""), level: optNum(x.level),
      sources: strs(x.sources, "activo.sources"),
    };
  });
  const flows: Flow[] = arr(p.flows, "flows").map((a) => {
    const x = rec(a, "flujo");
    return {
      id: str(x.id, "flujo.id"), src: str(x.src, "flujo.src"), dst: str(x.dst, "flujo.dst"),
      protocol: str(x.protocol, "flujo.protocol", ""), port: optNum(x.port),
      declared: bool(x.declared, "flujo.declared"), observed: bool(x.observed, "flujo.observed"),
      answered: x.answered === true, state_changing: typeof x.state_changing === "number" ? x.state_changing : 0,
    };
  });
  const conduits: Conduit[] = arr(p.conduits ?? [], "conduits").map((a) => {
    const x = rec(a, "conducto");
    return {
      id: str(x.id, "conducto.id"), from: str(x.from, "conducto.from"), to: str(x.to, "conducto.to"),
      protocol: str(x.protocol, "conducto.protocol", ""), port: optNum(x.port), purpose: str(x.purpose, "conducto.purpose", ""),
    };
  });
  return { zones, assets, flows, conduits, problems: strs(root.problems, "problems") };
}

export function parseRunbook(v: unknown): Runbook {
  const r = rec(v, "runbook");
  return { label: str(r.label, "label"), markdown: str(r.markdown, "markdown") };
}
