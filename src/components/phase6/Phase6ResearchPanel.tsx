import React, { useState } from 'react';
import { Search, ShieldCheck, AlertTriangle } from 'lucide-react';
import { runPhase6ResearchPacket } from '../../services/phase6Api';
import type { Phase6GroundedResearchPacket } from '../../phase6/phase6Types';

export const Phase6ResearchPanel: React.FC = () => {
  const [query, setQuery] = useState('Compare Visakhapatnam and Guntur GDDP and PCI');
  const [packet, setPacket] = useState<Phase6GroundedResearchPacket | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim().length < 2) return;
    setLoading(true);
    setError(null);
    try {
      const res = await runPhase6ResearchPacket(query);
      setPacket(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Research packet request failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      aria-label="Phase 6 Grounded AI Economic Research Assistant"
      className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4"
    >
      <div>
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
          Phase 6 — Grounded AI Economic Research Assistant 2.0
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Retrieves governed AP evidence first, protects against prompt injection, and separates retrieved facts from Gemini synthesis.
        </p>
      </div>

      <form onSubmit={(e) => void handleSearch(e)} className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          aria-label="Phase 6 research query"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ask about an AP district, GDDP, PCI, agriculture, or 2047..."
          className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-700 text-white text-xs font-semibold"
        >
          <Search className="w-3.5 h-3.5" />
          {loading ? 'Querying…' : 'Query Grounded Evidence'}
        </button>
      </form>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {packet && (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Evidence: {packet.evidenceStatus}
            </span>
            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
              AI Mode: {packet.aiStatus}
            </span>
            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              Citations: {packet.citationValidationStatus}
              {packet.rejectedCitationCount > 0 ? ` (${packet.rejectedCitationCount} filtered)` : ''}
            </span>
          </div>

          {packet.missingDataWarning && (
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{packet.missingDataWarning}</span>
            </div>
          )}

          {packet.retrievedFacts.length > 0 && (
            <div className="space-y-1.5">
              <p className="font-semibold text-slate-700 dark:text-slate-200">
                Retrieved Governed Facts ({packet.retrievedFacts.length})
              </p>
              <ul className="space-y-1.5">
                {packet.retrievedFacts.map((f) => (
                  <li
                    key={f.recordId}
                    className="p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40"
                  >
                    <p className="text-slate-800 dark:text-slate-100">{f.fact}</p>
                    <p className="mt-0.5 text-[10px] font-mono text-slate-500">
                      {f.recordId} · {f.source} · {f.period} · {f.version}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {packet.synthesis && (
            <div className="p-3 rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50/40 dark:bg-blue-950/20 space-y-1.5">
              <p className="font-semibold text-blue-900 dark:text-blue-200">Gemini Structured Synthesis</p>
              {packet.synthesis.interpretations.length > 0 && (
                <p className="text-slate-700 dark:text-slate-300">
                  <strong>Interpretations:</strong> {packet.synthesis.interpretations.join(' ')}
                </p>
              )}
              {packet.synthesis.missingInformation.length > 0 && (
                <p className="text-amber-700 dark:text-amber-300">
                  <strong>Missing Info:</strong> {packet.synthesis.missingInformation.join(' ')}
                </p>
              )}
            </div>
          )}

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {packet.untrustedInputNotice} {packet.interpretationBoundary}
          </p>
        </div>
      )}
    </section>
  );
};
