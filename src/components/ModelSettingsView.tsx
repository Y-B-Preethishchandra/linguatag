import { useState } from 'react';
import { CheckCircle2, Cpu, Download, FileCode2, Trash2 } from 'lucide-react';
import type { ModelConfig, WhisperModelId, WorkerModelProgress } from '../types';
import { downloadCliScript, exportAppSourceZip } from '../lib/sourceBundleExporter';

interface ModelSettingsViewProps {
  config: ModelConfig;
  progress: WorkerModelProgress;
  onChangeConfig: (next: ModelConfig) => void;
  onPreloadModel: () => void;
}

const MODEL_OPTIONS: {
  id: WhisperModelId;
  title: string;
  sizeLabel: string;
  notes: string;
}[] = [
  {
    id: 'Xenova/mms-lid-126',
    title: 'Meta MMS-LID 126 · Dedicated Acoustic Language Classifier',
    sizeLabel: '~667 MB (q4)',
    notes: 'Best for eliminating false positives. Unlike Whisper (ASR), MMS-LID is trained exclusively on Wav2Vec2 acoustic language classification across 126 languages, making it especially strong on Indian (Tamil, Telugu, Kannada, Malayalam, Hindi, Marathi) and heavy-instrumental vocals.',
  },
  {
    id: 'onnx-community/whisper-large-v3-turbo',
    title: 'Whisper Large-v3 Turbo · 32-Layer Encoder + Transcripts',
    sizeLabel: '~759 MB (q4)',
    notes: 'Major accuracy jump over Whisper Small. Pairs the 1.55B Whisper Large-v3 encoder (trained on 5M hours) with a fast pruned 4-layer decoder plus <|nospeech|> gating so instrumental intros/bridges do not misclassify.',
  },
  {
    id: 'onnx-community/whisper-medium-ONNX',
    title: 'Whisper Medium Multilingual',
    sizeLabel: '~460 MB (q4)',
    notes: '769M-parameter Whisper tier offering sharper vocal separation than Whisper Small while remaining lighter than Large-v3 Turbo.',
  },
  {
    id: 'onnx-community/whisper-small',
    title: 'Whisper Small Multilingual',
    sizeLabel: '~260 MB quantized',
    notes: '244M parameters. Faster than Medium/Turbo, though noisy mixes or quiet singing can cause occasional false positives compared to MMS-LID or Large-v3 Turbo.',
  },
  {
    id: 'onnx-community/whisper-base',
    title: 'Whisper Base Multilingual',
    sizeLabel: '~85 MB quantized',
    notes: 'Lightweight 74M model suitable for quick triage on clean vocal mixes.',
  },
  {
    id: 'onnx-community/whisper-tiny',
    title: 'Whisper Tiny Multilingual',
    sizeLabel: '~45 MB quantized',
    notes: 'Fastest download and inference across all 99 Whisper languages + Mexican; best for quick testing or low-RAM environments.',
  },
];

