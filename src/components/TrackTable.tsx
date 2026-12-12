import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import type { TargetLanguage, TrackItem, TrackStatus } from '../types';
import { TARGET_LANGUAGES } from '../lib/languages';

export type StatusFilter = 'all' | 'pending' | 'classified' | 'needs_review' | 'tagged';

interface TrackTableProps {
  tracks: TrackItem[];
  selectedTrackId: string | null;
  onSelectTrack: (id: string) => void;
  selectedIds: Set<string>;
  onToggleSelectId: (id: string) => void;
  onToggleSelectAll: (filteredIds: string[]) => void;
  onClearSelection: () => void;
  onBulkAssignLanguage: (ids: string[], language: TargetLanguage) => void;
  onReclassifyIds: (ids: string[]) => void;
  isBatchRunning: boolean;
  statusFilter: StatusFilter;
  onStatusFilterChange: (filter: StatusFilter) => void;
  languageFilter: TargetLanguage | 'all';
  onLanguageFilterChange: (lang: TargetLanguage | 'all') => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
}

function formatDuration(sec: number): string {
  if (!sec || !Number.isFinite(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function renderStatusCell(status: TrackStatus) {
  switch (status) {
    case 'pending':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 whitespace-nowrap">
          <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          <span>Queued</span>
        </span>
      );
    case 'decoding':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 whitespace-nowrap">
          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
          <span>Decoding</span>
        </span>
      );
    case 'analyzing':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 whitespace-nowrap">
          <Sparkles className="h-3.5 w-3.5 animate-pulse shrink-0" />
          <span>Classifying</span>
        </span>
      );
    case 'classified':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 text-blue-700 shrink-0" />
          <span>Ready</span>
        </span>
      );
    case 'needs_review':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
          <span>Review</span>
        </span>
      );
    case 'tagged':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
          <span>Tagged</span>
        </span>
      );
    case 'error':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap">
          <XCircle className="h-3.5 w-3.5 text-red-600 shrink-0" />
          <span>Error</span>
        </span>
      );
  }
}

const FILTER_TABS: { id: StatusFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Queued' },
  { id: 'classified', label: 'Ready' },
  { id: 'needs_review', label: 'Review' },
  { id: 'tagged', label: 'Tagged' },
];

