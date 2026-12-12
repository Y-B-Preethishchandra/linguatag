import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  HardDrive,
  Music2,
  Pause,
  Play,
  RefreshCw,
} from 'lucide-react';
import type {
  TaggingSettings,
  TargetLanguage,
  TrackItem,
} from '../types';
import { TARGET_LANGUAGES, getTlanValue } from '../lib/languages';

interface TrackInspectorProps {
  track: TrackItem | null;
  settings: TaggingSettings;
  hasDiskWriteHandle: boolean;
  onAssignLanguage: (trackId: string, language: TargetLanguage) => void;
  onClassifySingle: (trackId: string) => void;
  onWriteSingleTag: (trackId: string) => void;
}

function formatTime(sec: number): string {
  if (!sec || !Number.isFinite(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function TrackInspector({
  track,
  settings,
  hasDiskWriteHandle,
  onAssignLanguage,
  onClassifySingle,
  onWriteSingleTag,
}: TrackInspectorProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showAllScores, setShowAllScores] = useState(false);

  const audioUrl = useMemo(() => {
    if (!track) return null;
    return URL.createObjectURL(track.file);
  }, [track]);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(track?.metadata.durationSec || 0);
    setShowAllScores(false);
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl, track?.id, track?.metadata.durationSec]);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    }
  };

  const handleSeek = (ratio: number) => {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    audio.currentTime = Math.max(0, Math.min(duration, ratio * duration));
    setCurrentTime(audio.currentTime);
  };

  if (!track) {
    return (
      <div className="flex h-full min-h-[420px] flex-col items-center justify-center rounded-xl border border-zinc-200 bg-white p-8 text-center">
        <Music2 className="mb-3 h-7 w-7 text-slate-300" />
        <h3 className="text-sm font-semibold text-slate-900">No track selected</h3>
        <p className="mt-1 max-w-xs text-xs text-slate-500 leading-relaxed">
          Select any audio file from the library queue to inspect its waveform, ML language probabilities, and ID3v2.3 tags.
        </p>
      </div>
    );
  }

  const effectiveLang =
    track.assignedLanguage || track.classification?.language || 'English';
  const tlanPreview = getTlanValue(effectiveLang, settings);
  const effectiveDuration = duration || track.metadata.durationSec || 1;
  const sampleWin = track.classification?.sampleWindow;

  const isProcessing = track.status === 'decoding' || track.status === 'analyzing';

  return (
    <div className="flex flex-col rounded-xl border border-zinc-200 bg-white divide-y divide-zinc-100">
      {/* Track Header */}
      <div className="flex items-start gap-3.5 p-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
          {track.metadata.coverDataUrl ? (
            <img
              src={track.metadata.coverDataUrl}
              alt={`${track.metadata.album} cover`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            <Music2 className="h-6 w-6 text-slate-400" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-semibold text-slate-900">
            {track.metadata.title}
          </h3>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
            <span className="truncate">{track.metadata.artist}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{track.metadata.album}</span>
            {track.metadata.bitrate && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{track.metadata.bitrate} kbps</span>
              </>
            )}
          </div>
          <div className="mt-1 truncate font-mono text-[11px] text-slate-400">
            {track.relativePath}
          </div>
        </div>
      </div>

      {/* Audio Audition & Vocal Window Waveform */}
      <div className="p-4">
        {audioUrl && (
          <audio
            ref={audioRef}
            src={audioUrl}
            onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
            onLoadedMetadata={() =>
              setDuration(audioRef.current?.duration || track.metadata.durationSec || 0)
            }
            onEnded={() => setIsPlaying(false)}
          />
        )}

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause track' : 'Play track'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-slate-800 transition-colors hover:bg-zinc-50"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4 translate-x-0.5" />
            )}
          </button>

          <div
            role="slider"
            tabIndex={0}
            aria-label="Audio playback scrub"
            aria-valuemin={0}
            aria-valuemax={Math.round(effectiveDuration)}
            aria-valuenow={Math.round(currentTime)}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = (e.clientX - rect.left) / rect.width;
              handleSeek(ratio);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') handleSeek((currentTime + 5) / effectiveDuration);
              if (e.key === 'ArrowLeft') handleSeek((currentTime - 5) / effectiveDuration);
            }}
            className="relative flex h-10 flex-1 cursor-pointer items-center gap-[2px] rounded-md bg-zinc-50 px-1.5"
          >
            {(track.waveform.length > 0
              ? track.waveform
              : Array.from({ length: 64 }, () => 0.22)
            ).map((amp, i, arr) => {
              const barRatio = i / arr.length;
              const barSec = barRatio * effectiveDuration;
              const played = barSec <= currentTime;
              const inSampleWindow =
                sampleWin && barSec >= sampleWin[0] && barSec <= sampleWin[1];
              return (
                <div
                  key={i}
                  className={`flex-1 rounded-xs transition-colors ${
                    played
                      ? 'bg-blue-700'
                      : inSampleWindow
                      ? 'bg-blue-300'
                      : 'bg-zinc-300'
                  }`}
                  style={{ height: `${Math.max(14, Math.round(amp * 92))}%` }}
                />
              );
            })}
          </div>

          <span className="w-20 text-right font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
            {formatTime(currentTime)} / {formatTime(effectiveDuration)}
          </span>
        </div>

        <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
          <span>
            {sampleWin
              ? `Vocal sample analyzed: ${sampleWin[0]}s – ${sampleWin[1]}s`
              : 'Vocal sample window selected on classification'}
          </span>
          {track.classification && (
            <span className="font-mono tabular-nums">
              {track.classification.inferenceMs} ms on-device
            </span>
          )}
        </div>
      </div>

      {/* On-Device ML Probability Breakdown */}
      <div className="p-4">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-semibold text-slate-900">
            On-Device Language Probabilities
          </h4>
          <button
            type="button"
            disabled={isProcessing}
            onClick={() => onClassifySingle(track.id)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${isProcessing ? 'animate-spin' : ''}`} />
            <span>{track.classification ? 'Re-classify' : 'Classify Track'}</span>
          </button>
        </div>

        {track.errorMessage && (
          <p className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {track.errorMessage}
          </p>
        )}

        {track.classification ? (
          <div className="mt-3 space-y-2">
            {(showAllScores
              ? track.classification.scores
              : track.classification.scores.slice(0, 8)
            ).map((item) => {
              const pct = Math.round(item.probability * 100);
              const isWinner = item.language === track.classification?.language;
              return (
                <div key={item.language} className="grid grid-cols-[96px_1fr_40px] items-center gap-2.5 text-xs">
                  <span
                    className={`truncate ${
                      isWinner ? 'font-semibold text-slate-900' : 'text-slate-600'
                    }`}
                  >
                    {item.language}
                  </span>
                  <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100">
                    <div
                      className={`h-full rounded-full transition-transform duration-200 ${
                        isWinner ? 'bg-blue-700' : 'bg-zinc-300'
                      }`}
                      style={{ width: `${Math.max(2, pct)}%` }}
                    />
                  </div>
                  <span className="text-right font-mono text-[11px] text-slate-600 tabular-nums">
                    {pct}%
                  </span>
                </div>
              );
            })}

            {track.classification.scores.length > 8 && (
              <button
                type="button"
                onClick={() => setShowAllScores((v) => !v)}
                className="pt-1 text-[11px] font-medium text-blue-700 hover:text-blue-800"
              >
                {showAllScores
                  ? 'Show top 8 languages'
                  : `Show all ${track.classification.scores.length} Whisper languages`}
              </button>
            )}

            {track.classification.transcript && (
              <div className="mt-3 rounded-lg bg-zinc-50 px-3 py-2.5">
                <div className="text-[11px] font-medium text-slate-500">
                  Heard Vocal Excerpt
                </div>
                <p className="mt-0.5 text-xs text-slate-700 leading-relaxed">
                  “{track.classification.transcript}”
                </p>
              </div>
            )}

            {track.classification.dialectReason && (
              <div className="text-[11px] text-slate-500">
                Spanish / Mexican signal: {track.classification.dialectReason}
              </div>
            )}

            {(track.classification.isLikelyInstrumental ||
              (typeof track.classification.noSpeechProb === 'number' &&
                track.classification.noSpeechProb > 0.55)) && (
              <div className="text-[11px] text-amber-700">
                {track.classification.isLikelyInstrumental
                  ? `Likely instrumental or minimal vocals (${Math.round((track.classification.noSpeechProb ?? 0.8) * 100)}% non-vocal signal) — held for review to avoid a false language tag.`
                  : `Low vocal clarity detected (${Math.round((track.classification.noSpeechProb ?? 0) * 100)}% non-vocal signal) — consider reviewing or switching to MMS-LID 126 / Whisper Large-v3 Turbo.`}
              </div>
            )}
          </div>
        ) : (
          <p className="mt-3 text-xs text-slate-500">
            {isProcessing
              ? 'Decoding vocal segment and running Whisper ONNX model...'
              : 'Not classified yet. Run classification on this track or the full queue.'}
          </p>
        )}
      </div>

      {/* ID3v2.3 Tag Assignment & Write */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-semibold text-slate-900">
            ID3v2.3 Language Tag Assignment
          </h4>
          {!track.id3Writable && (
            <span className="text-[11px] text-amber-700">
              Non-MP3 container ({track.format.toUpperCase()})
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <label htmlFor="manual-lang-select" className="text-xs text-slate-600 shrink-0">
            Target Language
          </label>
          <select
            id="manual-lang-select"
            value={effectiveLang}
            onChange={(e) =>
              onAssignLanguage(track.id, e.target.value as TargetLanguage)
            }
            className="h-9 flex-1 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            {TARGET_LANGUAGES.map((lang) => (
              <option key={lang.name} value={lang.name}>
                {lang.name} ({lang.nativeLabel})
              </option>
            ))}
          </select>
        </div>

        {/* Exact ID3 Frame Preview */}
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-[11px] text-slate-700 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-slate-500">TLAN (Language)</span>
            <span className="font-semibold text-slate-900">{tlanPreview}</span>
          </div>
          {settings.writeTxxxLanguage && (
            <div className="flex items-center justify-between">
              <span className="text-slate-500">TXXX:LANGUAGE</span>
              <span className="font-semibold text-slate-900">{effectiveLang}</span>
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Existing Metadata &amp; APIC</span>
            <span className="text-slate-700">Preserved</span>
          </div>
        </div>

        <button
          type="button"
          disabled={!track.id3Writable || isProcessing}
          onClick={() => onWriteSingleTag(track.id)}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
        >
          {track.status === 'tagged' ? (
            <>
              <Check className="h-4 w-4" />
              <span>
                {hasDiskWriteHandle && track.fileHandle
                  ? 'Re-write ID3 Tag to Disk'
                  : `Download Tagged ${track.format.toUpperCase()} Again`}
              </span>
            </>
          ) : hasDiskWriteHandle && track.fileHandle ? (
            <>
              <HardDrive className="h-4 w-4" />
              <span>Write ID3 Tag to Disk</span>
            </>
          ) : (
            <>
              <Download className="h-4 w-4" />
              <span>Write ID3 &amp; Download {track.format.toUpperCase()}</span>
            </>
          )}
        </button>

        {!track.id3Writable && (
          <p className="text-[11px] text-slate-500 leading-relaxed">
            In-browser binary ID3v2.3 writing supports MP3 and WAV files. For {track.format.toUpperCase()} tracks, classification runs normally and you can tag files losslessly with the macOS CLI script.
          </p>
        )}
      </div>
    </div>
  );
}