export function ModelSettingsView({
  config,
  progress,
  onChangeConfig,
  onPreloadModel,
}: ModelSettingsViewProps) {
  const [cacheClearedMsg, setCacheClearedMsg] = useState<string | null>(null);
  const [isExportingZip, setIsExportingZip] = useState(false);

  const handleDownloadZip = async () => {
    setIsExportingZip(true);
    try {
      await exportAppSourceZip();
    } finally {
      setIsExportingZip(false);
    }
  };

  const handleClearCache = async () => {
    try {
      if ('caches' in window) {
        const names = await caches.keys();
        for (const name of names) {
          if (name.toLowerCase().includes('transformers')) {
            await caches.delete(name);
          }
        }
      }
      setCacheClearedMsg('Cleared cached ONNX model weights from browser storage.');
      setTimeout(() => setCacheClearedMsg(null), 4000);
    } catch {
      setCacheClearedMsg('Unable to clear browser cache storage in this context.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-6 py-8 space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          On-Device ML Model &amp; Vocal Pipeline
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          All audio decoding and Whisper ONNX inference run locally in your browser Web Worker. Weights are downloaded once and cached offline.
        </p>
      </div>

      {/* Model Tier Selection */}
      <div className="rounded-xl border border-zinc-200 bg-white divide-y divide-zinc-100">
        <div className="px-5 py-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Multilingual Whisper Architecture
          </h3>
        </div>

        {MODEL_OPTIONS.map((opt) => {
          const selected = config.modelId === opt.id;
          return (
            <label
              key={opt.id}
              className={`flex cursor-pointer items-start gap-4 px-5 py-4 transition-colors ${
                selected ? 'bg-blue-50/50' : 'hover:bg-zinc-50'
              }`}
            >
              <input
                type="radio"
                name="whisper-model"
                checked={selected}
                onChange={() => onChangeConfig({ ...config, modelId: opt.id })}
                className="mt-1 h-4 w-4 accent-blue-700"
              />
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {opt.title}
                  </span>
                  <span className="font-mono text-xs text-slate-500">
                    {opt.sizeLabel}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  {opt.notes}
                </p>
                <div className="mt-1 font-mono text-[11px] text-slate-400">
                  {opt.id}
                </div>
              </div>
            </label>
          );
        })}
      </div>

      {/* Execution & Sampling Controls */}
      <div className="rounded-xl border border-zinc-200 bg-white divide-y divide-zinc-100">
        <div className="flex items-center justify-between gap-4 px-5 py-4">
          <div>
            <div className="text-sm font-medium text-slate-900">
              Prefer WebGPU Acceleration
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Uses Apple Silicon GPU shaders when supported by Chrome/Edge, falling back to multi-threaded WebAssembly automatically.
            </p>
          </div>
          <input
            type="checkbox"
            aria-label="Prefer WebGPU Acceleration"
            checked={config.preferWebGPU}
            onChange={(e) =>
              onChangeConfig({ ...config, preferWebGPU: e.target.checked })
            }
            className="h-4 w-4 accent-blue-700"
          />
        </div>

        <div className="flex items-center justify-between gap-4 px-5 py-4">
          <div>
            <div className="text-sm font-medium text-slate-900">
              Vocal Sample Window Duration
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Length of the highest-vocal-energy excerpt extracted from each track. Windows longer than 30s run across sequential 30s Whisper chunks and combine probabilities.
            </p>
          </div>
          <select
            aria-label="Vocal Sample Window Duration"
            value={config.sampleDurationSec}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                sampleDurationSec: Number(e.target.value),
              })
            }
            className="h-9 rounded-lg border border-zinc-200 bg-white px-3 font-mono text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value={15}>15 sec</option>
            <option value={30}>30 sec</option>
            <option value={45}>45 sec</option>
            <option value={60}>60 sec (1 min)</option>
          </select>
        </div>

        {/* Model Load & Cache Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-2.5 text-xs text-slate-700">
            {progress.status === 'ready' ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>
                  Ready in memory ({progress.backend?.toUpperCase() || 'WASM'})
                </span>
              </>
            ) : progress.status === 'loading' ? (
              <>
                <Cpu className="h-4 w-4 text-blue-700 animate-pulse shrink-0" />
                <span>
                  Downloading {progress.file || 'weights'} ({progress.progress ?? 0}%)
                </span>
              </>
            ) : (
              <>
                <Cpu className="h-4 w-4 text-slate-400 shrink-0" />
                <span>Model loads automatically when classification starts</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleClearCache}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-zinc-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Cache</span>
            </button>
            <button
              type="button"
              disabled={progress.status === 'loading'}
              onClick={onPreloadModel}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Pre-load Model Now</span>
            </button>
          </div>
        </div>
      </div>

      {cacheClearedMsg && (
        <p className="text-xs font-medium text-emerald-700">{cacheClearedMsg}</p>
      )}

      {/* Local Source Code & macOS CLI Download */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Download App Code &amp; macOS CLI Script
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Export the full web application + local Node.js script (<span className="font-mono text-slate-700">scripts/linguatag-macos.mjs</span>) to run directly against folders on macOS.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => downloadCliScript()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-zinc-50 whitespace-nowrap shrink-0"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              <span>Download CLI (.mjs)</span>
            </button>
            <button
              type="button"
              disabled={isExportingZip}
              onClick={handleDownloadZip}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{isExportingZip ? 'Bundling ZIP...' : 'Download Full Code (.zip)'}</span>
            </button>
          </div>
        </div>

        <pre className="overflow-x-auto rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3 font-mono text-[11px] leading-relaxed text-slate-700">
{`npm install
node scripts/linguatag-macos.mjs ~/Music --only-languages tamil,telugu,hindi`}
        </pre>
      </div>
    </div>
  );
}
