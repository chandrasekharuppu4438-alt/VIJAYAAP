import type { ComputedDistrictAnalytics } from '../types/economic';
import { AP_DISTRICT_GEO, AP_HUB_LATLNG, haversineKm } from '../data/apGeoJson';

export type FreightMode = 'highway_truck' | 'rail_intermodal' | 'coastal_hybrid';

export type CommodityProfile =
  | 'agri_aqua'
  | 'auto_electronics'
  | 'pharma_chemicals'
  | 'minerals_steel';

export type CorridorScenarioId =
  | 'baseline'
  | 'machilipatnam_upgrade'
  | 'dfc_rail_electrification'
  | 'vizag_port_congestion'
  | 'rayalaseema_expressway';

export interface GatewayPortSpec {
  portId: 'port-vsp' | 'port-kkd' | 'port-mpt' | 'port-kpcl';
  name: string;
  shortName: string;
  hostDistrictId: string;
  capacityMtpa: number;
  baseAttractiveness: number;
  handlingFeeRsPerTonne: number;
  baseDwellHours: number;
  corridorTag: string;
}

export const AP_GATEWAY_PORTS: GatewayPortSpec[] = [
  {
    portId: 'port-vsp',
    name: 'Visakhapatnam Major Port',
    shortName: 'Visakhapatnam',
    hostDistrictId: 'visakhapatnam',
    capacityMtpa: 135,
    baseAttractiveness: 100,
    handlingFeeRsPerTonne: 340,
    baseDwellHours: 18,
    corridorTag: 'VCIC North Gateway',
  },
  {
    portId: 'port-kkd',
    name: 'Kakinada Deepwater Port',
    shortName: 'Kakinada',
    hostDistrictId: 'kakinada',
    capacityMtpa: 48,
    baseAttractiveness: 64,
    handlingFeeRsPerTonne: 310,
    baseDwellHours: 15,
    corridorTag: 'Godavari PCPIR Gateway',
  },
  {
    portId: 'port-mpt',
    name: 'Machilipatnam Port',
    shortName: 'Machilipatnam',
    hostDistrictId: 'krishna',
    capacityMtpa: 36,
    baseAttractiveness: 46,
    handlingFeeRsPerTonne: 295,
    baseDwellHours: 14,
    corridorTag: 'Capital Region Gateway',
  },
  {
    portId: 'port-kpcl',
    name: 'Krishnapatnam Port',
    shortName: 'Krishnapatnam',
    hostDistrictId: 'nellore',
    capacityMtpa: 78,
    baseAttractiveness: 84,
    handlingFeeRsPerTonne: 325,
    baseDwellHours: 16,
    corridorTag: 'CBIC South Gateway',
  },
];

export const VALID_GATEWAY_PORT_IDS = new Set<string>(AP_GATEWAY_PORTS.map((p) => p.portId));

export const FREIGHT_MODE_META: Record<
  FreightMode,
  {
    label: string;
    shortLabel: string;
    rateRsPerTonneKm: number;
    avgSpeedKmh: number;
    co2KgPerTonneKm: number;
    terminalFixedRsPerTonne: number;
    terminalTransferHours: number;
    summary: string;
  }
> = {
  highway_truck: {
    label: 'Highway Express Trucking (NH-16 / SH)',
    shortLabel: 'Highway Truck',
    rateRsPerTonneKm: 3.85,
    avgSpeedKmh: 48,
    co2KgPerTonneKm: 0.088,
    terminalFixedRsPerTonne: 45,
    terminalTransferHours: 1.5,
    summary: 'Fastest door-to-port dispatch for short/medium hauls under 110 km; highest cost & carbon per tonne-km.',
  },
  rail_intermodal: {
    label: 'Dedicated Freight & Container Rail',
    shortLabel: 'Intermodal Rail',
    rateRsPerTonneKm: 1.65,
    avgSpeedKmh: 40,
    co2KgPerTonneKm: 0.025,
    terminalFixedRsPerTonne: 185,
    terminalTransferHours: 5.5,
    summary: 'Optimal cost and Scope-3 decarbonization over hauls above 115 km with ICD rake consolidation.',
  },
  coastal_hybrid: {
    label: 'Road-Feeder + Coastal Short-Sea Hybrid',
    shortLabel: 'Coastal Hybrid',
    rateRsPerTonneKm: 1.95,
    avgSpeedKmh: 34,
    co2KgPerTonneKm: 0.031,
    terminalFixedRsPerTonne: 155,
    terminalTransferHours: 6.5,
    summary: 'Blends road feeder dispatch with coastal short-sea transshipment across AP 974 km maritime corridor.',
  },
};

