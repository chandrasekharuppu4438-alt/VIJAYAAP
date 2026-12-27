import React, { useCallback, useEffect, useState } from 'react';
import { AP_DISTRICTS } from '../../data/apDistricts';
import { fetchPhase6DomainIntelligence } from '../../services/phase6Api';
import type { Phase6DomainIntelligence } from '../../phase6/phase6Types';

export const Phase6DomainExplorerPanel: React.FC = () => {
  const [districtId, setDistrictId] = useState('visakhapatnam');
  const [data, setData] = useState<Phase6DomainIntelligence | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPhase6DomainIntelligence(districtId);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load domain intelligence.');
    } finally {
      setLoading(false);
    }
  }, [districtId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section
      aria-label="Phase 6 Multi-Domain Intelligence Explorer"
      className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
            Phase 6 — Multi-Domain District Intelligence Explorer (6C–6I)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Sectoral, fiscal, human-capital, infrastructure, agriculture, and industrial corridor provenance view.
          </p>
        </div>
        <select
          aria-label="Phase 6 domain explorer district"
          value={districtId}
          onChange={(e) => setDistrictId(e.target.value)}
          className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
        >
          {AP_DISTRICTS.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} ({d.region})
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="underline font-semibold">
            Retry
          </button>
        </div>
      )}

      {loading && !data ? (
        <p className="text-xs text-slate-500">Loading domain intelligence…</p>
      ) : (
        data && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {data.domains.map((dom) => (
              <div
                key={dom.workstreamId}
                className="p-3.5 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {dom.workstreamId} · {dom.title}
                  </span>
                  <span
                    className={`text-[10px] font-mono uppercase px-1.5 py-0.5 rounded ${
                      dom.availability === 'missing'
                        ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                        : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {dom.availability}
                  </span>
                </div>
                <div className="space-y-1">
                  {dom.metrics.map((m) => (
                    <div key={m.label} className="flex items-baseline justify-between gap-2 text-[11px]">
                      <span className="text-slate-500 dark:text-slate-400">{m.label}</span>
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 text-right">
                        {m.value} <span className="text-[9px] text-slate-400">({m.nature})</span>
                      </span>
                    </div>
                  ))}
                </div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-1.5">
                  {dom.disclosure}
                </p>
              </div>
            ))}
          </div>
        )
      )}
    </section>
  );
};
