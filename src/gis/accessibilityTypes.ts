import type { IndicatorClassification } from '../types/economic';

export type InfrastructureCategory =
  | 'ports'
  | 'airports'
  | 'industrial-hubs'
  | 'sezs'
  | 'agricultural-markets'
  | 'market-yards'
  | 'economic-centres'
  | 'livestock-facilities';

export type DistanceMethod =
  | 'straight-line-haversine'
  | 'network-shortest-path'
  | 'travel-time';

export interface InfrastructureFacility {
  id: string;
  name: string;
  category: InfrastructureCategory;
  lat: number;
  lng: number;
  districtId?: string;
  classification: IndicatorClassification;
  sourceRef: string;
}

export interface NetworkNode {
  id: string;
  lat: number;
  lng: number;
  label?: string;
}

export interface NetworkEdge {
  id: string;
  sourceId: string;
  targetId: string;
  lengthKm: number;
  travelTimeMinutes?: number;
  roadOrRailClass: 'highway' | 'state-road' | 'rail' | 'connector';
  directed?: boolean;
}

export interface NetworkGraphValidation {
  valid: boolean;
  nodeCount: number;
  edgeCount: number;
  duplicateNodeIds: string[];
  duplicateEdgeIds: string[];
  invalidCoordinateNodeIds: string[];
  invalidEdgeIds: string[];
  isolatedNodeIds: string[];
  connectedComponents: string[][];
  isConnected: boolean;
  hasCompleteTravelTimes: boolean;
  errors: string[];
}

export interface ShortestPathResult {
  reachable: boolean;
  sourceId: string;
  targetId: string;
  costMode: 'distance' | 'travel-time';
  totalDistanceKm: number | null;
  totalTravelTimeMinutes: number | null;
  pathNodeIds: string[];
  pathEdgeIds: string[];
  methodLabel: string;
  reason?: string;
}

export interface ServiceAreaSummary {
  thresholdKm: number;
  method: 'straight-line-haversine' | 'network-shortest-path';
  totalLocations: number;
  coveredLocations: number;
  coveragePct: number;
  coveredLocationIds: string[];
  facilityCountsByLocation: Record<string, number>;
  note: string;
}

export interface AccessibilityCategoryMetric {
  category: InfrastructureCategory;
  available: boolean;
  nearestFacilityId: string | null;
  nearestFacilityName: string | null;
  distanceKm: number | null;
  distanceMethod: DistanceMethod;
  normalizedScore: number | null;
  weightApplied: number;
}

export interface DistrictAccessibilityResult {
  districtId: string;
  districtName: string;
  scoreStatus: 'provisional' | 'unavailable';
  accessibilityIndex: number | null;
  rank: number | null;
  categoryMetrics: AccessibilityCategoryMetric[];
  missingCategories: InfrastructureCategory[];
  methodLabel: string;
  provenanceNote: string;
}

export interface AccessibilityDiagnosticsReport {
  networkRoutingAvailable: boolean;
  travelTimeAvailable: boolean;
  availableCategories: InfrastructureCategory[];
  missingCategories: InfrastructureCategory[];
  facilityCountsByCategory: Record<InfrastructureCategory, number>;
  warnings: string[];
}

export interface AccessibilityAnalysisReport {
  generatedAtUtc: string;
  distanceMethod: DistanceMethod;
  weightAssumptionsNote: string;
  appliedWeights: Partial<Record<InfrastructureCategory, number>>;
  maxThresholdKm: number;
  diagnostics: AccessibilityDiagnosticsReport;
  districts: DistrictAccessibilityResult[];
}
