import { describe, expect, it } from "vitest";
import { ShapeError, parsePlant, parseResults, parseRunbook } from "../src/guards";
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
