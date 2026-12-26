import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Download,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import type { ActiveModule, ComputedDistrictAnalytics } from '../types/economic';
import { AP_POLICIES } from '../data/apSupplemental';
import { formatInrCrore } from '../utils/analytics';

export interface CommandPaletteModuleItem {
  id: ActiveModule;
  label: string;
  group: string;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  modules: CommandPaletteModuleItem[];
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  onNavigateModule: (moduleId: ActiveModule) => void;
  onSelectDistrict: (districtId: string) => void;
  onDownloadPdf: (districtId: string) => void;
  onDownloadExcel: () => void;
  onCopyShareLink: () => void;
  presentationMode: boolean;
  onTogglePresentationMode: () => void;
}

interface CommandEntry {
  id: string;
  category: 'Workspace' | 'District' | 'Policy' | 'Action';
  title: string;
  subtitle: string;
  keywords: string;
  run: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  modules,
  analytics,
  selectedDistrictId,
  onNavigateModule,
  onSelectDistrict,
  onDownloadPdf,
  onDownloadExcel,
  onCopyShareLink,
  presentationMode,
  onTogglePresentationMode,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const selectedDistrict = useMemo(
    () => analytics.find((a) => a.district.id === selectedDistrictId) ?? analytics[0],
    [analytics, selectedDistrictId]
  );

  const allCommands = useMemo<CommandEntry[]>(() => {
    const workspaceEntries: CommandEntry[] = modules.map((m) => ({
      id: `mod-${m.id}`,
      category: 'Workspace',
      title: m.label,
      subtitle: `${m.group} workspace`,
      keywords: `${m.label} ${m.group} ${m.id}`.toLowerCase(),
      run: () => {
        onNavigateModule(m.id);
        onClose();
      },
    }));

    const actionEntries: CommandEntry[] = [
      {
        id: 'act-pdf',
        category: 'Action',
        title: `Download PDF Executive Brief (${selectedDistrict.district.name})`,
        subtitle: 'Server-generated PDFKit brief with DEI scorecard & ETS forecast',
        keywords: `pdf brief report export download ${selectedDistrict.district.name}`.toLowerCase(),
        run: () => {
          onDownloadPdf(selectedDistrict.district.id);
          onClose();
        },
      },
      {
        id: 'act-xlsx',
        category: 'Action',
        title: 'Download 5-Sheet Excel Workbook (All 26 Districts)',
        subtitle: 'Formatted ExcelJS workbook with Fact Economy, Livestock & Provenance',
        keywords: 'excel xlsx workbook spreadsheet export download'.toLowerCase(),
        run: () => {
          onDownloadExcel();
          onClose();
        },
      },
      {
        id: 'act-share-link',
        category: 'Action',
        title: `Copy Shareable Deep-Link (${selectedDistrict.district.name})`,
        subtitle: 'Copies direct URL preserving active workspace and selected district',
        keywords: 'share link url copy bookmark permalink'.toLowerCase(),
        run: () => {
          onCopyShareLink();
          onClose();
        },
      },
      {
        id: 'act-present',
        category: 'Action',
        title: presentationMode ? 'Exit Boardroom Presentation Mode' : 'Enter Boardroom Presentation Mode',
        subtitle: 'Expand charts and maps to full-width projection layout without sidebar',
        keywords: 'presentation boardroom fullscreen focus hide sidebar'.toLowerCase(),
        run: () => {
          onTogglePresentationMode();
          onClose();
        },
      },
    ];

    const districtEntries: CommandEntry[] = analytics.map((a) => ({
      id: `dist-${a.district.id}`,
      category: 'District',
      title: a.district.name,
      subtitle: `${a.district.region} · GDDP ${formatInrCrore(a.district.gddpCurrentCr)} · DEI ${a.deiScore.toFixed(1)} (#${a.rank})`,
      keywords: `${a.district.name} ${a.district.code} ${a.district.region} ${a.district.corridorTag} ${a.district.headquarters}`.toLowerCase(),
      run: () => {
        onSelectDistrict(a.district.id);
        onClose();
      },
    }));

    const policyEntries: CommandEntry[] = AP_POLICIES.map((p) => ({
      id: `pol-${p.id}`,
      category: 'Policy',
      title: `${p.id}: ${p.title}`,
      subtitle: `${p.category} · ${p.validityPeriod}`,
      keywords: `${p.id} ${p.title} ${p.category} ${p.summary}`.toLowerCase(),
      run: () => {
        onNavigateModule('policy-ai');
        onClose();
      },
    }));

    return [...workspaceEntries, ...actionEntries, ...districtEntries, ...policyEntries];
  }, [
    modules,
    analytics,
    selectedDistrict,
    onNavigateModule,
    onSelectDistrict,
    onDownloadPdf,
    onDownloadExcel,
    onCopyShareLink,
    presentationMode,
    onTogglePresentationMode,
    onClose,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return allCommands.slice(0, 14);
    }
    const tokens = q.split(/\s+/).filter(Boolean);
    return allCommands
      .filter((cmd) => tokens.every((t) => cmd.keywords.includes(t) || cmd.title.toLowerCase().includes(t)))
      .slice(0, 16);
  }, [allCommands, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].run();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, filtered, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-slate-950/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Global workspace command palette"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a workspace, district, policy, or export..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto py-2">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No matching workspaces, districts, policies, or actions.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const active = idx === activeIndex;
              const Icon =
                item.category === 'Workspace'
                  ? Compass
                  : item.category === 'District'
                  ? MapPin
                  : item.category === 'Policy'
                  ? BookOpen
                  : Download;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={item.run}
                  className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left transition-colors ${
                    active
                      ? 'bg-sky-50 dark:bg-sky-950/50 text-slate-900 dark:text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 text-slate-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{item.title}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.category} · {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <ArrowRight
                    className={`w-3.5 h-3.5 shrink-0 ${
                      active ? 'text-sky-600 dark:text-sky-400' : 'text-transparent'
                    }`}
                  />
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span>↑↓ Navigate · Enter Select · Esc Close</span>
          <span className="font-mono">Ctrl+K / ⌘K</span>
        </div>
      </div>
    </div>
  );
};
