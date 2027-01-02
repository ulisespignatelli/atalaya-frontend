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

export interface PhysicsInvariant {
  id: string;
  title: string;
  severity: Severity;
  asset: string;
  type: string;
  signals: string[];
  description: string;
  episodes: number;
  samples: number;
  peak: number;
}

export interface PhysicsSegment {
  source: string;
  start: number;
  end: number;
  detected: boolean;
  ttd_s: number | null;
  by: string[];
}

export interface PhysicsEvaluation {
  label: string;
  attacks: number;
  detected: number;
  mean_ttd_s: number | null;
  episodes: number;
  false_episodes: number;
  precision: number | null;
  recall: number | null;
  segments: PhysicsSegment[];
}

export interface PhysicsExtra {
  rows: number;
  files: string[];
  total_alerts: number;
  suppressed: number;
  evaluation: PhysicsEvaluation | null;
  invariants: PhysicsInvariant[];
}

export interface CoverageDetector {
  id: string;
  kind: string;
  title: string;
}

export interface CoverageSuggestion {
  technique: string;
  text: string;
  rule: Record<string, unknown> | null;
}

export interface CoverageAsset {
  id: string;
  type: string;
  kind: string;
  zone: string;
  observed: boolean;
  impact_mw: number | null;
  expected: string[];
  covered: Record<string, CoverageDetector[]>;
  unverified: Record<string, CoverageDetector[]>;
  gaps: string[];
  exposed: boolean;
  exposed_from: string[];
  coverage_pct: number;
  priority: number;
  suggestions: CoverageSuggestion[];
}

export interface CoverageTechnique {
  name: string;
  es: string;
  weight: number;
  via: string;
}

export interface CoverageExtra {
  impact_source: string;
  summary: { assets: number; expected: number; covered: number; pct: number; rules: number; invariants: number; blind: string[]; untagged: string[] };
  techniques: Record<string, CoverageTechnique>;
  assets: CoverageAsset[];
}

export type AccessStatus = "pending" | "approved" | "denied" | "expired" | "revoked" | "completed";
export interface AccessSession {
  id: string; start: number | null; end: number | null; status: string; source_ip: string;
  commands: number | null; recorded: boolean; alerts: number; alert_severity: Severity | null;
}
export interface AccessRequest {
  id: string; requester: string; requester_name: string; org: string; kind: string; target: string; zone: string;
  critical: boolean; method: string; reason: string; work_order: string; start: number; end: number;
  status: AccessStatus; required: number; approvals: { by: string; ts: number }[]; denial: string;
  problems: string[]; session: AccessSession | null;
}
export interface AccessPerson { id: string; name: string; org: string; kind: string; roles: string[]; expires: number | null; requests: number }
export interface AccessExtra {
  summary: { people: number; requests: number; pending: number; approved: number; completed: number; denied: number; expired: number;
    revoked: number; sessions: number; active: number; third_party_sessions: number; findings: number };
  as_of: number | null;
  audit: { ok: boolean; events: number; head: string; problems: string[] };
  policy: { max_minutes: number; min_approvals: number; critical_approvals: number; broker_zone: string; methods: string[]; grace_minutes: number };
  people: AccessPerson[];
  requests: AccessRequest[];
}

export type ActionStatus = "recommended" | "pending" | "approved" | "rejected" | "expired" | "executed" | "rolled_back" | "done_manual";
export type ActionRisk = "low" | "medium" | "high" | "unknown";
export type AutonomyLevel = "observe" | "recommend" | "approve" | "automatic";
export interface ActionRow {
  id: string; type: string; title: string; reason: string; proposer: string; created: number; expires: number;
  status: ActionStatus; level: AutonomyLevel; critical: boolean; zones: string[]; risk: ActionRisk; measured: boolean;
  lost: string[]; degraded: string[]; cuts: number; cut_flows: string[]; required: number;
  approvals: { by: string; ts: number }[]; rejection: string;
  executed: { by: string; ts: number; mode: string; changes: number } | null;
  rolled_back: string; note: string; problems: string[];
}
export interface ActionSuggestion {
  flow: string; finding: string; finding_severity: Severity; title: string; risk: ActionRisk; measured: boolean;
  lost: string[]; degraded: string[]; zones: string[]; level: AutonomyLevel;
}
export interface ActionsExtra {
  summary: { people: number; actions: number; recommended: number; pending: number; approved: number; executed: number;
    rolled_back: number; rejected: number; expired: number; done_manual: number; findings: number };
  as_of: number | null;
  audit: { ok: boolean; events: number; head: string; problems: string[] };
  policy: { mode: string; frozen: boolean; autonomy: { default: AutonomyLevel; zones: Record<string, AutonomyLevel> };
    min_approvals: number; critical_approvals: number; critical_zones: string[]; expire_minutes: number; max_per_hour: number };
  people: { id: string; name: string; org: string; roles: string[] }[];
  actions: ActionRow[];
  suggestions: ActionSuggestion[];
}

