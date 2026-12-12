import { useState } from 'react';
import type { TaggingSettings } from '../types';
import { TARGET_LANGUAGES, getTlanValue } from '../lib/languages';

interface Id3RulesViewProps {
  settings: TaggingSettings;
  onChangeSettings: (next: TaggingSettings) => void;
}

export function Id3RulesView({ settings, onChangeSettings }: Id3RulesViewProps) {
  const [langQuery, setLangQuery] = useState('');

  const filteredLanguages = TARGET_LANGUAGES.filter((lang) => {
    if (!langQuery.trim()) return true;
    const q = langQuery.trim().toLowerCase();
    return (
      lang.name.toLowerCase().includes(q) ||
      lang.iso639_2.toLowerCase().includes(q) ||
      lang.whisperCode.toLowerCase().includes(q) ||
      lang.family.toLowerCase().includes(q)
    );
  });

  return (
    <div className="mx-auto max-w-4xl px-6 py-8 space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          ID3v2.3 Language Tagging Rules
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Configure how classified languages map into binary ID3v2.3 frames (<span className="font-mono">TLAN</span> and <span className="font-mono">TXXX:LANGUAGE</span>) for Apple Music, Rekordbox, Serato, and VLC.
        </p>
      </div>

      <div className="rounded-xl border border-zinc-200 bg-white divide-y divide-zinc-100">
        {/* TLAN Format */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="max-w-lg">
            <div className="text-sm font-medium text-slate-900">
              TLAN Frame Value Format
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              ID3v2 specification defines <span className="font-mono">TLAN</span> as three-letter ISO 639-2 codes (e.g. <span className="font-mono">kan</span>, <span className="font-mono">hin</span>), while some DJ players expect full English names.
            </p>
          </div>
          <select
            aria-label="TLAN Frame Value Format"
            value={settings.tlanFormat}
            onChange={(e) =>
              onChangeSettings({
                ...settings,
                tlanFormat: e.target.value as TaggingSettings['tlanFormat'],
              })
            }
            className="h-9 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="iso639_2">ISO 639-2 Codes (eng, spa, tam, hin...)</option>
            <option value="full_name">Full Language Name (English, Tamil, Hindi...)</option>
          </select>
        </div>

        {/* Mexican TLAN mapping */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="max-w-lg">
            <div className="text-sm font-medium text-slate-900">
              Mexican Track <span className="font-mono">TLAN</span> Code
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              ISO 639-2 shares <span className="font-mono">spa</span> for Mexican Spanish. Pair <span className="font-mono">spa</span> with <span className="font-mono">TXXX:LANGUAGE=Mexican</span> for strict players, or write custom <span className="font-mono">mex</span>.
            </p>
          </div>
          <select
            aria-label="Mexican Track TLAN Code"
            value={settings.mexicanTlanMode}
            onChange={(e) =>
              onChangeSettings({
                ...settings,
                mexicanTlanMode: e.target.value as TaggingSettings['mexicanTlanMode'],
              })
            }
            className="h-9 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="spa_plus_txxx">spa (with TXXX:LANGUAGE = Mexican)</option>
            <option value="mex_custom">mex (custom TLAN code)</option>
          </select>
        </div>

        {/* TXXX:LANGUAGE toggle */}
        <div className="flex items-center justify-between gap-4 px-5 py-4">
          <div>
            <div className="text-sm font-medium text-slate-900">
              Write <span className="font-mono">TXXX:LANGUAGE</span> Frame
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Embeds the exact human-readable label (e.g. &ldquo;Mexican&rdquo;, &ldquo;Malayalam&rdquo;, &ldquo;Marathi&rdquo;) alongside <span className="font-mono">TLAN</span>.
            </p>
          </div>
          <input
            type="checkbox"
            aria-label="Write TXXX:LANGUAGE Frame"
            checked={settings.writeTxxxLanguage}
            onChange={(e) =>
              onChangeSettings({ ...settings, writeTxxxLanguage: e.target.checked })
            }
            className="h-4 w-4 accent-blue-700"
          />
        </div>

        {/* Comment summary toggle */}
        <div className="flex items-center justify-between gap-4 px-5 py-4">
          <div>
            <div className="text-sm font-medium text-slate-900">
              Write <span className="font-mono">COMM</span> Confidence Note
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Adds a brief ID3 comment noting the detected language and model confidence score.
            </p>
          </div>
          <input
            type="checkbox"
            aria-label="Write COMM Confidence Note"
            checked={settings.writeCommentSummary}
            onChange={(e) =>
              onChangeSettings({ ...settings, writeCommentSummary: e.target.checked })
            }
            className="h-4 w-4 accent-blue-700"
          />
        </div>

        {/* Skip already tagged */}
        <div className="flex items-center justify-between gap-4 px-5 py-4">
          <div>
            <div className="text-sm font-medium text-slate-900">
              Skip Tracks With Existing Language Tags
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Leaves files untouched during batch classification if <span className="font-mono">TLAN</span> or <span className="font-mono">TXXX:LANGUAGE</span> is already populated.
            </p>
          </div>
          <input
            type="checkbox"
            aria-label="Skip Tracks With Existing Language Tags"
            checked={settings.skipAlreadyTagged}
            onChange={(e) =>
              onChangeSettings({ ...settings, skipAlreadyTagged: e.target.checked })
            }
            className="h-4 w-4 accent-blue-700"
          />
        </div>

        {/* Auto tag on classify */}
        <div className="flex items-center justify-between gap-4 px-5 py-4">
          <div>
            <div className="text-sm font-medium text-slate-900">
              Auto-Write MP3 Tags After Classification
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Automatically writes ID3 tags to disk (when directory write access is active) or prepares tagged buffers whenever confidence meets the threshold.
            </p>
          </div>
          <input
            type="checkbox"
            aria-label="Auto-Write MP3 Tags After Classification"
            checked={settings.autoTagOnClassify}
            onChange={(e) =>
              onChangeSettings({ ...settings, autoTagOnClassify: e.target.checked })
            }
            className="h-4 w-4 accent-blue-700"
          />
        </div>

        {/* Confidence Threshold */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div>
            <div className="text-sm font-medium text-slate-900">
              Review Confidence Threshold
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Tracks scoring below this threshold are flagged as &ldquo;Review&rdquo; instead of auto-tagging.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              aria-label="Review Confidence Threshold"
              min={0.3}
              max={0.85}
              step={0.05}
              value={settings.confidenceThreshold}
              onChange={(e) =>
                onChangeSettings({
                  ...settings,
                  confidenceThreshold: Number(e.target.value),
                })
              }
              className="w-36 accent-blue-700"
            />
            <span className="w-10 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
              {Math.round(settings.confidenceThreshold * 100)}%
            </span>
          </div>
        </div>
      </div>

      {/* Live Output Mapping Table */}
      <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-900">
            Resulting ID3v2.3 Frame Mapping ({filteredLanguages.length})
          </h3>
          <input
            type="text"
            value={langQuery}
            onChange={(e) => setLangQuery(e.target.value)}
            placeholder="Filter languages or ISO codes..."
            className="h-8 w-56 rounded-lg border border-zinc-200 bg-white px-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div className="max-h-96 overflow-y-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 bg-zinc-50 text-[11px] font-medium text-slate-500 border-b border-zinc-200">
              <tr>
                <th className="py-2.5 pl-5 pr-3">Language</th>
                <th className="px-3 py-2.5">Family</th>
                <th className="px-3 py-2.5 font-mono">Whisper</th>
                <th className="px-3 py-2.5 font-mono">TLAN Frame</th>
                <th className="py-2.5 pl-3 pr-5 font-mono">TXXX:LANGUAGE</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {filteredLanguages.map((lang) => (
                <tr key={lang.name}>
                  <td className="py-2.5 pl-5 pr-3 font-medium text-slate-900">
                    {lang.name}
                  </td>
                  <td className="px-3 py-2.5 text-slate-500">{lang.family}</td>
                  <td className="px-3 py-2.5 font-mono text-slate-500">
                    {lang.whisperCode}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-slate-900">
                    {getTlanValue(lang.name, settings)}
                  </td>
                  <td className="py-2.5 pl-3 pr-5 font-mono text-slate-600">
                    {settings.writeTxxxLanguage ? lang.name : 'Disabled'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
