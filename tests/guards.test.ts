import { describe, expect, it } from "vitest";
import { ShapeError, parseAudit, parseChallenge, parseHealth, parseMfa, parsePlant, parseResults, parseRunbook, parseSessionUser, parseUsers } from "../src/guards";
import { apiBase } from "../src/api";
import { orderZones, purdueRank, runbookQuery, assetSeverity, minutesLabel } from "../src/format";

const finding = { id: "a", severity: "high", title: "t", detail: "d", assets: ["x"], flows: [], refs: [] };
const results = {
  model_name: "m",
  summary: { zones: 1, assets: 1, flows: 0, findings: { high: 1, medium: 0, low: 0, info: 0 } },
  engines: { drift: { title: "Deriva", findings: [finding] } },
};

describe("parseResults", () => {
  it("acepta una respuesta válida", () => {
    expect(parseResults(results).engines["drift"]?.findings[0]?.severity).toBe("high");
  });
  it("rechaza severidades desconocidas y tipos incorrectos", () => {
    const bad = structuredClone(results) as any;
    bad.engines.drift.findings[0].severity = "critical";
    expect(() => parseResults(bad)).toThrow(ShapeError);
    expect(() => parseResults(null)).toThrow(ShapeError);
    expect(() => parseResults({ ...results, summary: { zones: "1" } })).toThrow(ShapeError);
    const nan = structuredClone(results) as any;
    nan.summary.assets = null;
    expect(() => parseResults(nan)).toThrow(ShapeError);
  });
  it("deja el texto tal cual, sin interpretarlo como HTML", () => {
    const x = structuredClone(results) as any;
    x.engines.drift.findings[0].title = "<img src=x onerror=alert(1)>";
    expect(parseResults(x).engines["drift"]?.findings[0]?.title).toBe("<img src=x onerror=alert(1)>");
  });
});

describe("parseResults con detección", () => {
  const extra = { kind: "detection", events: 10, captures: ["a.pcap"], total_alerts: 1, suppressed: 0,
    rules: [{ id: "r", title: "t", severity: "high", description: "", alerts: 1, events: 3, hosts: 1 }] };
  const withDetection = (e: unknown) => ({ ...results, engines: { detection: { title: "Detección", findings: [], extra: e } } });
  it("acepta el bloque de detección", () => {
    expect(parseResults(withDetection(extra)).engines["detection"]?.detection?.rules[0]?.alerts).toBe(1);
  });
  it("rechaza reglas mal formadas", () => {
    expect(() => parseResults(withDetection({ ...extra, rules: [{ id: "r" }] }))).toThrow(ShapeError);
    expect(() => parseResults(withDetection({ ...extra, events: "10" }))).toThrow(ShapeError);
    expect(() => parseResults(withDetection({ ...extra, rules: [{ ...extra.rules[0], severity: "x" }] }))).toThrow(ShapeError);
  });
});

describe("parseResults con proceso físico", () => {
  const inv = { id: "i", title: "t", severity: "high", asset: "rtu-1", type: "range", signals: ["x"], description: "", episodes: 2, samples: 5, peak: 1.5 };
  const extra = { kind: "physics", rows: 100, files: ["a.csv"], total_alerts: 2, suppressed: 0, evaluation: null, invariants: [inv] };
  const withPhysics = (e: unknown) => ({ ...results, engines: { physics: { title: "Proceso", findings: [], extra: e } } });
  it("acepta el bloque de proceso, con y sin evaluación", () => {
    expect(parseResults(withPhysics(extra)).engines["physics"]?.physics?.invariants[0]?.episodes).toBe(2);
    const ev = { label: "attack", attacks: 5, detected: 5, mean_ttd_s: null, episodes: 7, false_episodes: 0, precision: 0.99, recall: null,
      segments: [{ source: "a.csv", start: 10, end: 20, detected: true, ttd_s: 3, by: ["i"] }] };
    expect(parseResults(withPhysics({ ...extra, evaluation: ev })).engines["physics"]?.physics?.evaluation?.segments.length).toBe(1);
  });
  it("rechaza datos mal formados", () => {
    expect(() => parseResults(withPhysics({ ...extra, rows: "100" }))).toThrow(ShapeError);
    expect(() => parseResults(withPhysics({ ...extra, invariants: [{ ...inv, peak: "x" }] }))).toThrow(ShapeError);
    expect(() => parseResults(withPhysics({ ...extra, invariants: [{ ...inv, severity: "z" }] }))).toThrow(ShapeError);
    expect(() => parseResults(withPhysics({ ...extra, evaluation: { attacks: 1 } }))).toThrow(ShapeError);
  });
});

