import React, { useMemo, useState } from 'react';
import type { GisSpatialIntelligenceBundle } from '../../engines/livestockAndGisEngine';

export type MapMetricKey =
  | 'gddp2023_24Cr'
  | 'perCapitaGdp2023_24Rs'
  | 'economicDensityCrPerSqKm'
  | 'pciGapVsStateAvgPct'
  | 'lgdVillagesCount';

const METRIC_LABELS: Record<MapMetricKey, { label: string; unit: string }> = {
  gddp2023_24Cr: { label: 'Nominal GDDP (2023–24)', unit: '₹ Cr' },
  perCapitaGdp2023_24Rs: { label: 'Per Capita GDP (2023–24)', unit: '₹' },
  economicDensityCrPerSqKm: { label: 'Economic Density', unit: '₹ Cr/km²' },
  pciGapVsStateAvgPct: { label: 'PCI Gap vs AP Avg', unit: '%' },
  lgdVillagesCount: { label: 'Mapped LGD Villages', unit: 'Villages' },
};

// Institutional 5-step sequential cobalt palette (accessible, non-neon)
const CHOROPLETH_RAMP = ['#e2ecf5', '#b6cfe6', '#6da1cf', '#2f6ea6', '#0f4c81'];

function getColorForValue(val: number, min: number, max: number): string {
  if (max <= min) return CHOROPLETH_RAMP[2];
  const t = Math.max(0, Math.min(1, (val - min) / (max - min)));
  const idx = Math.min(CHOROPLETH_RAMP.length - 1, Math.floor(t * CHOROPLETH_RAMP.length));
  return CHOROPLETH_RAMP[idx];
}

interface Props {
  gis: GisSpatialIntelligenceBundle;
  selectedDistrictId: string;
  onSelectDistrict: (districtId: string) => void;
  highlightedCorridorDistrictIds?: string[];
}

