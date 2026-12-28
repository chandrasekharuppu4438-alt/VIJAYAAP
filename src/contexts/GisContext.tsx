import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { IndicatorClassification } from '../types/economic';
import { resolveCanonicalDistrictId } from '../data/unified/administrativeStandard';
import { defaultUnifiedDataService } from '../data/unified/unifiedDataService';
import {
  THEMATIC_INDICATORS,
  type ThematicIndicatorId,
} from '../gis/thematicMapping';
import type { GisCertificationState } from '../gis/gisQualityTypes';

export type ActiveSpatialAnalysisMode = 'moran-lisa-gi' | 'accessibility' | 'none';

export interface GisContextState {
  selectedDistrictId: string;
  selectedIndicator: ThematicIndicatorId;
  referencePeriod: string;
  selectedLayerId: string;
  provenanceFilter: IndicatorClassification | 'all';
  geometryCertificationStatus: GisCertificationState;
  activeSpatialAnalysis: ActiveSpatialAnalysisMode;
  datasetVersion: string;
}

export interface GisContextValue extends GisContextState {
  setSelectedDistrictId: (id: string) => void;
  setSelectedIndicator: (id: ThematicIndicatorId) => void;
  setReferencePeriod: (period: string) => void;
  setSelectedLayerId: (layerId: string) => void;
  setProvenanceFilter: (prov: IndicatorClassification | 'all') => void;
  setActiveSpatialAnalysis: (mode: ActiveSpatialAnalysisMode) => void;
  resetSpatialContext: () => void;
}

const DEFAULT_GIS_STATE: GisContextState = {
  selectedDistrictId: 'visakhapatnam',
  selectedIndicator: 'dei',
  referencePeriod: '2024-25',
  selectedLayerId: 'layer-admin-districts-26',
  provenanceFilter: 'all',
  geometryCertificationStatus: 'QUALITY_PASSED_WITH_WARNINGS',
  activeSpatialAnalysis: 'moran-lisa-gi',
  datasetVersion: defaultUnifiedDataService.getDatasetVersionInfo().datasetVersion,
};

const GisContext = createContext<GisContextValue | undefined>(undefined);

interface GisProviderProps {
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
  children: React.ReactNode;
}

export const GisProvider: React.FC<GisProviderProps> = ({
  selectedDistrictId,
  onSelectDistrict,
  children,
}) => {
  const [selectedIndicator, setSelectedIndicatorState] = useState<ThematicIndicatorId>(
    DEFAULT_GIS_STATE.selectedIndicator
  );
  const [referencePeriod, setReferencePeriodState] = useState<string>(
    DEFAULT_GIS_STATE.referencePeriod
  );
  const [selectedLayerId, setSelectedLayerId] = useState<string>(
    DEFAULT_GIS_STATE.selectedLayerId
  );
  const [provenanceFilter, setProvenanceFilter] = useState<IndicatorClassification | 'all'>(
    DEFAULT_GIS_STATE.provenanceFilter
  );
  const [activeSpatialAnalysis, setActiveSpatialAnalysis] =
    useState<ActiveSpatialAnalysisMode>(DEFAULT_GIS_STATE.activeSpatialAnalysis);

  const canonicalDistrictId = useMemo(
    () => resolveCanonicalDistrictId(selectedDistrictId) ?? 'visakhapatnam',
    [selectedDistrictId]
  );

  // Stale-context guard: reset referencePeriod to baseline if indicator has no historical series
  const setSelectedIndicator = useCallback((id: ThematicIndicatorId) => {
    setSelectedIndicatorState(id);
    if (!THEMATIC_INDICATORS[id]?.supportsHistoricalSeries) {
      setReferencePeriodState('2024-25');
    }
  }, []);

  const setReferencePeriod = useCallback(
    (period: string) => {
      if (!THEMATIC_INDICATORS[selectedIndicator]?.supportsHistoricalSeries) {
        setReferencePeriodState('2024-25');
        return;
      }
      setReferencePeriodState(period);
    },
    [selectedIndicator]
  );

  const setSelectedDistrictId = useCallback(
    (id: string) => {
      const resolved = resolveCanonicalDistrictId(id);
      if (resolved) {
        onSelectDistrict(resolved);
      }
    },
    [onSelectDistrict]
  );

  const resetSpatialContext = useCallback(() => {
    setSelectedIndicatorState(DEFAULT_GIS_STATE.selectedIndicator);
    setReferencePeriodState(DEFAULT_GIS_STATE.referencePeriod);
    setSelectedLayerId(DEFAULT_GIS_STATE.selectedLayerId);
    setProvenanceFilter(DEFAULT_GIS_STATE.provenanceFilter);
    setActiveSpatialAnalysis(DEFAULT_GIS_STATE.activeSpatialAnalysis);
  }, []);

  const value = useMemo<GisContextValue>(
    () => ({
      selectedDistrictId: canonicalDistrictId,
      selectedIndicator,
      referencePeriod,
      selectedLayerId,
      provenanceFilter,
      geometryCertificationStatus: DEFAULT_GIS_STATE.geometryCertificationStatus,
      activeSpatialAnalysis,
      datasetVersion: DEFAULT_GIS_STATE.datasetVersion,
      setSelectedDistrictId,
      setSelectedIndicator,
      setReferencePeriod,
      setSelectedLayerId,
      setProvenanceFilter,
      setActiveSpatialAnalysis,
      resetSpatialContext,
    }),
    [
      canonicalDistrictId,
      selectedIndicator,
      referencePeriod,
      selectedLayerId,
      provenanceFilter,
      activeSpatialAnalysis,
      setSelectedDistrictId,
      setSelectedIndicator,
      setReferencePeriod,
      resetSpatialContext,
    ]
  );

  return <GisContext.Provider value={value}>{children}</GisContext.Provider>;
};

export function useGisContext(): GisContextValue {
  const ctx = useContext(GisContext);
  if (!ctx) {
    throw new Error('useGisContext must be used inside <GisProvider>.');
  }
  return ctx;
}
