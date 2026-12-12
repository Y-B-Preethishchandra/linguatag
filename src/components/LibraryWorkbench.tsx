import { useState, type DragEvent } from 'react';
import {
  Download,
  FileAudio,
  FileSpreadsheet,
  FolderOpen,
  HardDrive,
  Play,
  RefreshCw,
  Square,
  Trash2,
} from 'lucide-react';
import type {
  ModelConfig,
  TaggingSettings,
  TargetLanguage,
  TrackItem,
  WorkerModelProgress,
} from '../types';
import { TARGET_LANGUAGES } from '../lib/languages';
import { exportAppSourceZip } from '../lib/sourceBundleExporter';
import { TrackTable, type StatusFilter } from './TrackTable';
import { TrackInspector } from './TrackInspector';

interface LibraryWorkbenchProps {
  rootFolderName: string | null;
  tracks: TrackItem[];
  selectedTrackId: string | null;
  onSelectTrack: (id: string) => void;
  selectedIds: Set<string>;
  onToggleSelectId: (id: string) => void;
  onToggleSelectAll: (filteredIds: string[]) => void;
  onClearSelection: () => void;
  onBulkAssignLanguage: (ids: string[], language: TargetLanguage) => void;
  onReclassifyIds: (ids: string[]) => void;
  onExportCsv: () => void;
  hasDiskWriteAccess: boolean;
  isBatchRunning: boolean;
  modelProgress: WorkerModelProgress;
  modelConfig: ModelConfig;
  settings: TaggingSettings;
  onPickFolder: () => void;
  onPickFiles: () => void;
  onDropItems: (items: DataTransferItemList) => void;
  onRunBatchClassify: () => void;
  onStopBatch: () => void;
  onBatchWriteTags: () => void;
  onExportZip: () => void;
  onClearLibrary: () => void;
  onAssignLanguage: (trackId: string, language: TargetLanguage) => void;
  onClassifySingle: (trackId: string) => void;
  onWriteSingleTag: (trackId: string) => void;
}

