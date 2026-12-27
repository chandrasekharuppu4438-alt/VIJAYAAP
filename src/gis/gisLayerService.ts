import type { IndicatorClassification } from '../types/economic';
import {
  AdministrativeHierarchyIndex,
  defaultAdministrativeHierarchy,
} from './administrativeHierarchy';
import type { AdministrativeLevel } from './administrativeTypes';
import type { GisIngestionMetadata, GisIngestionReport } from './gisIngestionPipeline';
import {
  GIS_LAYER_REGISTRY,
  type GisLayerAvailability,
  type GisLayerCategory,
  type GisLayerDefinition,
} from './gisLayers';

export interface LayerAvailabilitySummary {
  totalRegistered: number;
  metadataRegistered: number;
  geometryAvailableCount: number;
  availableCount: number;
  pendingValidationCount: number;
  missingCount: number;
  byClassification: Record<IndicatorClassification, number>;
}

export interface LayerCompatibilityResult {
  layerId: string;
  compatible: boolean;
  reason?: string;
}

export class GisLayerRegistryService {
  private readonly layers: GisLayerDefinition[];
  private readonly byId = new Map<string, GisLayerDefinition>();

  constructor(layers: GisLayerDefinition[] = GIS_LAYER_REGISTRY) {
    this.layers = [...layers];
    for (const layer of this.layers) {
      if (this.byId.has(layer.id)) {
        throw new Error(`Duplicate GIS layer id detected: "${layer.id}".`);
      }
      this.byId.set(layer.id, layer);
    }
  }

  public getAllLayers(): GisLayerDefinition[] {
    return [...this.layers];
  }

  public getLayerById(id: string): GisLayerDefinition | undefined {
    return this.byId.get(id);
  }

  public filterByCategory(category: GisLayerCategory): GisLayerDefinition[] {
    return this.layers.filter((l) => l.category === category);
  }

  public filterByAdministrativeLevel(level: AdministrativeLevel | 'hub'): GisLayerDefinition[] {
    return this.layers.filter((l) => l.administrativeLevel === level);
  }

  public filterByProvenance(classification: IndicatorClassification): GisLayerDefinition[] {
    return this.layers.filter((l) => l.dataClassification === classification);
  }

  public filterByAvailability(status: GisLayerAvailability): GisLayerDefinition[] {
    return this.layers.filter((l) => l.availabilityStatus === status);
  }

  public getAvailabilitySummary(): LayerAvailabilitySummary {
    const byClassification: Record<IndicatorClassification, number> = {
      OFFICIAL_VERIFIED: 0,
      OFFICIAL_PENDING_VALIDATION: 0,
      DERIVED_FROM_OFFICIAL: 0,
      ESTIMATED: 0,
      ILLUSTRATIVE: 0,
      MISSING: 0,
    };

    let geometryAvailableCount = 0;
    let availableCount = 0;
    let pendingValidationCount = 0;
    let missingCount = 0;

    for (const l of this.layers) {
      byClassification[l.dataClassification] += 1;
      if (l.geometryAvailable) geometryAvailableCount += 1;
      if (l.availabilityStatus === 'available') availableCount += 1;
      else if (l.availabilityStatus === 'pending_validation') pendingValidationCount += 1;
      else missingCount += 1;
    }

    return {
      totalRegistered: this.layers.length,
      metadataRegistered: this.layers.length,
      geometryAvailableCount,
      availableCount,
      pendingValidationCount,
      missingCount,
      byClassification,
    };
  }

  public validateLayerCompatibility(
    layerId: string,
    hierarchy: AdministrativeHierarchyIndex = defaultAdministrativeHierarchy
  ): LayerCompatibilityResult {
    const layer = this.byId.get(layerId);
    if (!layer) {
      return { layerId, compatible: false, reason: `Layer "${layerId}" not found in registry.` };
    }
    if (!layer.geometryAvailable || layer.availabilityStatus === 'missing') {
      return {
        layerId,
        compatible: false,
        reason: `Layer "${layer.name}" has no available geometry (${layer.dataClassification}).`,
      };
    }
    if (layer.administrativeLevel === 'hub' || layer.administrativeLevel === 'state') {
      return { layerId, compatible: true };
    }
    const matchingUnits = hierarchy.filterByLevel(layer.administrativeLevel);
    if (matchingUnits.length === 0) {
      return {
        layerId,
        compatible: false,
        reason: `No administrative records exist at "${layer.administrativeLevel}" level in hierarchy.`,
      };
    }
    return { layerId, compatible: true };
  }

  public getMissingAndPendingLayers(): {
    missing: GisLayerDefinition[];
    pending: GisLayerDefinition[];
  } {
    return {
      missing: this.layers.filter((l) => l.availabilityStatus === 'missing'),
      pending: this.layers.filter((l) => l.availabilityStatus === 'pending_validation'),
    };
  }

  public applyIngestedDataset(
    report: GisIngestionReport,
    metadata: GisIngestionMetadata
  ): GisLayerDefinition | undefined {
    if (!report.accepted) {
      return undefined;
    }
    const existingIdx = this.layers.findIndex((l) => l.id === report.layerId);
    if (existingIdx === -1) {
      return undefined;
    }
    const current = this.layers[existingIdx];
    const updated: GisLayerDefinition = {
      ...current,
      name: metadata.datasetName || current.name,
      sourceName: metadata.sourceName || current.sourceName,
      sourceUrl: metadata.sourceUrl ?? current.sourceUrl,
      dataClassification: report.resultingClassification,
      validationStatus:
        report.resultingClassification === 'OFFICIAL_VERIFIED' ? 'validated' : 'pending',
      lastUpdatedDate: report.acquiredAtUtc.slice(0, 10),
      crs: metadata.crs,
      availabilityStatus:
        report.resultingClassification === 'OFFICIAL_VERIFIED' ||
        report.resultingClassification === 'DERIVED_FROM_OFFICIAL'
          ? 'available'
          : 'pending_validation',
      geometryAvailable: report.lifecycle.geometryValidated,
      dataVersion: report.dataVersion,
      featureCount: report.featureCount,
      coverageSummary: report.withinAndhraPradeshBounds
        ? `${report.featureCount} features within AP bounds`
        : `${report.featureCount} features (bbox extends outside AP)`,
      sha256: report.sha256,
      ingestionLifecycle: report.lifecycle,
      knownLimitations:
        metadata.limitations ||
        (report.warnings.length > 0 ? report.warnings.join(' ') : current.knownLimitations),
    };
    this.layers[existingIdx] = updated;
    this.byId.set(updated.id, updated);
    return updated;
  }
}

export const defaultGisLayerService = new GisLayerRegistryService();