export interface SessionUser { user: string; name: string; roles: string[]; perms: string[]; must_change: boolean; expires: number }
export interface AdminUser { id: string; name: string; roles: string[]; disabled: boolean; must_change: boolean; created: number; locked_until: number; recovery_left: number }
export interface AuditRow { seq: number; ts: number; actor: string; action: string; target: string; detail: string; ip: string; hash: string }
export interface AuditData { rows: AuditRow[]; verify: { events: number; head: string; ok: boolean; problems: string[] } }

export type RiskLevel = "low" | "moderate" | "high" | "critical";
export interface RiskDriver { id: string; engine: string; severity: Severity; title: string; points: number }
export interface RiskExtra {
  index: number; level: RiskLevel; level_es: string; raw: number;
  weakest_link: { component: string; name: string; floor: number; applies: boolean };
  components: { id: string; name: string; value: number; weight: number; points: number; drivers: RiskDriver[] }[];
  zones: Record<string, number>;
  assets: { id: string; zone: string; type: string; points: number; impact_mw: number | null }[];
  plan: { id: string; engine: string; title: string; severity: Severity; gain: number; index_after: number }[];
  cost: { mw: number; hours: number; per_mwh: number; currency: string; amount: number; scenario: string } | null;
  trend: { previous: number | null; delta: number | null; series: { ts: number; index: number; label: string }[] };
  open_incidents: number;
  summary: { index: number; level: RiskLevel; snapshots: number; findings: number };
}

export type IncidentState = "new" | "investigating" | "contained" | "closed" | "reopened";
export interface IncidentRow {
  id: string; severity: Severity; start: number; end: number; alerts: number; events: number;
  actors: string[]; targets: string[]; zones: string[];
  rules: { id: string; count: number }[];
  techniques: { id: string; name: string; tactic: string; tactic_es: string; rules: string[] }[];
  impact: { unserved_mw: number; unserved_pct: number; severity: Severity; collapsed: boolean; basis: string; reach: string[] } | null;
  sessions: { id: string; request: string; requester: string; target: string; start: number; end: number | null; status: string; source_ip: string }[];
  actions: { id: string; title: string; status: string; risk: string }[];
  physics: { invariant: string; severity: Severity; asset: string; samples: number }[];
  related: { engine: string; id: string; severity: Severity; title: string }[];
  steps: { kind: string; text: string; command: string }[];
  timeline: { ts: number; kind: string; severity: Severity; text: string }[];
  captures: string[];
  state: IncidentState; state_es: string; assignee: string | null;
  notes: { by: string; ts: number; text: string }[];
  closed: { by: string; ts: number; text: string; resolution: string } | null;
  ack_minutes: number | null; close_minutes: number | null;
}
export interface IncidentsExtra {
  summary: { incidents: number; new: number; investigating: number; contained: number; closed: number; reopened: number;
    alerts: number; people: number; findings: number };
  as_of: number | null;
  audit: { ok: boolean; events: number; head: string; problems: string[] };
  policy: { gap_minutes: number; close_high_needs_lead: boolean };
  people: { id: string; name: string; org: string; roles: string[] }[];
  incidents: IncidentRow[];
}

export interface Engine {
  title: string;
  findings: Finding[];
  consequence?: ConsequenceExtra;
  isolation?: IsolationExtra;
  detection?: DetectionExtra;
  physics?: PhysicsExtra;
  coverage?: CoverageExtra;
  access?: AccessExtra;
  actions?: ActionsExtra;
  incidents?: IncidentsExtra;
  risk?: RiskExtra;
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