export function TrackTable({
  tracks,
  selectedTrackId,
  onSelectTrack,
  selectedIds,
  onToggleSelectId,
  onToggleSelectAll,
  onClearSelection,
  onBulkAssignLanguage,
  onReclassifyIds,
  isBatchRunning,
  statusFilter,
  onStatusFilterChange,
  languageFilter,
  onLanguageFilterChange,
  searchQuery,
  onSearchQueryChange,
}: TrackTableProps) {
  const [bulkLang, setBulkLang] = useState<TargetLanguage>('English');

  const filteredIds = tracks.map((t) => t.id);
  const allFilteredSelected =
    filteredIds.length > 0 && filteredIds.every((id) => selectedIds.has(id));
  const selectedArray = Array.from(selectedIds);

  return (
    <div className="flex flex-col rounded-xl border border-zinc-200 bg-white overflow-hidden">
      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3">
        <div className="flex items-center gap-1 rounded-lg bg-zinc-100 p-1">
          {FILTER_TABS.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onStatusFilterChange(tab.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5">
          <select
            aria-label="Filter by language"
            value={languageFilter}
            onChange={(e) =>
              onLanguageFilterChange(e.target.value as TargetLanguage | 'all')
            }
            className="h-8 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">All Languages</option>
            {TARGET_LANGUAGES.map((lang) => (
              <option key={lang.name} value={lang.name}>
                {lang.name}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Filter tracks or paths..."
              className="h-8 w-48 rounded-lg border border-zinc-200 bg-white pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Contextual Bulk Selection Bar */}
      {selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-200 bg-blue-50/70 px-4 py-2 text-xs">
          <div className="flex items-center gap-2 font-medium text-slate-900 tabular-nums">
            <span>{selectedIds.size} selected</span>
            <button
              type="button"
              onClick={onClearSelection}
              className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800"
            >
              <X className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Bulk assign language"
              value={bulkLang}
              onChange={(e) => setBulkLang(e.target.value as TargetLanguage)}
              className="h-7 rounded-md border border-zinc-200 bg-white px-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              {TARGET_LANGUAGES.map((lang) => (
                <option key={lang.name} value={lang.name}>
                  {lang.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onBulkAssignLanguage(selectedArray, bulkLang)}
              className="rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
            >
              Assign Language
            </button>
            <button
              type="button"
              disabled={isBatchRunning}
              onClick={() => onReclassifyIds(selectedArray)}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-zinc-50 disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className="h-3 w-3" />
              <span>Re-classify Selected</span>
            </button>
          </div>
        </div>
      )}

      {/* High-Density Track Table */}
      <div className="overflow-x-auto max-h-[620px] overflow-y-auto">
        <table className="w-full border-collapse text-left">
          <thead className="sticky top-0 z-10 border-b border-zinc-200 bg-zinc-50 text-[11px] font-medium text-slate-500">
            <tr>
              <th className="w-9 py-2.5 pl-4 pr-1">
                <input
                  type="checkbox"
                  aria-label="Select all visible tracks"
                  checked={allFilteredSelected}
                  onChange={() => onToggleSelectAll(filteredIds)}
                  className="h-3.5 w-3.5 accent-blue-700"
                />
              </th>
              <th className="py-2.5 pl-2 pr-3">Track / Relative Path</th>
              <th className="px-3 py-2.5">Format</th>
              <th className="px-3 py-2.5 text-right">Length</th>
              <th className="px-3 py-2.5">Existing</th>
              <th className="px-3 py-2.5">Detected</th>
              <th className="px-3 py-2.5 text-right">Conf.</th>
              <th className="py-2.5 pl-3 pr-4 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 text-sm">
            {tracks.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-sm text-slate-500">
                  No tracks match the current filter criteria.
                </td>
              </tr>
            ) : (
              tracks.map((track) => {
                const isSelected = track.id === selectedTrackId;
                const isChecked = selectedIds.has(track.id);
                const displayLang =
                  track.assignedLanguage || track.classification?.language;
                const confPct = track.classification
                  ? `${Math.round(track.classification.confidence * 100)}%`
                  : '—';

                return (
                  <tr
                    key={track.id}
                    onClick={() => onSelectTrack(track.id)}
                    className={`cursor-pointer transition-colors duration-100 ${
                      isSelected
                        ? 'bg-blue-50/70'
                        : 'hover:bg-zinc-50'
                    }`}
                  >
                    <td
                      className="py-2.5 pl-4 pr-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        aria-label={`Select ${track.metadata.title}`}
                        checked={isChecked}
                        onChange={() => onToggleSelectId(track.id)}
                        className="h-3.5 w-3.5 accent-blue-700"
                      />
                    </td>
                    <td className="max-w-[260px] py-2.5 pl-2 pr-3">
                      <div className="truncate text-sm font-medium text-slate-900">
                        {track.metadata.title}
                      </div>
                      <div className="truncate font-mono text-[11px] text-slate-500">
                        {track.metadata.artist !== 'Unknown Artist'
                          ? `${track.metadata.artist} · ${track.relativePath}`
                          : track.relativePath}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs text-slate-600 uppercase whitespace-nowrap">
                      {track.format}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDuration(track.metadata.durationSec)}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {track.metadata.existingLanguage || '—'}
                    </td>
                    <td className="px-3 py-2.5 text-xs font-medium text-slate-900 whitespace-nowrap">
                      {displayLang || '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {confPct}
                    </td>
                    <td className="py-2.5 pl-3 pr-4 text-right">
                      {renderStatusCell(track.status)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
