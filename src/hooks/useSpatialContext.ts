import { useMemo } from 'react';
import type { ComputedDistrictAnalytics } from '../types/economic';
import { defaultSpatialIntelligenceService } from '../gis/spatialIntelligenceService';

export function useDistrictSpatialContext(
  districtId: string,
  analytics: ComputedDistrictAnalytics[]
) {
  const bundle = useMemo(
    () => defaultSpatialIntelligenceService.computeSpatialBundle(analytics),
    [analytics]
  );

  const context = useMemo(
    () =>
      defaultSpatialIntelligenceService.getDistrictSpatialContext(
        districtId,
        analytics,
        bundle
      ),
    [districtId, analytics, bundle]
  );

  const statewideSummary = useMemo(
    () => defaultSpatialIntelligenceService.getExecutiveSpatialSummary(analytics),
    [analytics]
  );

  return { context, statewideSummary };
}