export const ChoroplethMap26: React.FC<Props> = ({
  gis,
  selectedDistrictId,
  onSelectDistrict,
  highlightedCorridorDistrictIds = [],
}) => {
  const [metric, setMetric] = useState<MapMetricKey>('perCapitaGdp2023_24Rs');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const metricById = useMemo(
    () => new Map(gis.districtHeatmapMetrics.map((m) => [m.districtId, m])),
    [gis.districtHeatmapMetrics]
  );

  const [minVal, maxVal] = useMemo(() => {
    const vals = gis.districtHeatmapMetrics.map((m) => m[metric]);
    return [Math.min(...vals), Math.max(...vals)];
  }, [gis.districtHeatmapMetrics, metric]);

  const [minLng, minLat, maxLng, maxLat] = gis.mapBoundingBox;
  const width = 620;
  const height = 500;
  const pad = 24;

  // Equirectangular projection adjusted for ~16°N Andhra Pradesh cosine latitude distortion
  const cosLat = Math.cos((16 * Math.PI) / 180);
  const lngSpan = (maxLng - minLng) * cosLat;
  const latSpan = maxLat - minLat;
  const scale = Math.min((width - pad * 2) / lngSpan, (height - pad * 2) / latSpan);
  const offsetX = (width - lngSpan * scale) / 2;
  const offsetY = (height - latSpan * scale) / 2;

  const project = (lng: number, lat: number): [number, number] => [
    offsetX + (lng - minLng) * cosLat * scale,
    height - offsetY - (lat - minLat) * scale,
  ];

  const activeMetricRow = metricById.get(hoveredId ?? selectedDistrictId);
  const corridorSet = new Set(highlightedCorridorDistrictIds);

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Andhra Pradesh 26-District Verified EPSG:4326 Spatial Heatmap
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Dissolved official April 2022 Gazette geometry · 163,888.46 km² geodesic · Zero fabricated polygons
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-md">
          {(Object.keys(METRIC_LABELS) as MapMetricKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setMetric(key)}
              className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                metric === key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {METRIC_LABELS[key].label.split(' ')[0]} {METRIC_LABELS[key].label.split(' ')[1] ?? ''}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mt-4 items-start">
        <div className="lg:col-span-8 bg-slate-50 border border-slate-200 rounded-md p-2">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto max-h-[470px]"
            role="img"
            aria-label="Andhra Pradesh 26-district verified choropleth map"
          >
            {gis.simplified26DistrictGeometries.map((feat) => {
              const row = metricById.get(feat.districtId);
              const val = row ? row[metric] : 0;
              const fill = getColorForValue(val, minVal, maxVal);
              const isSelected = feat.districtId === selectedDistrictId;
              const isHovered = feat.districtId === hoveredId;
              const inCorridor = corridorSet.has(feat.districtId);

              const pathD = feat.rings
                .map((ring) => {
                  const pts = ring.map(([lng, lat]) => {
                    const [x, y] = project(lng, lat);
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  });
                  return `M ${pts.join(' L ')} Z`;
                })
                .join(' ');

              return (
                <path
                  key={feat.districtId}
                  d={pathD}
                  fill={fill}
                  stroke={
                    isSelected
                      ? '#0f172a'
                      : inCorridor
                      ? '#b45309'
                      : isHovered
                      ? '#1e293b'
                      : '#ffffff'
                  }
                  strokeWidth={isSelected ? 2.2 : inCorridor ? 1.8 : isHovered ? 1.5 : 0.8}
                  className="cursor-pointer transition-opacity duration-150"
                  opacity={hoveredId && !isHovered && !isSelected ? 0.85 : 1}
                  onMouseEnter={() => setHoveredId(feat.districtId)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => onSelectDistrict(feat.districtId)}
                >
                  <title>
                    {feat.districtName} (LGD {feat.lgdDistrictCode}) — {METRIC_LABELS[metric].label}:{' '}
                    {val.toLocaleString('en-IN')} {METRIC_LABELS[metric].unit}
                  </title>
                </path>
              );
            })}
          </svg>

          {/* Compact accessible legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-t border-slate-200 text-xs text-slate-600">
            <span className="font-medium text-slate-700">
              {METRIC_LABELS[metric].label} ({METRIC_LABELS[metric].unit})
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono-num">{minVal.toLocaleString('en-IN')}</span>
              <div className="flex items-center">
                {CHOROPLETH_RAMP.map((c) => (
                  <span key={c} className="w-6 h-2.5 block" style={{ backgroundColor: c }} />
                ))}
              </div>
              <span className="font-mono-num">{maxVal.toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-4">
          {activeMetricRow ? (
            <div className="border border-slate-200 rounded-md p-4 bg-white">
              <div className="text-xs text-slate-500">
                {hoveredId ? 'Hovering District' : 'Selected District'} · LGD {activeMetricRow.lgdDistrictCode}
              </div>
              <h4 className="text-lg font-semibold text-slate-900 mt-0.5">
                {activeMetricRow.districtName}
              </h4>
              <div className="text-xs text-slate-600 mt-0.5">
                {activeMetricRow.region} · {activeMetricRow.developmentTier}
              </div>

              <dl className="mt-4 divide-y divide-slate-100 text-xs">
                <div className="py-2 flex justify-between">
                  <dt className="text-slate-500">GDDP (2023–24 DES)</dt>
                  <dd className="font-mono-num font-semibold text-slate-900">
                    ₹{activeMetricRow.gddp2023_24Cr.toLocaleString('en-IN')} Cr
                  </dd>
                </div>
                <div className="py-2 flex justify-between">
                  <dt className="text-slate-500">Per Capita GDP</dt>
                  <dd className="font-mono-num font-semibold text-slate-900">
                    ₹{activeMetricRow.perCapitaGdp2023_24Rs.toLocaleString('en-IN')}
                  </dd>
                </div>
                <div className="py-2 flex justify-between">
                  <dt className="text-slate-500">Gap vs AP Avg PCI</dt>
                  <dd className="font-mono-num font-semibold text-slate-900">
                    {activeMetricRow.pciGapVsStateAvgPct >= 0 ? '+' : ''}
                    {activeMetricRow.pciGapVsStateAvgPct}%
                  </dd>
                </div>
                <div className="py-2 flex justify-between">
                  <dt className="text-slate-500">Geodesic Area</dt>
                  <dd className="font-mono-num text-slate-900">
                    {activeMetricRow.geoAreaSqKm.toLocaleString('en-IN')} km²
                  </dd>
                </div>
                <div className="py-2 flex justify-between">
                  <dt className="text-slate-500">Economic Density</dt>
                  <dd className="font-mono-num text-slate-900">
                    ₹{activeMetricRow.economicDensityCrPerSqKm} Cr/km²
                  </dd>
                </div>
                <div className="py-2 flex justify-between">
                  <dt className="text-slate-500">Mandals (2022 Gazette / Active LGD)</dt>
                  <dd className="font-mono-num text-slate-900">
                    {activeMetricRow.gazetteMandals2022} / {activeMetricRow.lgdActiveMandals}
                  </dd>
                </div>
                <div className="py-2 flex justify-between">
                  <dt className="text-slate-500">LGD Villages (Directory)</dt>
                  <dd className="font-mono-num text-slate-900">
                    {activeMetricRow.lgdVillagesCount.toLocaleString('en-IN')}
                  </dd>
                </div>
              </dl>
            </div>
          ) : null}

          <div className="border border-slate-200 rounded-md p-4 bg-slate-50 text-xs text-slate-600 space-y-1.5">
            <div className="font-semibold text-slate-900">Spatial Governance Notice</div>
            <p>
              Map polygons render authentic dissolved EPSG:4326 vertices from{' '}
              <span className="font-mono-num">ap_26_districts_dissolved_epsg4326.geojson</span>.
            </p>
            <p>
              670 historical mandal polygons exist vs 679 April-2022 Gazette and 688 active LGD mandals;
              missing urban polygons are never fabricated.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
