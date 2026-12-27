import { authFetch } from '../lib/authFetch';
import type {
  Phase6CommandCenterSummary,
  Phase6DomainIntelligence,
  Phase6EvaluationScorecard,
  Phase6ForecastEvaluation,
  Phase6GroundedResearchPacket,
  Phase6VersionedScenario,
} from '../phase6/phase6Types';

export async function fetchPhase6DomainIntelligence(
  districtId: string
): Promise<Phase6DomainIntelligence> {
  const res = await fetch(`/api/v1/phase6/domains/${encodeURIComponent(districtId)}`);
  const body = (await res.json().catch(() => ({}))) as {
    intelligence?: Phase6DomainIntelligence;
    error?: string;
  };
  if (!res.ok || !body.intelligence) {
    throw new Error(body.error ?? `Domain intelligence failed (HTTP ${res.status})`);
  }
  return body.intelligence;
}

export async function fetchPhase6CommandCenter(): Promise<Phase6CommandCenterSummary> {
  const res = await fetch('/api/v1/phase6/command-center');
  const body = (await res.json().catch(() => ({}))) as {
    commandCenter?: Phase6CommandCenterSummary;
    error?: string;
  };
  if (!res.ok || !body.commandCenter) {
    throw new Error(body.error ?? `Command Center request failed (HTTP ${res.status})`);
  }
  return body.commandCenter;
}

export async function fetchPhase6Scorecard(): Promise<Phase6EvaluationScorecard> {
  const res = await fetch('/api/v1/phase6/scorecard');
  const body = (await res.json().catch(() => ({}))) as {
    scorecard?: Phase6EvaluationScorecard;
    error?: string;
  };
  if (!res.ok || !body.scorecard) {
    throw new Error(body.error ?? `Scorecard request failed (HTTP ${res.status})`);
  }
  return body.scorecard;
}

export async function fetchPhase6Forecast(districtId: string): Promise<Phase6ForecastEvaluation> {
  const res = await fetch(`/api/v1/phase6/forecast/${encodeURIComponent(districtId)}`);
  const body = (await res.json().catch(() => ({}))) as {
    evaluation?: Phase6ForecastEvaluation;
    error?: string;
  };
  if (!res.ok || !body.evaluation) {
    throw new Error(body.error ?? `Forecast request failed (HTTP ${res.status})`);
  }
  return body.evaluation;
}

export async function runPhase6PolicySimulation(input: {
  districtId: string;
  policyLever: string;
  capexShockPct: number;
  horizonYears: number;
  leverElasticity?: number;
  rationale?: string;
}): Promise<Phase6VersionedScenario> {
  const res = await authFetch('/api/v1/phase6/simulate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const body = (await res.json().catch(() => ({}))) as {
    scenario?: Phase6VersionedScenario;
    error?: string;
  };
  if (!res.ok || !body.scenario) {
    throw new Error(body.error ?? `Simulation failed (HTTP ${res.status})`);
  }
  return body.scenario;
}

export async function runPhase6ResearchPacket(query: string): Promise<Phase6GroundedResearchPacket> {
  const res = await authFetch('/api/v1/phase6/research-packet', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  const body = (await res.json().catch(() => ({}))) as {
    packet?: Phase6GroundedResearchPacket;
    error?: string;
  };
  if (!res.ok || !body.packet) {
    throw new Error(body.error ?? `Research query failed (HTTP ${res.status})`);
  }
  return body.packet;
}
