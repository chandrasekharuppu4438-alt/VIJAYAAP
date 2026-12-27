import { useEffect, useState } from 'react';
import {
  computeDataQualityScorecard,
  type DataQualityScorecard,
} from '../ingestion/dataQualityEngine';

export function useDataQualityScorecard(): {
  scorecard: DataQualityScorecard;
  isLive: boolean;
} {
  const [scorecard, setScorecard] = useState<DataQualityScorecard>(() =>
    computeDataQualityScorecard()
  );
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/v1/data-quality/scorecard')
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { success?: boolean; scorecard?: DataQualityScorecard } | null) => {
        if (active && payload?.success && payload.scorecard) {
          setScorecard(payload.scorecard);
          setIsLive(true);
        }
      })
      .catch(() => {
        // Fallback to local deterministic scorecard when offline/static
      });
    return () => {
      active = false;
    };
  }, []);

  return { scorecard, isLive };
}