describe("parseResults con cobertura", () => {
  const asset = { id: "plc-1", type: "PLC", kind: "controller", zone: "CTRL", observed: true, impact_mw: 1.5, expected: ["T0855"],
    covered: { T0855: [{ id: "r", kind: "rule", title: "t" }] }, unverified: {}, gaps: [], exposed: true, exposed_from: ["erp"],
    coverage_pct: 100, priority: 0, suggestions: [{ technique: "T0855", text: "x", rule: null }] };
  const extra = { kind: "coverage", impact_source: "consequence",
    summary: { assets: 1, expected: 1, covered: 1, pct: 100, rules: 1, invariants: 0, blind: [], untagged: [] },
    techniques: { T0855: { name: "Unauthorized Command Message", es: "Orden no autorizada", weight: 3, via: "network" } }, assets: [asset] };
  const withCoverage = (e: unknown) => ({ ...results, engines: { coverage: { title: "Cobertura", findings: [], extra: e } } });
  it("acepta el bloque de cobertura", () => {
    const c = parseResults(withCoverage(extra)).engines["coverage"]?.coverage;
    expect(c?.assets[0]?.covered["T0855"]?.[0]?.id).toBe("r");
    expect(c?.summary.pct).toBe(100);
  });
  it("acepta impacto nulo y esqueleto de regla", () => {
    const a = { ...asset, impact_mw: null, suggestions: [{ technique: "T0855", text: "x", rule: { id: "r" } }] };
    const c = parseResults(withCoverage({ ...extra, assets: [a] })).engines["coverage"]?.coverage;
    expect(c?.assets[0]?.impact_mw).toBeNull();
    expect(c?.assets[0]?.suggestions[0]?.rule).toEqual({ id: "r" });
  });
  it("rechaza datos mal formados", () => {
    expect(() => parseResults(withCoverage({ ...extra, summary: { ...extra.summary, pct: "100" } }))).toThrow(ShapeError);
    expect(() => parseResults(withCoverage({ ...extra, assets: [{ ...asset, observed: "si" }] }))).toThrow(ShapeError);
    expect(() => parseResults(withCoverage({ ...extra, assets: [{ ...asset, covered: { T0855: [5] } }] }))).toThrow(ShapeError);
    expect(() => parseResults(withCoverage({ ...extra, assets: [{ ...asset, suggestions: [{ technique: "T", text: "x", rule: 5 }] }] }))).toThrow(ShapeError);
  });
});