export const COMMODITY_PROFILE_META: Record<
  CommodityProfile,
  {
    label: string;
    cargoValueRsPerTonne: number;
    costMultiplier: number;
    timeSensitivityFactor: number;
    sectorBias: 'agri' | 'industry' | 'mixed';
  }
> = {
  agri_aqua: {
    label: 'Cold-Chain Agri & Marine Aqua',
    cargoValueRsPerTonne: 135_000,
    costMultiplier: 1.18,
    timeSensitivityFactor: 1.35,
    sectorBias: 'agri',
  },
  auto_electronics: {
    label: 'Auto Components & Electronics',
    cargoValueRsPerTonne: 480_000,
    costMultiplier: 1.12,
    timeSensitivityFactor: 1.25,
    sectorBias: 'industry',
  },
  pharma_chemicals: {
    label: 'Bulk Drugs, Pharma & Chemicals',
    cargoValueRsPerTonne: 620_000,
    costMultiplier: 1.22,
    timeSensitivityFactor: 1.2,
    sectorBias: 'mixed',
  },
  minerals_steel: {
    label: 'Steel, Cement & Bulk Minerals',
    cargoValueRsPerTonne: 52_000,
    costMultiplier: 0.88,
    timeSensitivityFactor: 0.75,
    sectorBias: 'industry',
  },
};

export const CORRIDOR_SCENARIO_META: Record<
  CorridorScenarioId,
  {
    label: string;
    shortLabel: string;
    description: string;
  }
> = {
  baseline: {
    label: 'Current AP Corridor Baseline (2025)',
    shortLabel: 'Baseline',
    description: 'Calibrated NH-16, VCIC, CBIC, and 4-port operational parameters.',
  },
  machilipatnam_upgrade: {
    label: 'Machilipatnam Deepwater Phase-II (+110% Cap)',
    shortLabel: 'Machilipatnam II',
    description: 'Doubles Machilipatnam port capacity to 76 MTPA and cuts Capital Region hinterland friction.',
  },
  dfc_rail_electrification: {
    label: 'Dedicated Freight Rail & ICD Shift',
    shortLabel: 'DFC Rail Shift',
    description: 'Cuts intermodal rail tariff by 24%, boosts average rake speed 22%, and lowers Scope-3 rail CO2 by 18%.',
  },
  vizag_port_congestion: {
    label: 'Visakhapatnam Port Congestion Stress',
    shortLabel: 'Vizag Congestion',
    description: 'Adds +28h berth dwell and halves Visakhapatnam effective pull, shifting North/Godavari cargo southward.',
  },
  rayalaseema_expressway: {
    label: 'Rayalaseema–Krishnapatnam Freight Expressway',
    shortLabel: 'Rayalaseema Exp.',
    description: 'Reduces inland Rayalaseema road circuity by 18% and increases truck corridor speeds by 20%.',
  },
};

export interface LogisticsNetworkInput {
  originDistrictId?: string;
  mode?: FreightMode;
  commodityProfile?: CommodityProfile;
  cargoTonnes?: number;
  distanceFrictionBeta?: number;
  corridorScenario?: CorridorScenarioId;
  disruptedPortIds?: string[];
}

export interface ModeComparisonRow {
  mode: FreightMode;
  modeLabel: string;
  shortLabel: string;
  costPerTonneRs: number;
  totalShipmentCostLakhRs: number;
  transitHours: number;
  co2KgPerTonne: number;
  totalShipmentCo2Tonnes: number;
  logisticsPctOfCargoValue: number;
  costSavingVsHighwayPct: number;
  co2SavingVsHighwayPct: number;
}

export interface PortCatchmentSummary {
  portId: GatewayPortSpec['portId'];
  name: string;
  shortName: string;
  hostDistrictId: string;
  corridorTag: string;
  effectiveCapacityMtpa: number;
  capturedExportGddpCr: number;
  capturedTonnageMtpa: number;
  hinterlandSharePct: number;
  baselineSharePct: number;
  shareShiftBps: number;
  capacityUtilizationPct: number;
  primaryDistrictCount: number;
  avgHauledDistanceKm: number;
  isDisrupted: boolean;
}

export interface DistrictLogisticsRow {
  districtId: string;
  districtName: string;
  region: string;
  primaryPortId: GatewayPortSpec['portId'];
  primaryPortName: string;
  primaryPortSharePct: number;
  portSharesPct: Record<GatewayPortSpec['portId'], number>;
  shortestPathKm: number;
  routeDistrictIds: string[];
  routeDistrictNames: string[];
  transitHours: number;
  costPerTonneRs: number;
  railCostPerTonneRs: number;
  highwayCostPerTonneRs: number;
  co2KgPerTonne: number;
  exportableTonnageMtpa: number;
  annualFreightCostCr: number;
  logisticsCompetitivenessScore: number;
}

