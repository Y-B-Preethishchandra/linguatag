import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ModelConfig,
  TaggingSettings,
  TargetLanguage,
  TrackItem,
  WorkerModelProgress,
} from './types';
import { decodeAudioForModel } from './lib/audioDecoder';
import {
  buildTaggedMp3Buffer,
  exportLibraryCsvReport,
  exportTaggedLibraryZip,
  triggerSingleFileDownload,
  writeBufferToDisk,
} from './lib/id3Engine';
import {
  hydrateTrackEntries,
  pickDirectoryWithHandles,
  scanDroppedItems,
  scanFileList,
  supportsFileSystemAccessWrite,
  type ScannedFileEntry,
} from './lib/fileScanner';
import { mlClient } from './lib/mlClient';
import { TopBar, type ActiveTab } from './components/TopBar';
import { LibraryWorkbench } from './components/LibraryWorkbench';
import { ModelSettingsView } from './components/ModelSettingsView';
import { Id3RulesView } from './components/Id3RulesView';

const SETTINGS_STORAGE_KEY = 'linguatag.taggingSettings.v1';
const MODEL_STORAGE_KEY = 'linguatag.modelConfig.v2';

const DEFAULT_SETTINGS: TaggingSettings = {
  tlanFormat: 'iso639_2',
  mexicanTlanMode: 'spa_plus_txxx',
  writeTxxxLanguage: true,
  writeCommentSummary: false,
  autoTagOnClassify: false,
  skipAlreadyTagged: false,
  confidenceThreshold: 0.45,
};

const DEFAULT_MODEL_CONFIG: ModelConfig = {
  modelId: 'onnx-community/whisper-tiny',
  preferWebGPU: true,
  sampleDurationSec: 60,
};

function loadStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('scanner');
  const [rootFolderName, setRootFolderName] = useState<string | null>(null);
  const [tracks, setTracks] = useState<TrackItem[]>([]);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [hasDiskWriteAccess, setHasDiskWriteAccess] = useState(false);
  const [isBatchRunning, setIsBatchRunning] = useState(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);

  const [settings, setSettings] = useState<TaggingSettings>(() =>
    loadStoredJson(SETTINGS_STORAGE_KEY, DEFAULT_SETTINGS),
  );
  const [modelConfig, setModelConfig] = useState<ModelConfig>(() =>
    loadStoredJson(MODEL_STORAGE_KEY, DEFAULT_MODEL_CONFIG),
  );
  const [modelProgress, setModelProgress] = useState<WorkerModelProgress>({
    status: 'idle',
  });

  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const filesInputRef = useRef<HTMLInputElement | null>(null);
  const batchStopRef = useRef(false);
  const tracksRef = useRef<TrackItem[]>(tracks);
  tracksRef.current = tracks;

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(MODEL_STORAGE_KEY, JSON.stringify(modelConfig));
    } catch {
      // ignore storage quota errors
    }
  }, [modelConfig]);

  useEffect(() => {
    return mlClient.onProgress((prog) => {
      setModelProgress(prog);
    });
  }, []);

  const ingestScannedEntries = useCallback(
    async (rootName: string, entries: ScannedFileEntry[], diskWritable: boolean) => {
      if (entries.length === 0) {
        setScanNotice(
          'No supported audio files (.mp3, .m4a, .flac, .wav, .ogg, .aac) were found in that folder.',
        );
        return;
      }
      setScanNotice(`Reading tags from ${entries.length} audio file(s)...`);
      const hydrated = await hydrateTrackEntries(entries);
      setRootFolderName(rootName);
      setTracks(hydrated);
      setSelectedTrackId(hydrated[0]?.id ?? null);
      setSelectedIds(new Set());
      setHasDiskWriteAccess(diskWritable);
      setActiveTab('scanner');
      setScanNotice(null);
    },
    [],
  );

  const handlePickFolder = useCallback(async () => {
    if (supportsFileSystemAccessWrite()) {
      try {
        const { rootName, entries } = await pickDirectoryWithHandles();
        await ingestScannedEntries(rootName, entries, true);
        return;
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        // Fallback to <input webkitdirectory> if browser blocked directory picker
      }
    }
    folderInputRef.current?.click();
  }, [ingestScannedEntries]);

  const handlePickFiles = useCallback(() => {
    filesInputRef.current?.click();
  }, []);

  const handleDropItems = useCallback(
    async (items: DataTransferItemList) => {
      const { rootName, entries } = await scanDroppedItems(items);
      await ingestScannedEntries(rootName, entries, false);
    },
    [ingestScannedEntries],
  );

  const updateTrack = useCallback(
    (trackId: string, updater: (prev: TrackItem) => TrackItem) => {
      setTracks((prev) =>
        prev.map((item) => (item.id === trackId ? updater(item) : item)),
      );
    },
    [],
  );

  const classifySingleTrack = useCallback(
    async (trackId: string) => {
      const target = tracksRef.current.find((t) => t.id === trackId);
      if (!target) return;

      updateTrack(trackId, (t) => ({
        ...t,
        status: 'decoding',
        errorMessage: undefined,
      }));

      try {
        const decoded = await decodeAudioForModel(
          target.file,
          modelConfig.sampleDurationSec,
        );

        updateTrack(trackId, (t) => ({
          ...t,
          waveform: decoded.waveform,
          metadata: {
            ...t.metadata,
            durationSec: t.metadata.durationSec || decoded.durationSec,
          },
          status: 'analyzing',
        }));

        const classification = await mlClient.classifyAudio({
          pcm16k: decoded.pcm16k,
          sampleWindow: decoded.sampleWindow,
          acoustic: decoded.acoustic,
          metadata: target.metadata,
          fileName: target.fileName,
          config: modelConfig,
        });

        const meetsThreshold =
          classification.confidence >= settings.confidenceThreshold &&
          !classification.isLikelyInstrumental;

        let taggedBuffer: ArrayBuffer | undefined;
        let finalStatus: TrackItem['status'] = meetsThreshold
          ? 'classified'
          : 'needs_review';
        let taggedAt: string | undefined;

        if (settings.autoTagOnClassify && meetsThreshold && target.id3Writable) {
          taggedBuffer = await buildTaggedMp3Buffer(
            target,
            classification.language,
            settings,
          );
          if (target.fileHandle) {
            await writeBufferToDisk(target.fileHandle, taggedBuffer);
          }
          finalStatus = 'tagged';
          taggedAt = new Date().toISOString();
        }

        updateTrack(trackId, (t) => ({
          ...t,
          classification,
          assignedLanguage: classification.language,
          status: finalStatus,
          taggedBuffer: taggedBuffer ?? t.taggedBuffer,
          taggedAt: taggedAt ?? t.taggedAt,
          metadata:
            finalStatus === 'tagged'
              ? { ...t.metadata, existingLanguage: classification.language }
              : t.metadata,
        }));
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        updateTrack(trackId, (t) => ({
          ...t,
          status: 'error',
          errorMessage: msg,
        }));
      }
    },
    [modelConfig, settings, updateTrack],
  );

  const handleRunBatchClassify = useCallback(async () => {
    batchStopRef.current = false;
    setIsBatchRunning(true);

    try {
      const queue = tracksRef.current.filter((t) => {
        if (settings.skipAlreadyTagged && t.metadata.existingLanguage) {
          return false;
        }
        return t.status === 'pending' || t.status === 'error';
      });

      for (const item of queue) {
        if (batchStopRef.current) break;
        await classifySingleTrack(item.id);
      }
    } finally {
      setIsBatchRunning(false);
    }
  }, [classifySingleTrack, settings.skipAlreadyTagged]);

  const handleStopBatch = useCallback(() => {
    batchStopRef.current = true;
  }, []);

  const handleReclassifyIds = useCallback(
    async (ids: string[]) => {
      if (ids.length === 0) return;
      batchStopRef.current = false;
      setIsBatchRunning(true);
      try {
        for (const id of ids) {
          if (batchStopRef.current) break;
          await classifySingleTrack(id);
        }
      } finally {
        setIsBatchRunning(false);
      }
    },
    [classifySingleTrack],
  );

  const handleToggleSelectId = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleToggleSelectAll = useCallback((filteredIds: string[]) => {
    setSelectedIds((prev) => {
      const allSelected =
        filteredIds.length > 0 && filteredIds.every((id) => prev.has(id));
      const next = new Set(prev);
      if (allSelected) {
        for (const id of filteredIds) next.delete(id);
      } else {
        for (const id of filteredIds) next.add(id);
      }
      return next;
    });
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  const handleBulkAssignLanguage = useCallback(
    (ids: string[], language: TargetLanguage) => {
      const targetSet = new Set(ids);
      setTracks((prev) =>
        prev.map((t) =>
          targetSet.has(t.id)
            ? {
                ...t,
                assignedLanguage: language,
                status: t.status === 'needs_review' || t.status === 'pending' ? 'classified' : t.status,
              }
            : t,
        ),
      );
    },
    [],
  );

  const handleAssignLanguage = useCallback(
    (trackId: string, language: TargetLanguage) => {
      updateTrack(trackId, (t) => ({
        ...t,
        assignedLanguage: language,
        status: t.status === 'needs_review' ? 'classified' : t.status,
      }));
    },
    [updateTrack],
  );

  const handleWriteSingleTag = useCallback(
    async (trackId: string) => {
      const target = tracksRef.current.find((t) => t.id === trackId);
      if (!target || !target.id3Writable) return;
      const lang =
        target.assignedLanguage || target.classification?.language || 'English';

      try {
        const buffer = await buildTaggedMp3Buffer(target, lang, settings);
        if (hasDiskWriteAccess && target.fileHandle) {
          await writeBufferToDisk(target.fileHandle, buffer);
        } else {
          triggerSingleFileDownload(buffer, target.fileName);
        }

        updateTrack(trackId, (t) => ({
          ...t,
          assignedLanguage: lang,
          taggedBuffer: buffer,
          taggedAt: new Date().toISOString(),
          status: 'tagged',
          metadata: {
            ...t.metadata,
            existingLanguage: lang,
          },
        }));
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        updateTrack(trackId, (t) => ({
          ...t,
          status: 'error',
          errorMessage: `Failed to write ID3 tag: ${msg}`,
        }));
      }
    },
    [hasDiskWriteAccess, settings, updateTrack],
  );

  const handleBatchWriteTags = useCallback(async () => {
    setIsBatchRunning(true);
    try {
      const candidates = tracksRef.current.filter(
        (t) =>
          t.id3Writable &&
          (t.status === 'classified' || t.status === 'needs_review') &&
          Boolean(t.assignedLanguage || t.classification?.language),
      );

      for (const item of candidates) {
        const lang =
          item.assignedLanguage || item.classification?.language || 'English';
        const buffer = await buildTaggedMp3Buffer(item, lang, settings);
        if (hasDiskWriteAccess && item.fileHandle) {
          await writeBufferToDisk(item.fileHandle, buffer);
        }
        updateTrack(item.id, (t) => ({
          ...t,
          assignedLanguage: lang,
          taggedBuffer: buffer,
          taggedAt: new Date().toISOString(),
          status: 'tagged',
          metadata: {
            ...t.metadata,
            existingLanguage: lang,
          },
        }));
      }
    } finally {
      setIsBatchRunning(false);
    }
  }, [hasDiskWriteAccess, settings, updateTrack]);

  const handleExportZip = useCallback(async () => {
    await exportTaggedLibraryZip(tracksRef.current);
  }, []);

  const handleExportCsv = useCallback(() => {
    exportLibraryCsvReport(tracksRef.current, settings);
  }, [settings]);

  const handleClearLibrary = useCallback(() => {
    for (const t of tracksRef.current) {
      if (t.metadata.coverDataUrl) {
        URL.revokeObjectURL(t.metadata.coverDataUrl);
      }
    }
    setTracks([]);
    setRootFolderName(null);
    setSelectedTrackId(null);
    setSelectedIds(new Set());
    setHasDiskWriteAccess(false);
  }, []);

  const handlePreloadModel = useCallback(async () => {
    try {
      await mlClient.loadModel(modelConfig);
    } catch (err) {
      setModelProgress({
        status: 'error',
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }, [modelConfig]);

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-900">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onPickFolder={handlePickFolder}
      />

      {/* Hidden Directory & File Inputs for Universal Browser / Safari / Iframe Support */}
      <input
        ref={(el) => {
          folderInputRef.current = el;
          if (el) {
            el.setAttribute('webkitdirectory', '');
            el.setAttribute('directory', '');
          }
        }}
        type="file"
        multiple
        className="hidden"
        onChange={async (e) => {
          if (e.target.files?.length) {
            const { rootName, entries } = scanFileList(e.target.files);
            await ingestScannedEntries(rootName, entries, false);
          }
          e.target.value = '';
        }}
      />
      <input
        ref={filesInputRef}
        type="file"
        multiple
        accept=".mp3,.m4a,.flac,.wav,.ogg,.aac,audio/*"
        className="hidden"
        onChange={async (e) => {
          if (e.target.files?.length) {
            const { rootName, entries } = scanFileList(e.target.files);
            await ingestScannedEntries(rootName, entries, false);
          }
          e.target.value = '';
        }}
      />

      {scanNotice && (
        <div className="mx-auto max-w-[1440px] px-6 pt-4">
          <div className="rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-xs text-slate-700">
            {scanNotice}
          </div>
        </div>
      )}

      <main>
        {activeTab === 'scanner' && (
          <LibraryWorkbench
            rootFolderName={rootFolderName}
            tracks={tracks}
            selectedTrackId={selectedTrackId}
            onSelectTrack={setSelectedTrackId}
            selectedIds={selectedIds}
            onToggleSelectId={handleToggleSelectId}
            onToggleSelectAll={handleToggleSelectAll}
            onClearSelection={handleClearSelection}
            onBulkAssignLanguage={handleBulkAssignLanguage}
            onReclassifyIds={handleReclassifyIds}
            onExportCsv={handleExportCsv}
            hasDiskWriteAccess={hasDiskWriteAccess}
            isBatchRunning={isBatchRunning}
            modelProgress={modelProgress}
            modelConfig={modelConfig}
            settings={settings}
            onPickFolder={handlePickFolder}
            onPickFiles={handlePickFiles}
            onDropItems={handleDropItems}
            onRunBatchClassify={handleRunBatchClassify}
            onStopBatch={handleStopBatch}
            onBatchWriteTags={handleBatchWriteTags}
            onExportZip={handleExportZip}
            onClearLibrary={handleClearLibrary}
            onAssignLanguage={handleAssignLanguage}
            onClassifySingle={classifySingleTrack}
            onWriteSingleTag={handleWriteSingleTag}
          />
        )}

        {activeTab === 'model' && (
          <ModelSettingsView
            config={modelConfig}
            progress={modelProgress}
            onChangeConfig={setModelConfig}
            onPreloadModel={handlePreloadModel}
          />
        )}

        {activeTab === 'rules' && (
          <Id3RulesView
            settings={settings}
            onChangeSettings={setSettings}
          />
        )}
      </main>
    </div>
  );
}