describe("parseResults con acceso remoto", () => {
  const session = { id: "S-0001", start: 1, end: null, status: "active", source_ip: "10.0.0.1", commands: null, recorded: false, alerts: 1, alert_severity: "high" };
  const req = { id: "AR-0001", requester: "a", requester_name: "A", org: "", kind: "internal", target: "plc", zone: "CTRL", critical: true,
    method: "https", reason: "motivo largo", work_order: "", start: 1, end: 2, status: "approved", required: 2,
    approvals: [{ by: "b", ts: 1 }], denial: "", problems: [], session };
  const extra = { kind: "access", as_of: 5,
    summary: { people: 1, requests: 1, pending: 0, approved: 1, completed: 0, denied: 0, expired: 0, revoked: 0, sessions: 1, active: 1, third_party_sessions: 0, findings: 0 },
    audit: { ok: true, events: 3, head: "ab", problems: [] },
    policy: { max_minutes: 240, min_approvals: 1, critical_approvals: 2, broker_zone: "DMZ", methods: ["https"], grace_minutes: 10 },
    people: [{ id: "a", name: "A", org: "", kind: "internal", roles: ["requester"], expires: null, requests: 1 }], requests: [req] };
  const withAccess = (e: unknown) => ({ ...results, engines: { access: { title: "Acceso", findings: [], extra: e } } });
  it("acepta el bloque de acceso", () => {
    const a = parseResults(withAccess(extra)).engines["access"]?.access;
    expect(a?.requests[0]?.session?.alert_severity).toBe("high");
    expect(a?.audit.ok).toBe(true);
  });
  it("acepta solicitudes sin sesión", () => {
    const a = parseResults(withAccess({ ...extra, requests: [{ ...req, session: null }] })).engines["access"]?.access;
    expect(a?.requests[0]?.session).toBeNull();
  });
  it("toma la severidad vacía como ausente", () => {
    const a = parseResults(withAccess({ ...extra, requests: [{ ...req, session: { ...session, alerts: 0, alert_severity: "" } }] })).engines["access"]?.access;
    expect(a?.requests[0]?.session?.alert_severity).toBeNull();
  });
  it("rechaza datos mal formados", () => {
    expect(() => parseResults(withAccess({ ...extra, requests: [{ ...req, status: "otro" }] }))).toThrow(ShapeError);
    expect(() => parseResults(withAccess({ ...extra, requests: [{ ...req, critical: "si" }] }))).toThrow(ShapeError);
    expect(() => parseResults(withAccess({ ...extra, audit: { ...extra.audit, ok: 1 } }))).toThrow(ShapeError);
    expect(() => parseResults(withAccess({ ...extra, requests: [{ ...req, session: { ...session, alert_severity: "x" } }] }))).toThrow(ShapeError);
    expect(() => parseResults(withAccess({ ...extra, people: [5] }))).toThrow(ShapeError);
  });
});

describe("parseResults con acciones", () => {
  const row = { id: "AC-0001", type: "block_flow", title: "Bloquear", reason: "motivo largo", proposer: "a", created: 1, expires: 2, status: "pending",
    level: "approve", critical: true, zones: ["CTRL"], risk: "low", measured: true, lost: [], degraded: [], cuts: 1, cut_flows: ["a>b:1"], required: 2,
    approvals: [{ by: "b", ts: 1 }], rejection: "", executed: null, rolled_back: "", note: "", problems: [] };
  const sugg = { flow: "a>b:1", finding: "seg:x", finding_severity: "high", title: "t", risk: "medium", measured: false, lost: [], degraded: ["f"], zones: ["X"], level: "recommend" };
  const extra = { kind: "actions", as_of: 5,
    summary: { people: 1, actions: 1, recommended: 0, pending: 1, approved: 0, executed: 0, rolled_back: 0, rejected: 0, expired: 0, done_manual: 0, findings: 0 },
    audit: { ok: true, events: 2, head: "ab", problems: [] },
    policy: { mode: "lab", frozen: false, autonomy: { default: "approve", zones: { EMP: "automatic" } }, min_approvals: 1, critical_approvals: 2,
      critical_zones: ["CTRL"], expire_minutes: 60, max_per_hour: 3 },
    people: [{ id: "a", name: "A", org: "", roles: ["requester"] }], actions: [row], suggestions: [sugg] };
  const withActions = (e: unknown) => ({ ...results, engines: { actions: { title: "Acciones", findings: [], extra: e } } });
  it("acepta el bloque de acciones", () => {
    const a = parseResults(withActions(extra)).engines["actions"]?.actions;
    expect(a?.actions[0]?.risk).toBe("low");
    expect(a?.policy.autonomy.zones["EMP"]).toBe("automatic");
    expect(a?.suggestions[0]?.measured).toBe(false);
  });
  it("acepta una acción ejecutada", () => {
    const e = { by: "auto", ts: 3, mode: "lab", changes: 1 };
    const a = parseResults(withActions({ ...extra, actions: [{ ...row, status: "executed", executed: e }] })).engines["actions"]?.actions;
    expect(a?.actions[0]?.executed?.mode).toBe("lab");
  });
  it("rechaza datos mal formados", () => {
    expect(() => parseResults(withActions({ ...extra, actions: [{ ...row, status: "otro" }] }))).toThrow(ShapeError);
    expect(() => parseResults(withActions({ ...extra, actions: [{ ...row, risk: "x" }] }))).toThrow(ShapeError);
    expect(() => parseResults(withActions({ ...extra, actions: [{ ...row, level: "dios" }] }))).toThrow(ShapeError);
    expect(() => parseResults(withActions({ ...extra, actions: [{ ...row, executed: { by: "a" } }] }))).toThrow(ShapeError);
    expect(() => parseResults(withActions({ ...extra, policy: { ...extra.policy, frozen: "no" } }))).toThrow(ShapeError);
    expect(() => parseResults(withActions({ ...extra, policy: { ...extra.policy, autonomy: { default: "approve", zones: { A: "x" } } } }))).toThrow(ShapeError);
    expect(() => parseResults(withActions({ ...extra, suggestions: [{ ...sugg, finding_severity: "z" }] }))).toThrow(ShapeError);
  });
});

