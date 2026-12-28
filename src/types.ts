export type Severity = "high" | "medium" | "low" | "info";
export const SEVERITIES: Severity[] = ["high", "medium", "low", "info"];

export interface Finding {
  id: string;
  severity: Severity;
  title: string;
  detail: string;
  assets: string[];
  flows: string[];
  refs: string[];
}

export interface ConsequenceScenario {
  id: string;
  kind: string;
  label: string;
  reason: string;
  unserved_mw: number;
  unserved_pct: number;
  collapsed: boolean;
  new_overloads: string[];
  voltage_violations: string[];
  severity: Severity;
  assets: string[];
  trips: string[];
}

export interface ConsequenceExtra {
  grid: string;
  base_mw: number;
  scenarios: ConsequenceScenario[];
}

export type FunctionStatus = "ok" | "degradada" | "perdida";

export interface IsolationScenario {
  id: string;
  kind: string;
  label: string;
  cut_flows: number;
  counts: Record<FunctionStatus, number>;
  status: Record<string, { status: FunctionStatus; reasons: string[] }>;
}

export interface RecoveryItem {
  id: string;
  name: string;
  minutes: number;
  finish: number;
  rto: number | null;
  met: boolean | null;
  chain: string[];
}

export interface IsolationExtra {
  functions: Record<string, { name: string; criticality: string }>;
  scenarios: IsolationScenario[];
  recovery: RecoveryItem[];
  cycle: string[];
}

export interface DetectionRule {
  id: string;
  title: string;
  severity: Severity;
  description: string;
  alerts: number;
  events: number;
  hosts: number;
}

export interface DetectionExtra {
  events: number;
  captures: string[];
  total_alerts: number;
  suppressed: number;
  rules: DetectionRule[];
}

export interface Engine {
  title: string;
  findings: Finding[];
  consequence?: ConsequenceExtra;
  isolation?: IsolationExtra;
  detection?: DetectionExtra;
}

export interface Results {
  model_name: string;
  summary: { zones: number; assets: number; flows: number; findings: Record<Severity, number> };
  engines: Record<string, Engine>;
}

export interface Zone { id: string; name: string; purdue: string; cidrs: string[] }
export interface Asset { id: string; zone: string | null; type: string; ip: string; level: number | null; sources: string[] }
export interface Flow {
  id: string; src: string; dst: string; protocol: string; port: number | null;
  declared: boolean; observed: boolean; answered: boolean; state_changing: number;
}
export interface Conduit { id: string; from: string; to: string; protocol: string; port: number | null; purpose: string }

export interface Plant {
  zones: Zone[];
  assets: Asset[];
  flows: Flow[];
  conduits: Conduit[];
  problems: string[];
}

export interface Runbook { label: string; markdown: string }