export interface LogisticsNetworkResult {
  originDistrictId: string;
  originDistrictName: string;
  mode: FreightMode;
  modeLabel: string;
  commodityProfile: CommodityProfile;
  commodityLabel: string;
  cargoTonnes: number;
  distanceFrictionBeta: number;
  corridorScenario: CorridorScenarioId;
  corridorScenarioLabel: string;
  disruptedPortIds: string[];
  // Origin spotlight KPIs
  optimalPortId: GatewayPortSpec['portId'];
  optimalPortName: string;
  optimalRouteDistanceKm: number;
  optimalRouteHops: number;
  optimalRouteDistrictIds: string[];
  optimalRouteDistrictNames: string[];
  originCostPerTonneRs: number;
  originTotalShipmentCostLakhRs: number;
  originTransitHours: number;
  originCo2KgPerTonne: number;
  originLogisticsPctOfValue: number;
  modeComparisons: ModeComparisonRow[];
  // Statewide aggregates
  stateTotalExportMtpa: number;
  stateAnnualFreightBillCr: number;
  stateAnnualCo2Kt: number;
  stateWeightedAvgCostPerTonneRs: number;
  stateWeightedLogisticsPctOfValue: number;
  railShiftAnnualSavingsCr: number;
  railShiftAnnualCo2SavedKt: number;
  ports: PortCatchmentSummary[];
  districts: DistrictLogisticsRow[];
}

interface WeightedEdge {
  to: string;
  km: number;
}

const EASTERN_GHATS_IDS = new Set(['alluri-sitharama-raju', 'parvathipuram-manyam']);

function buildCorridorGraph(
  analytics: ComputedDistrictAnalytics[],
  scenario: CorridorScenarioId
): Map<string, WeightedEdge[]> {
  const byId = new Map(analytics.map((a) => [a.district.id, a]));
  const adj = new Map<string, WeightedEdge[]>();

  for (const a of analytics) {
    const u = a.district.id;
    const geoU = AP_DISTRICT_GEO[u];
    const edges: WeightedEdge[] = [];
    for (const v of a.district.neighbors) {
      const b = byId.get(v);
      const geoV = AP_DISTRICT_GEO[v];
      if (!b || !geoU || !geoV) continue;

      const straightKm = haversineKm(geoU.latLng[0], geoU.latLng[1], geoV.latLng[0], geoV.latLng[1]);
      let circuity = 1.21;
      if (EASTERN_GHATS_IDS.has(u) || EASTERN_GHATS_IDS.has(v)) {
        circuity = 1.38;
      } else if (a.district.region === 'Rayalaseema' || b.district.region === 'Rayalaseema') {
        circuity = scenario === 'rayalaseema_expressway' ? 1.09 : 1.25;
      } else if (a.district.region === 'Coastal Andhra' && b.district.region === 'Coastal Andhra') {
        circuity = 1.17;
      }

      if (scenario === 'machilipatnam_upgrade' && (u === 'krishna' || v === 'krishna' || u === 'ntr' || v === 'ntr')) {
        circuity *= 0.91;
      }

      edges.push({ to: v, km: Math.max(18, Number((straightKm * circuity).toFixed(1))) });
    }
    adj.set(u, edges);
  }
  return adj;
}

function runDijkstraFromSource(
  sourceId: string,
  adj: Map<string, WeightedEdge[]>
): { dist: Map<string, number>; prev: Map<string, string | null> } {
  const dist = new Map<string, number>();
  const prev = new Map<string, string | null>();
  const visited = new Set<string>();

  for (const node of adj.keys()) {
    dist.set(node, Infinity);
    prev.set(node, null);
  }
  dist.set(sourceId, 0);

  while (visited.size < adj.size) {
    let u: string | null = null;
    let best = Infinity;
    for (const [node, d] of dist.entries()) {
      if (!visited.has(node) && d < best) {
        best = d;
        u = node;
      }
    }
    if (u === null || best === Infinity) break;
    visited.add(u);

    const edges = adj.get(u) ?? [];
    for (const edge of edges) {
      if (visited.has(edge.to)) continue;
      const alt = best + edge.km;
      if (alt < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, alt);
        prev.set(edge.to, u);
      }
    }
  }

  return { dist, prev };
}

function reconstructPath(targetId: string, prev: Map<string, string | null>): string[] {
  const path: string[] = [];
  let cur: string | null = targetId;
  let guard = 0;
  while (cur && guard < 40) {
    path.push(cur);
    cur = prev.get(cur) ?? null;
    guard += 1;
  }
  return path.reverse();
}