export function LibraryWorkbench({
  rootFolderName,
  tracks,
  selectedTrackId,
  onSelectTrack,
  selectedIds,
  onToggleSelectId,
  onToggleSelectAll,
  onClearSelection,
  onBulkAssignLanguage,
  onReclassifyIds,
  onExportCsv,
  hasDiskWriteAccess,
  isBatchRunning,
  modelProgress,
  modelConfig,
  settings,
  onPickFolder,
  onPickFiles,
  onDropItems,
  onRunBatchClassify,
  onStopBatch,
  onBatchWriteTags,
  onExportZip,
  onClearLibrary,
  onAssignLanguage,
  onClassifySingle,
  onWriteSingleTag,
}: LibraryWorkbenchProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [languageFilter, setLanguageFilter] = useState<TargetLanguage | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isDownloadingCode, setIsDownloadingCode] = useState(false);

  const handleDownloadCode = async () => {
    setIsDownloadingCode(true);
    try {
      await exportAppSourceZip();
    } finally {
      setIsDownloadingCode(false);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer?.items?.length) {
      onDropItems(e.dataTransfer.items);
    }
  };

  const filteredTracks = tracks.filter((t) => {
    if (statusFilter !== 'all') {
      if (statusFilter === 'pending' && t.status !== 'pending' && t.status !== 'decoding' && t.status !== 'analyzing') {
        return false;
      }
      if (statusFilter === 'classified' && t.status !== 'classified') return false;
      if (statusFilter === 'needs_review' && t.status !== 'needs_review') return false;
      if (statusFilter === 'tagged' && t.status !== 'tagged') return false;
    }

    const effectiveLang = t.assignedLanguage || t.classification?.language;
    if (languageFilter !== 'all' && effectiveLang !== languageFilter) {
      return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hay = `${t.metadata.title} ${t.metadata.artist} ${t.metadata.album} ${t.relativePath}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });

  const selectedTrack =
    tracks.find((t) => t.id === selectedTrackId) || filteredTracks[0] || null;

  const classifiedCount = tracks.filter(
    (t) => t.status === 'classified' || t.status === 'needs_review' || t.status === 'tagged',
  ).length;
  const taggedCount = tracks.filter((t) => t.status === 'tagged').length;
  const reviewIds = tracks
    .filter((t) => t.status === 'needs_review' || t.status === 'error')
    .map((t) => t.id);
  const reviewCount = reviewIds.length;
  const readyToWriteCount = tracks.filter(
    (t) =>
      t.id3Writable &&
      (t.status === 'classified' || t.status === 'needs_review') &&
      Boolean(t.assignedLanguage || t.classification?.language),
  ).length;
  const zipReadyCount = tracks.filter((t) => Boolean(t.taggedBuffer)).length;

  // Empty State
  if (tracks.length === 0) {
    return (
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className="mx-auto max-w-5xl px-6 py-12"
      >
        <div
          className={`rounded-2xl border bg-white p-10 transition-colors duration-150 ${
            isDragging
              ? 'border-blue-600 bg-blue-50/40'
              : 'border-zinc-200'
          }`}
        >
          <div className="max-w-2xl">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
              Scan music folders, classify languages on-device, and write ID3 tags
            </h1>
            <p className="mt-3 text-base text-slate-600 leading-relaxed">
              Recursively inspect MP3, M4A, FLAC, WAV, and OGG libraries locally on your Mac. An on-device Whisper ONNX model identifies sung vocals across all 99 Whisper languages plus Mexican and embeds standard ID3v2.3 language frames without uploading audio.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onPickFolder}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                <FolderOpen className="h-4 w-4" />
                <span>Open Music Folder</span>
              </button>
              <button
                type="button"
                onClick={onPickFiles}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-zinc-50 whitespace-nowrap shrink-0"
              >
                <FileAudio className="h-4 w-4" />
                <span>Select Audio Files</span>
              </button>
              <button
                type="button"
                disabled={isDownloadingCode}
                onClick={handleDownloadCode}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-zinc-50 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Download className="h-4 w-4" />
                <span>{isDownloadingCode ? 'Bundling...' : 'Download Code (.zip)'}</span>
              </button>
              <span className="text-xs text-slate-500">
                Or drag and drop a folder anywhere here
              </span>
            </div>
          </div>

          {/* 3-Step Mechanism Chain */}
          <div className="mt-10 grid grid-cols-1 gap-8 border-t border-zinc-100 pt-8 md:grid-cols-3">
            <div>
              <div className="text-sm font-semibold text-slate-900">
                01. Recursive Library Scan
              </div>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                Traverses nested artist and album directories, extracts existing ID3/MP4 tags and cover art, and isolates the strongest 60-second vocal window.
              </p>
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900">
                02. On-Device ML Classification
              </div>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                Runs quantized Whisper ONNX inside a local Web Worker (WebGPU on Apple Silicon or WebAssembly) across all 99 Whisper languages plus Mexican.
              </p>
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900">
                03. In-Place ID3v2.3 Tagging
              </div>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                Writes standard <span className="font-mono text-slate-800">TLAN</span> and <span className="font-mono text-slate-800">TXXX:LANGUAGE</span> frames directly to MP3 and WAV files on disk or exports a structured ZIP archive.
              </p>
            </div>
          </div>

          {/* Supported Languages Reference */}
          <div className="mt-8 border-t border-zinc-100 pt-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900">
                Supported Classification Languages &amp; ID3 TLAN Mapping
              </span>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {TARGET_LANGUAGES.length} languages
              </span>
            </div>
            <div className="mt-3 max-h-56 overflow-y-auto pr-2 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3 lg:grid-cols-5">
              {TARGET_LANGUAGES.map((lang) => (
                <div
                  key={lang.name}
                  className="flex items-baseline justify-between border-b border-zinc-100 py-1.5 text-xs"
                >
                  <span className="truncate font-medium text-slate-800 pr-2">{lang.name}</span>
                  <span className="font-mono text-[11px] text-slate-500 shrink-0">
                    {lang.name === 'Mexican' ? 'spa / mex' : lang.iso639_2}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Populated Workbench
  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="mx-auto max-w-[1440px] px-6 py-6 space-y-5"
    >
      {/* Library & Model Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white px-5 py-3.5">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-900">
            <span className="truncate">{rootFolderName || 'Music Library'}</span>
            <span aria-hidden="true" className="text-zinc-300">·</span>
            <span className="font-mono text-xs font-normal text-slate-600 tabular-nums whitespace-nowrap">
              {tracks.length} tracks
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
            <span>{classifiedCount} classified</span>
            <span aria-hidden="true">·</span>
            <span>{taggedCount} tagged</span>
            <span aria-hidden="true">·</span>
            <span>{reviewCount} review</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[11px]">
              {modelProgress.status === 'loading'
                ? `Downloading ${modelConfig.modelId.split('/')[1]} (${modelProgress.progress ?? 0}%)`
                : modelProgress.status === 'ready'
                ? `Model ready (${modelProgress.backend?.toUpperCase() || 'WASM'})`
                : modelProgress.status === 'error'
                ? `Model error: ${modelProgress.error}`
                : `Model standby (${modelConfig.modelId.split('/')[1]})`}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isBatchRunning ? (
            <button
              type="button"
              onClick={onStopBatch}
              className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 transition-colors hover:bg-red-100 whitespace-nowrap shrink-0"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>Stop Queue</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onRunBatchClassify}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Classify All Pending</span>
            </button>
          )}

          {!isBatchRunning && reviewCount > 0 && (
            <button
              type="button"
              onClick={() => onReclassifyIds(reviewIds)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-800 transition-colors hover:bg-amber-100 whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Re-classify Review ({reviewCount})</span>
            </button>
          )}

          {readyToWriteCount > 0 && (
            <button
              type="button"
              disabled={isBatchRunning}
              onClick={onBatchWriteTags}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <HardDrive className="h-3.5 w-3.5" />
              <span>
                {hasDiskWriteAccess
                  ? `Write ${readyToWriteCount} Tags to Disk`
                  : `Prepare ${readyToWriteCount} Tagged Files`}
              </span>
            </button>
          )}

          {zipReadyCount > 0 && (
            <button
              type="button"
              onClick={onExportZip}
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-zinc-50 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export ZIP ({zipReadyCount})</span>
            </button>
          )}

          {classifiedCount > 0 && (
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-zinc-50 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
          )}

          <button
            type="button"
            disabled={isBatchRunning}
            onClick={onClearLibrary}
            title="Clear current library queue"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-zinc-50 hover:text-slate-900 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Model Download Progress Bar (only rendered while downloading) */}
      {modelProgress.status === 'loading' && (
        <div className="rounded-xl border border-zinc-200 bg-white px-5 py-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-800">
              Caching on-device ONNX weights ({modelProgress.file || 'initializing...'})
            </span>
            <span className="font-mono text-slate-600 tabular-nums">
              {modelProgress.progress ?? 0}%
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
            <div
              className="h-full rounded-full bg-blue-700 transition-all duration-200"
              style={{ width: `${modelProgress.progress ?? 5}%` }}
            />
          </div>
        </div>
      )}

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-7 xl:col-span-8">
          <TrackTable
            tracks={filteredTracks}
            selectedTrackId={selectedTrack?.id ?? null}
            onSelectTrack={onSelectTrack}
            selectedIds={selectedIds}
            onToggleSelectId={onToggleSelectId}
            onToggleSelectAll={onToggleSelectAll}
            onClearSelection={onClearSelection}
            onBulkAssignLanguage={onBulkAssignLanguage}
            onReclassifyIds={onReclassifyIds}
            isBatchRunning={isBatchRunning}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            languageFilter={languageFilter}
            onLanguageFilterChange={setLanguageFilter}
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
          />
        </div>

        <div className="lg:col-span-5 xl:col-span-4">
          <TrackInspector
            track={selectedTrack}
            settings={settings}
            hasDiskWriteHandle={hasDiskWriteAccess}
            onAssignLanguage={onAssignLanguage}
            onClassifySingle={onClassifySingle}
            onWriteSingleTag={onWriteSingleTag}
          />
        </div>
      </div>
    </div>
  );
}