describe("parsePlant / parseRunbook", () => {
  it("valida la planta", () => {
    const p = parsePlant({ plant: { zones: [{ id: "Z" }], assets: [{ id: "a", zone: null }], flows: [], conduits: [] }, problems: [] });
    expect(p.assets[0]?.zone).toBeNull();
    expect(() => parsePlant({ plant: { zones: [{}], assets: [], flows: [] }, problems: [] })).toThrow(ShapeError);
    expect(() => parsePlant({ plant: { zones: [], assets: [], flows: [{ id: "f", src: "a", dst: "b", declared: 1, observed: true }] }, problems: [] })).toThrow(ShapeError);
  });
  it("valida el runbook", () => {
    expect(parseRunbook({ label: "L", markdown: "# x" }).label).toBe("L");
    expect(() => parseRunbook({ label: 3 })).toThrow(ShapeError);
  });
});

describe("apiBase", () => {
  it("acepta vacío y URLs simples, rechaza el resto", () => {
    expect(apiBase(undefined)).toBe("");
    expect(apiBase("http://127.0.0.1:8000")).toBe("http://127.0.0.1:8000");
    for (const bad of ["javascript:alert(1)", "http://a/b", "//evil.com", "http://evil.com@x", "ftp://x"]) {
      expect(() => apiBase(bad)).toThrow();
    }
  });
});

describe("format", () => {
  it("ordena las zonas por nivel Purdue", () => {
    const z = (id: string, purdue: string) => ({ id, name: id, purdue, cidrs: [] });
    const ids = orderZones([z("C", "Nivel 2"), z("N", ""), z("S", "Niveles 0-1"), z("D", "Nivel 3.5"), z("E", "Nivel 4")]).map((x) => x.id);
    expect(ids).toEqual(["E", "D", "C", "S", "N"]);
    expect(purdueRank("Niveles 0-1")).toBe(1);
    expect(purdueRank("sin nivel")).toBeNull();
  });
  it("arma la consulta del runbook", () => {
    const s = (id: string, kind: string) => ({ id, kind, label: id, cut_flows: 0, counts: { ok: 0, degradada: 0, perdida: 0 }, status: {} });
    expect(runbookQuery(s("island", "island"))).toEqual({ outside: true });
    expect(runbookQuery(s("zone:DMZ", "zone"))).toEqual({ zone: ["DMZ"] });
    expect(runbookQuery(s("contain:h-1", "contain"))).toEqual({ asset: ["h-1"] });
    expect(runbookQuery(s("otro", "x"))).toBeNull();
  });
  it("calcula la peor severidad por equipo", () => {
    const f = (id: string, severity: any, assets: string[]) => ({ id, severity, title: "", detail: "", assets, flows: [], refs: [] });
    const m = assetSeverity([f("1", "medium", ["a"]), f("2", "high", ["a", "b"]), f("3", "low", ["b"])]);
    expect(m.get("a")).toBe("high");
    expect(m.get("b")).toBe("high");
  });
  it("formatea minutos", () => {
    expect(minutesLabel(45)).toBe("45 min");
    expect(minutesLabel(120)).toBe("2 h");
    expect(minutesLabel(85 + 60)).toBe("2 h 25 min");
  });
});