function evaluateModeLeg(
  distanceKm: number,
  mode: FreightMode,
  port: GatewayPortSpec,
  commodity: CommodityProfile,
  scenario: CorridorScenarioId,
  isPortDisrupted: boolean
): { costPerTonneRs: number; transitHours: number; co2KgPerTonne: number } {
  const m = FREIGHT_MODE_META[mode];
  const c = COMMODITY_PROFILE_META[commodity];

  let rate = m.rateRsPerTonneKm * c.costMultiplier;
  let speed = m.avgSpeedKmh;
  let co2Rate = m.co2KgPerTonneKm;
  let terminalFee = m.terminalFixedRsPerTonne;
  let terminalHours = m.terminalTransferHours;

  if (scenario === 'dfc_rail_electrification' && mode === 'rail_intermodal') {
    rate *= 0.76;
    speed *= 1.22;
    co2Rate *= 0.82;
    terminalHours *= 0.85;
  }
  if (scenario === 'rayalaseema_expressway' && mode === 'highway_truck') {
    speed *= 1.15;
    rate *= 0.94;
  }

  let dwellHours = port.baseDwellHours;
  let portHandling = port.handlingFeeRsPerTonne;
  if (isPortDisrupted || (scenario === 'vizag_port_congestion' && port.portId === 'port-vsp')) {
    dwellHours += 28;
    portHandling += 195;
  }

  // Coastal hybrid gets a coastal maritime discount for long overland distances (>220 km)
  const effectiveLinehaulCost =
    mode === 'coastal_hybrid' && distanceKm > 200
      ? 200 * rate + (distanceKm - 200) * (rate * 0.62)
      : distanceKm * rate;

  const costPerTonneRs = Number((effectiveLinehaulCost + terminalFee + portHandling).toFixed(0));
  const transitHours = Number((distanceKm / speed + terminalHours + dwellHours).toFixed(1));
  const co2KgPerTonne = Number((distanceKm * co2Rate + 2.4).toFixed(1));

  return { costPerTonneRs, transitHours, co2KgPerTonne };
}

function computePortState(
  port: GatewayPortSpec,
  scenario: CorridorScenarioId,
  disruptedSet: Set<string>
): { effectiveCapacityMtpa: number; effectiveAttractiveness: number; isDisrupted: boolean } {
  let cap = port.capacityMtpa;
  let attr = port.baseAttractiveness;
  const isDisrupted =
    disruptedSet.has(port.portId) || (scenario === 'vizag_port_congestion' && port.portId === 'port-vsp');

  if (scenario === 'machilipatnam_upgrade' && port.portId === 'port-mpt') {
    cap = 76;
    attr = 84;
  }
  if (isDisrupted) {
    cap *= 0.58;
    attr *= 0.44;
  }
  return {
    effectiveCapacityMtpa: Number(cap.toFixed(1)),
    effectiveAttractiveness: attr,
    isDisrupted,
  };
}

function estimateDistrictExportTonnageMtpa(
  item: ComputedDistrictAnalytics,
  commodity: CommodityProfile
): number {
  const bias = COMMODITY_PROFILE_META[commodity].sectorBias;
  const gddp = item.district.gddpCurrentCr;
  const agriFrac = item.district.agricultureSharePct / 100;
  const indFrac = item.district.industrySharePct / 100;
  const svcFrac = item.district.servicesSharePct / 100;

  let exportFactor = 0.24 * indFrac + 0.16 * agriFrac + 0.04 * svcFrac;
  if (bias === 'agri') exportFactor = 0.28 * agriFrac + 0.12 * indFrac + 0.03 * svcFrac;
  if (bias === 'industry') exportFactor = 0.30 * indFrac + 0.10 * agriFrac + 0.04 * svcFrac;

  // Calibrated to AP ~165-195 MTPA total seaborne & industrial hinterland freight volume
  return Number(Math.max(0.8, (gddp * exportFactor) / 1450).toFixed(2));
}

function computeHuffBaselineShares(
  analytics: ComputedDistrictAnalytics[],
  commodity: CommodityProfile,
  beta: number
): Record<GatewayPortSpec['portId'], number> {
  const graph = buildCorridorGraph(analytics, 'baseline');
  const portTrees = new Map<string, Map<string, number>>();
  for (const port of AP_GATEWAY_PORTS) {
    portTrees.set(port.portId, runDijkstraFromSource(port.hostDistrictId, graph).dist);
  }

  const portTonnes: Record<GatewayPortSpec['portId'], number> = {
    'port-vsp': 0,
    'port-kkd': 0,
    'port-mpt': 0,
    'port-kpcl': 0,
  };
  let totalMtpa = 0;

  for (const a of analytics) {
    const tonnage = estimateDistrictExportTonnageMtpa(a, commodity);
    totalMtpa += tonnage;
    const weights: Array<{ portId: GatewayPortSpec['portId']; w: number }> = [];
    let wSum = 0;
    for (const port of AP_GATEWAY_PORTS) {
      const hostKm = portTrees.get(port.portId)?.get(a.district.id) ?? 400;
      const lastMile = computeLastMileKm(port.hostDistrictId, port.portId);
      const effDist = hostKm + lastMile + 28;
      const w = Math.pow(port.baseAttractiveness, 0.85) / Math.pow(effDist, beta);
      weights.push({ portId: port.portId, w });
      wSum += w;
    }
    for (const entry of weights) {
      portTonnes[entry.portId] += tonnage * (entry.w / Math.max(1e-9, wSum));
    }
  }

  return {
    'port-vsp': Number(((portTonnes['port-vsp'] / Math.max(1e-6, totalMtpa)) * 100).toFixed(1)),
    'port-kkd': Number(((portTonnes['port-kkd'] / Math.max(1e-6, totalMtpa)) * 100).toFixed(1)),
    'port-mpt': Number(((portTonnes['port-mpt'] / Math.max(1e-6, totalMtpa)) * 100).toFixed(1)),
    'port-kpcl': Number(((portTonnes['port-kpcl'] / Math.max(1e-6, totalMtpa)) * 100).toFixed(1)),
  };
}

function computeLastMileKm(hostDistrictId: string, portId: string): number {
  const dGeo = AP_DISTRICT_GEO[hostDistrictId];
  const pCoords = AP_HUB_LATLNG[portId];
  if (!dGeo || !pCoords) return 15;
  return Number(Math.max(8, haversineKm(dGeo.latLng[0], dGeo.latLng[1], pCoords[0], pCoords[1]) * 1.18).toFixed(1));
}