describe("incidentes", () => {
  const row = { id: "INC-aaaaaaaa", severity: "high", start: 1, end: 2, alerts: 1, events: 1, actors: ["a"], targets: ["b"], zones: ["Z"],
    rules: [{ id: "r", count: 1 }], techniques: [{ id: "T0883", name: "n", tactic: "Initial Access", tactic_es: "Acceso inicial", rules: ["r"] }],
    impact: null, sessions: [{ id: "S-1", request: "AR-1", requester: "x", target: "b", start: 1, end: null, status: "active", source_ip: "" }],
    actions: [], physics: [], related: [], steps: [{ kind: "verify", text: "t", command: "" }],
    timeline: [{ ts: 1, kind: "alert", severity: "medium", text: "t" }], captures: [], state: "new", state_es: "Nuevo",
    assignee: null, notes: [], closed: null, ack_minutes: null, close_minutes: null };
  const extra = { kind: "incidents", as_of: null,
    summary: { incidents: 1, new: 1, investigating: 0, contained: 0, closed: 0, reopened: 0, alerts: 1, people: 0, findings: 1 },
    audit: { ok: true, events: 0, head: "", problems: [] }, policy: { gap_minutes: 30, close_high_needs_lead: true },
    people: [], incidents: [row] };
  const wrap = (e: unknown) => ({ ...results, engines: { incidents: { title: "Incidentes", findings: [], extra: e } } });
  it("acepta el formato del backend, con nulos", () => {
    const i = parseResults(wrap(extra)).engines["incidents"]?.incidents;
    expect(i?.incidents[0]?.assignee).toBeNull();
    expect(i?.incidents[0]?.impact).toBeNull();
    expect(i?.incidents[0]?.sessions[0]?.end).toBeNull();
  });
  it("acepta un incidente cerrado", () => {
    const c = { by: "m", ts: 5, text: "cerrado ok", resolution: "true_positive" };
    const i = parseResults(wrap({ ...extra, incidents: [{ ...row, state: "closed", closed: c, close_minutes: 3 }] })).engines["incidents"]?.incidents;
    expect(i?.incidents[0]?.closed?.resolution).toBe("true_positive");
  });
  it("rechaza estados y severidades desconocidos", () => {
    expect(() => parseResults(wrap({ ...extra, incidents: [{ ...row, state: "otro" }] }))).toThrow(ShapeError);
    expect(() => parseResults(wrap({ ...extra, incidents: [{ ...row, severity: "x" }] }))).toThrow(ShapeError);
    expect(() => parseResults(wrap({ ...extra, incidents: [{ ...row, timeline: [{ ts: "1", kind: "a", severity: "low", text: "" }] }] }))).toThrow(ShapeError);
  });
});