export function optimizeLogisticsNetwork(
  analytics: ComputedDistrictAnalytics[],
  rawInput: LogisticsNetworkInput = {}
): LogisticsNetworkResult {
  const mode: FreightMode = rawInput.mode ?? 'rail_intermodal';
  const commodityProfile: CommodityProfile = rawInput.commodityProfile ?? 'auto_electronics';
  const cargoTonnes = Math.max(10, Math.min(50_000, rawInput.cargoTonnes ?? 1_200));
  const distanceFrictionBeta = Number(
    Math.max(1.2, Math.min(2.6, rawInput.distanceFrictionBeta ?? 1.85)).toFixed(2)
  );
  const corridorScenario: CorridorScenarioId = rawInput.corridorScenario ?? 'baseline';
  const disruptedPortIds = Array.from(
    new Set((rawInput.disruptedPortIds ?? []).filter((id) => VALID_GATEWAY_PORT_IDS.has(id)))
  );
  const disruptedSet = new Set(disruptedPortIds);

  const byId = new Map(analytics.map((a) => [a.district.id, a]));
  const originItem =
    (rawInput.originDistrictId ? byId.get(rawInput.originDistrictId) : undefined) ??
    byId.get('tirupati') ??
    analytics[0];

  const graph = buildCorridorGraph(analytics, corridorScenario);

  // Run Dijkstra from each of the 4 gateway ports (shortest-path trees to all 26 districts)
  const portDijkstra = new Map<
    GatewayPortSpec['portId'],
    { dist: Map<string, number>; prev: Map<string, string | null> }
  >();
  for (const port of AP_GATEWAY_PORTS) {
    portDijkstra.set(port.portId, runDijkstraFromSource(port.hostDistrictId, graph));
  }

  const baselinePortShares = computeHuffBaselineShares(analytics, commodityProfile, distanceFrictionBeta);

  const portAccum = new Map<
    GatewayPortSpec['portId'],
    {
      capturedExportGddpCr: number;
      capturedTonnageMtpa: number;
      weightedDistKm: number;
      primaryDistrictCount: number;
    }
  >();
  for (const port of AP_GATEWAY_PORTS) {
    portAccum.set(port.portId, {
      capturedExportGddpCr: 0,
      capturedTonnageMtpa: 0,
      weightedDistKm: 0,
      primaryDistrictCount: 0,
    });
  }

  const portStates = new Map(
    AP_GATEWAY_PORTS.map((p) => [p.portId, computePortState(p, corridorScenario, disruptedSet)])
  );

  const districtRows: DistrictLogisticsRow[] = [];
  let stateTotalExportMtpa = 0;
  let stateAnnualFreightBillCr = 0;
  let stateAnnualCo2Kt = 0;
  let stateRailFreightBillCr = 0;
  let stateHighwayFreightBillCr = 0;
  let stateRailCo2Kt = 0;
  let stateHighwayCo2Kt = 0;

  for (const item of analytics) {
    const distId = item.district.id;
    const tonnageMtpa = estimateDistrictExportTonnageMtpa(item, commodityProfile);
    const exportableGddpCr = item.district.gddpCurrentCr * 0.28;
    stateTotalExportMtpa += tonnageMtpa;

    // Huff gravity probabilities across the 4 ports
    const rawHuff: Array<{ port: GatewayPortSpec; distKm: number; weight: number }> = [];
    let weightSum = 0;

    for (const port of AP_GATEWAY_PORTS) {
      const pState = portStates.get(port.portId)!;
      const tree = portDijkstra.get(port.portId)!;
      const networkKm = tree.dist.get(distId) ?? 420;
      const lastMileKm = computeLastMileKm(port.hostDistrictId, port.portId);
      const totalKm = Number((networkKm + lastMileKm).toFixed(1));
      const effDist = totalKm + 28;
      const w = Math.pow(pState.effectiveAttractiveness, 0.85) / Math.pow(effDist, distanceFrictionBeta);
      rawHuff.push({ port, distKm: totalKm, weight: w });
      weightSum += w;
    }

    const portSharesPct: Record<GatewayPortSpec['portId'], number> = {
      'port-vsp': 0,
      'port-kkd': 0,
      'port-mpt': 0,
      'port-kpcl': 0,
    };

    let bestEntry = rawHuff[0];
    let runningShare = 0;
    rawHuff.forEach((entry, idx) => {
      const share =
        idx === rawHuff.length - 1
          ? Number(Math.max(0, 100 - runningShare).toFixed(1))
          : Number(((entry.weight / Math.max(1e-9, weightSum)) * 100).toFixed(1));
      runningShare += share;
      portSharesPct[entry.port.portId] = share;

      if (entry.weight > bestEntry.weight) {
        bestEntry = entry;
      }

      const frac = entry.weight / Math.max(1e-9, weightSum);
      const acc = portAccum.get(entry.port.portId)!;
      acc.capturedExportGddpCr += exportableGddpCr * frac;
      acc.capturedTonnageMtpa += tonnageMtpa * frac;
      acc.weightedDistKm += entry.distKm * tonnageMtpa * frac;
    });

    const primaryPort = bestEntry.port;
    const primaryState = portStates.get(primaryPort.portId)!;
    portAccum.get(primaryPort.portId)!.primaryDistrictCount += 1;

    // Reconstruct shortest path from district -> primaryPort.hostDistrictId
    // Note: portDijkstra tree is rooted at port.hostDistrictId, so reconstructPath(distId) gives host -> ... -> distId; reversing gives origin -> ... -> host!
    const tree = portDijkstra.get(primaryPort.portId)!;
    const pathFromPort = reconstructPath(distId, tree.prev);
    const routeDistrictIds = [...pathFromPort].reverse();
    const routeDistrictNames = routeDistrictIds.map((id) => byId.get(id)?.district.name ?? id);

    const activeEval = evaluateModeLeg(
      bestEntry.distKm,
      mode,
      primaryPort,
      commodityProfile,
      corridorScenario,
      primaryState.isDisrupted
    );
    const highwayEval = evaluateModeLeg(
      bestEntry.distKm,
      'highway_truck',
      primaryPort,
      commodityProfile,
      corridorScenario,
      primaryState.isDisrupted
    );
    const railEval = evaluateModeLeg(
      bestEntry.distKm,
      'rail_intermodal',
      primaryPort,
      commodityProfile,
      corridorScenario,
      primaryState.isDisrupted
    );

    // 1 MTPA = 1,000,000 tonnes. Cost in INR Cr = (tonnes * Rs/tonne) / 1e7 = tonnageMtpa * costPerTonneRs / 10
    const annualFreightCostCr = Number(((tonnageMtpa * activeEval.costPerTonneRs) / 10).toFixed(1));
    const annualHighwayCostCr = (tonnageMtpa * highwayEval.costPerTonneRs) / 10;
    const annualRailCostCr = (tonnageMtpa * railEval.costPerTonneRs) / 10;

    // CO2 in kt/yr = (tonnageMtpa * 1e6 tonnes * kgCO2/tonne) / 1e6 kg/kt = tonnageMtpa * co2KgPerTonne
    stateAnnualFreightBillCr += annualFreightCostCr;
    stateHighwayFreightBillCr += annualHighwayCostCr;
    stateRailFreightBillCr += annualRailCostCr;
    stateAnnualCo2Kt += tonnageMtpa * activeEval.co2KgPerTonne;
    stateHighwayCo2Kt += tonnageMtpa * highwayEval.co2KgPerTonne;
    stateRailCo2Kt += tonnageMtpa * railEval.co2KgPerTonne;

    const compScore = Number(
      Math.max(
        22,
        Math.min(
          98,
          100 -
            (bestEntry.distKm / 480) * 42 -
            (activeEval.costPerTonneRs / 2400) * 28 +
            (item.accessibilityScore / 100) * 16
        )
      ).toFixed(1)
    );

    districtRows.push({
      districtId: distId,
      districtName: item.district.name,
      region: item.district.region,
      primaryPortId: primaryPort.portId,
      primaryPortName: primaryPort.shortName,
      primaryPortSharePct: portSharesPct[primaryPort.portId],
      portSharesPct,
      shortestPathKm: bestEntry.distKm,
      routeDistrictIds,
      routeDistrictNames,
      transitHours: activeEval.transitHours,
      costPerTonneRs: activeEval.costPerTonneRs,
      railCostPerTonneRs: railEval.costPerTonneRs,
      highwayCostPerTonneRs: highwayEval.costPerTonneRs,
      co2KgPerTonne: activeEval.co2KgPerTonne,
      exportableTonnageMtpa: tonnageMtpa,
      annualFreightCostCr,
      logisticsCompetitivenessScore: compScore,
    });
  }

  districtRows.sort((a, b) => b.logisticsCompetitivenessScore - a.logisticsCompetitivenessScore);

  const originRow =
    districtRows.find((r) => r.districtId === originItem.district.id) ?? districtRows[0];
  const originPort =
    AP_GATEWAY_PORTS.find((p) => p.portId === originRow.primaryPortId) ?? AP_GATEWAY_PORTS[0];
  const originPortState = portStates.get(originPort.portId)!;

  const cargoValRsPerTonne = COMMODITY_PROFILE_META[commodityProfile].cargoValueRsPerTonne;

  // Build 3-mode comparison for origin district to its optimal gateway port
  const highwayOrigin = evaluateModeLeg(
    originRow.shortestPathKm,
    'highway_truck',
    originPort,
    commodityProfile,
    corridorScenario,
    originPortState.isDisrupted
  );

  const modeComparisons: ModeComparisonRow[] = (
    ['highway_truck', 'rail_intermodal', 'coastal_hybrid'] as FreightMode[]
  ).map((m) => {
    const ev = evaluateModeLeg(
      originRow.shortestPathKm,
      m,
      originPort,
      commodityProfile,
      corridorScenario,
      originPortState.isDisrupted
    );
    const costSavingPct = Number(
      (((highwayOrigin.costPerTonneRs - ev.costPerTonneRs) / Math.max(1, highwayOrigin.costPerTonneRs)) * 100).toFixed(1)
    );
    const co2SavingPct = Number(
      (((highwayOrigin.co2KgPerTonne - ev.co2KgPerTonne) / Math.max(1, highwayOrigin.co2KgPerTonne)) * 100).toFixed(1)
    );
    return {
      mode: m,
      modeLabel: FREIGHT_MODE_META[m].label,
      shortLabel: FREIGHT_MODE_META[m].shortLabel,
      costPerTonneRs: ev.costPerTonneRs,
      totalShipmentCostLakhRs: Number(((ev.costPerTonneRs * cargoTonnes) / 100_000).toFixed(2)),
      transitHours: ev.transitHours,
      co2KgPerTonne: ev.co2KgPerTonne,
      totalShipmentCo2Tonnes: Number(((ev.co2KgPerTonne * cargoTonnes) / 1000).toFixed(2)),
      logisticsPctOfCargoValue: Number(((ev.costPerTonneRs / cargoValRsPerTonne) * 100).toFixed(2)),
      costSavingVsHighwayPct: costSavingPct,
      co2SavingVsHighwayPct: co2SavingPct,
    };
  });

  const activeOriginMode = modeComparisons.find((m) => m.mode === mode) ?? modeComparisons[0];

  const ports: PortCatchmentSummary[] = AP_GATEWAY_PORTS.map((port) => {
    const acc = portAccum.get(port.portId)!;
    const pState = portStates.get(port.portId)!;
    const sharePct = Number(
      ((acc.capturedTonnageMtpa / Math.max(1e-6, stateTotalExportMtpa)) * 100).toFixed(1)
    );
    const baseShare = baselinePortShares[port.portId];
    return {
      portId: port.portId,
      name: port.name,
      shortName: port.shortName,
      hostDistrictId: port.hostDistrictId,
      corridorTag: port.corridorTag,
      effectiveCapacityMtpa: pState.effectiveCapacityMtpa,
      capturedExportGddpCr: Number(acc.capturedExportGddpCr.toFixed(0)),
      capturedTonnageMtpa: Number(acc.capturedTonnageMtpa.toFixed(1)),
      hinterlandSharePct: sharePct,
      baselineSharePct: baseShare,
      shareShiftBps: Math.round((sharePct - baseShare) * 100),
      capacityUtilizationPct: Number(
        Math.min(145, (acc.capturedTonnageMtpa / Math.max(1, pState.effectiveCapacityMtpa)) * 100).toFixed(1)
      ),
      primaryDistrictCount: acc.primaryDistrictCount,
      avgHauledDistanceKm: Number(
        (acc.weightedDistKm / Math.max(1e-6, acc.capturedTonnageMtpa)).toFixed(0)
      ),
      isDisrupted: pState.isDisrupted,
    };
  }).sort((a, b) => b.hinterlandSharePct - a.hinterlandSharePct);

  const stateWeightedAvgCostPerTonneRs = Number(
    ((stateAnnualFreightBillCr * 10) / Math.max(1e-6, stateTotalExportMtpa)).toFixed(0)
  );
  const stateWeightedLogisticsPctOfValue = Number(
    ((stateWeightedAvgCostPerTonneRs / cargoValRsPerTonne) * 100).toFixed(2)
  );

  // Realistic 45% highway-to-rail modal shift savings potential
  const railShiftAnnualSavingsCr = Number(
    Math.max(0, (stateHighwayFreightBillCr - stateRailFreightBillCr) * 0.45).toFixed(0)
  );
  const railShiftAnnualCo2SavedKt = Number(
    Math.max(0, (stateHighwayCo2Kt - stateRailCo2Kt) * 0.45).toFixed(0)
  );

  return {
    originDistrictId: originRow.districtId,
    originDistrictName: originRow.districtName,
    mode,
    modeLabel: FREIGHT_MODE_META[mode].label,
    commodityProfile,
    commodityLabel: COMMODITY_PROFILE_META[commodityProfile].label,
    cargoTonnes,
    distanceFrictionBeta,
    corridorScenario,
    corridorScenarioLabel: CORRIDOR_SCENARIO_META[corridorScenario].label,
    disruptedPortIds,
    optimalPortId: originPort.portId,
    optimalPortName: originPort.name,
    optimalRouteDistanceKm: originRow.shortestPathKm,
    optimalRouteHops: Math.max(0, originRow.routeDistrictIds.length - 1),
    optimalRouteDistrictIds: originRow.routeDistrictIds,
    optimalRouteDistrictNames: originRow.routeDistrictNames,
    originCostPerTonneRs: activeOriginMode.costPerTonneRs,
    originTotalShipmentCostLakhRs: activeOriginMode.totalShipmentCostLakhRs,
    originTransitHours: activeOriginMode.transitHours,
    originCo2KgPerTonne: activeOriginMode.co2KgPerTonne,
    originLogisticsPctOfValue: activeOriginMode.logisticsPctOfCargoValue,
    modeComparisons,
    stateTotalExportMtpa: Number(stateTotalExportMtpa.toFixed(1)),
    stateAnnualFreightBillCr: Number(stateAnnualFreightBillCr.toFixed(0)),
    stateAnnualCo2Kt: Number(stateAnnualCo2Kt.toFixed(0)),
    stateWeightedAvgCostPerTonneRs,
    stateWeightedLogisticsPctOfValue,
    railShiftAnnualSavingsCr,
    railShiftAnnualCo2SavedKt,
    ports,
    districts: districtRows,
  };
}

function escapeCsvCell(val: string | number): string {
  const s = String(val);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function logisticsNetworkToCsv(res: LogisticsNetworkResult): string {
  const header = [
    'District',
    'Region',
    'Primary Gateway Port',
    'Huff Share (%)',
    'Shortest Network Distance (km)',
    'Transit Time (hrs)',
    'Active Mode Cost (INR/t)',
    'Highway Cost (INR/t)',
    'Rail Cost (INR/t)',
    'CO2 Intensity (kg/t)',
    'Exportable Volume (MTPA)',
    'Annual Freight Bill (INR Cr)',
    'Logistics Competitiveness (0-100)',
    'Shortest Corridor Route',
  ];

  const rows = res.districts.map((d) => [
    d.districtName,
    d.region,
    d.primaryPortName,
    d.primaryPortSharePct,
    d.shortestPathKm,
    d.transitHours,
    d.costPerTonneRs,
    d.highwayCostPerTonneRs,
    d.railCostPerTonneRs,
    d.co2KgPerTonne,
    d.exportableTonnageMtpa,
    d.annualFreightCostCr,
    d.logisticsCompetitivenessScore,
    d.routeDistrictNames.join(' -> '),
  ]);

  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}