describe("riesgo", () => {
  const comp = (id: string) => ({ id, name: id, value: 40, weight: 0.2, points: 8, drivers: [{ id: "x", engine: "drift", severity: "high", title: "t", points: 10 }] });
  const extra = { kind: "risk", index: 55.5, level: "high", level_es: "Alto", raw: 50,
    weakest_link: { component: "alerts", name: "Alertas", floor: 40, applies: false },
    components: ["exposure", "consequence", "coverage", "posture", "alerts"].map(comp), zones: { SUP: 30 },
    assets: [{ id: "a", zone: "SUP", type: "PLC", points: 10, impact_mw: null }],
    plan: [{ id: "p", engine: "drift", title: "t", severity: "high", gain: 0, index_after: 55 }],
    cost: null, trend: { previous: null, delta: null, series: [] }, open_incidents: 0,
    summary: { index: 55.5, level: "high", snapshots: 0, findings: 0 } };
  const wrap = (e: unknown) => ({ ...results, engines: { risk: { title: "Riesgo", findings: [], extra: e } } });
  it("acepta el formato del backend, con nulos", () => {
    const r = parseResults(wrap(extra)).engines["risk"]?.risk;
    expect(r?.cost).toBeNull();
    expect(r?.trend.delta).toBeNull();
    expect(r?.assets[0]?.impact_mw).toBeNull();
  });
  it("acepta costo y tendencia", () => {
    const e = { ...extra, cost: { mw: 1, hours: 8, per_mwh: 10, currency: "USD", amount: 80, scenario: "x" },
      trend: { previous: 30, delta: 25.5, series: [{ ts: 1, index: 30, label: "a" }] } };
    expect(parseResults(wrap(e)).engines["risk"]?.risk?.trend.series).toHaveLength(1);
  });
  it("rechaza índices fuera de rango y niveles desconocidos", () => {
    expect(() => parseResults(wrap({ ...extra, index: 140 }))).toThrow(ShapeError);
    expect(() => parseResults(wrap({ ...extra, level: "otro" }))).toThrow(ShapeError);
    expect(() => parseResults(wrap({ ...extra, zones: { SUP: -1 } }))).toThrow(ShapeError);
    expect(() => parseResults(wrap({ ...extra, plan: [{ id: "p", engine: "", title: "", severity: "x", gain: 0, index_after: 5 }] }))).toThrow(ShapeError);
  });
});

describe("cuentas", () => {
  const user = { user: "ana", name: "Ana", roles: ["admin"], perms: ["read", "users.admin"], must_change: false, expires: 5 };
  const token = "t".repeat(43);
  it("health sin campo auth se toma como sin cuentas", () => {
    expect(parseHealth({ status: "ok" }).auth).toBe(false);
    expect(parseHealth({ status: "ok", auth: true }).auth).toBe(true);
    expect(() => parseHealth({ auth: "si" })).toThrow(ShapeError);
  });
  it("valida el desafío y el token de sesión", () => {
    expect(parseChallenge({ challenge: "abc", expires: 1 })).toBe("abc");
    expect(() => parseChallenge({})).toThrow(ShapeError);
    expect(parseMfa({ token, user }).user.user).toBe("ana");
    for (const bad of ["", "corto", "t".repeat(500)]) expect(() => parseMfa({ token: bad, user })).toThrow(ShapeError);
    expect(() => parseMfa({ token, user: { ...user, must_change: "no" } })).toThrow(ShapeError);
    expect(() => parseSessionUser({ ...user, perms: "read" })).toThrow(ShapeError);
  });
  it("valida usuarios y auditoría", () => {
    const u = { id: "ana", name: "", roles: ["admin"], disabled: false, must_change: true, created: 1, locked_until: 0, recovery_left: 8 };
    expect(parseUsers({ users: [u] })[0]?.recovery_left).toBe(8);
    expect(() => parseUsers({ users: [{ ...u, disabled: 0 }] })).toThrow(ShapeError);
    expect(() => parseUsers({})).toThrow(ShapeError);
    const row = { seq: 1, ts: 1, actor: "a", action: "x", target: "", detail: "", ip: "", hash: "h" };
    const audit = { rows: [row], verify: { events: 1, head: "h", ok: true, problems: [] } };
    expect(parseAudit(audit).rows).toHaveLength(1);
    expect(() => parseAudit({ ...audit, verify: { ...audit.verify, ok: "si" } })).toThrow(ShapeError);
    expect(() => parseAudit({ ...audit, rows: [{ ...row, seq: "1" }] })).toThrow(ShapeError);
  });
});
