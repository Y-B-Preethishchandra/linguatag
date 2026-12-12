import { parseBlob } from 'music-metadata';
import { ID3Writer } from 'browser-id3-writer';
import JSZip from 'jszip';
import type { AudioFormat, TaggingSettings, TargetLanguage, TrackItem, TrackMetadata } from '../types';
import { getTlanValue } from './languages';

export const SUPPORTED_AUDIO_EXTENSIONS = new Set([
  'mp3',
  'm4a',
  'flac',
  'wav',
  'ogg',
  'aac',
]);

export function detectAudioFormat(fileName: string): AudioFormat {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'mp3') return 'mp3';
  if (ext === 'm4a') return 'm4a';
  if (ext === 'flac') return 'flac';
  if (ext === 'wav') return 'wav';
  if (ext === 'ogg') return 'ogg';
  if (ext === 'aac') return 'aac';
  return 'other';
}

export function isSupportedAudioFile(fileName: string): boolean {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  return SUPPORTED_AUDIO_EXTENSIONS.has(ext);
}

/**
 * Reads existing ID3 / MP4 / Vorbis metadata and cover art from an audio File.
 */
export async function readTrackMetadata(file: File): Promise<TrackMetadata> {
  const fallbackTitle = file.name.replace(/\.[^.]+$/, '');
  try {
    const parsed = await parseBlob(file, { duration: true });
    const common = parsed.common;
    const format = parsed.format;

    let existingTlan: string | undefined;
    let existingTxxxLanguage: string | undefined;

    for (const tagGroup of Object.values(parsed.native)) {
      for (const tag of tagGroup) {
        if (tag.id === 'TLAN' && typeof tag.value === 'string') {
          existingTlan = tag.value;
        } else if (
          tag.id === 'TXXX:LANGUAGE' ||
          tag.id === 'TXXX:Language' ||
          tag.id === 'TXXX:language'
        ) {
          if (typeof tag.value === 'string') {
            existingTxxxLanguage = tag.value;
          }
        }
      }
    }

    let coverDataUrl: string | undefined;
    let coverBytes: Uint8Array | undefined;
    let coverMime: string | undefined;

    if (common.picture && common.picture.length > 0) {
      const pic = common.picture[0];
      coverBytes = pic.data;
      coverMime = pic.format;
      const copy = new Uint8Array(pic.data.byteLength);
      copy.set(pic.data);
      const blob = new Blob([copy.buffer], { type: pic.format });
      coverDataUrl = URL.createObjectURL(blob);
    }

    const trackNo =
      common.trackNumber != null
        ? common.trackTotal
          ? `${common.trackNumber}/${common.trackTotal}`
          : `${common.trackNumber}`
        : undefined;

    const lyricsText =
      common.lyrics && common.lyrics.length > 0
        ? common.lyrics.map((l) => l.text).filter(Boolean).join('\n')
        : undefined;

    return {
      title: common.title || fallbackTitle,
      artist: common.artist || common.artists?.join(', ') || 'Unknown Artist',
      album: common.album || 'Unknown Album',
      albumArtist: common.albumArtist,
      year: common.year,
      genre: common.genres,
      trackNumber: trackNo,
      composer: common.composers?.join(', '),
      existingLanguage: common.language || existingTxxxLanguage || existingTlan,
      existingTlan,
      existingTxxxLanguage,
      durationSec: format.duration || 0,
      bitrate: format.bitrate ? Math.round(format.bitrate / 1000) : undefined,
      sampleRate: format.sampleRate,
      codec: format.codec,
      coverDataUrl,
      coverBytes,
      coverMime,
      lyrics: lyricsText,
    };
  } catch {
    return {
      title: fallbackTitle,
      artist: 'Unknown Artist',
      album: 'Unknown Album',
      durationSec: 0,
    };
  }
}

function applyMetadataFrames(
  writer: ID3Writer,
  track: TrackItem,
  language: TargetLanguage,
  settings: TaggingSettings,
): void {
  const meta = track.metadata;

  if (meta.title) writer.setFrame('TIT2', meta.title);
  if (meta.artist && meta.artist !== 'Unknown Artist') {
    writer.setFrame('TPE1', meta.artist.split(/,\s*/).filter(Boolean));
  }
  if (meta.album && meta.album !== 'Unknown Album') {
    writer.setFrame('TALB', meta.album);
  }
  if (meta.albumArtist) writer.setFrame('TPE2', meta.albumArtist);
  if (meta.year) writer.setFrame('TYER', meta.year);
  if (meta.trackNumber) writer.setFrame('TRCK', meta.trackNumber);
  if (meta.genre && meta.genre.length > 0) writer.setFrame('TCON', meta.genre);
  if (meta.composer) {
    writer.setFrame('TCOM', meta.composer.split(/,\s*/).filter(Boolean));
  }

  if (meta.coverBytes && meta.coverBytes.byteLength > 0) {
    const coverBuf = meta.coverBytes.buffer.slice(
      meta.coverBytes.byteOffset,
      meta.coverBytes.byteOffset + meta.coverBytes.byteLength,
    ) as ArrayBuffer;
    writer.setFrame('APIC', {
      type: 3,
      data: coverBuf,
      description: 'Cover',
      useUnicodeEncoding: false,
    });
  }

  const tlanValue = getTlanValue(language, settings);
  writer.setFrame('TLAN', tlanValue);

  if (settings.writeTxxxLanguage) {
    writer.setFrame('TXXX', {
      description: 'LANGUAGE',
      value: language,
    });
  }

  if (settings.writeCommentSummary && track.classification) {
    const pct = Math.round(track.classification.confidence * 100);
    writer.setFrame('COMM', {
      description: 'LinguaTag',
      text: `Language classified on-device as ${language} (${pct}% confidence)`,
      language: tlanValue.length === 3 ? tlanValue.toLowerCase() : 'eng',
    });
  }
}

function buildTaggedWavBuffer(
  originalBuffer: ArrayBuffer,
  track: TrackItem,
  language: TargetLanguage,
  settings: TaggingSettings,
): ArrayBuffer {
  const bytes = new Uint8Array(originalBuffer);
  const view = new DataView(originalBuffer);
  const decoder = new TextDecoder('ascii');

  if (
    bytes.byteLength < 12 ||
    decoder.decode(bytes.subarray(0, 4)) !== 'RIFF' ||
    decoder.decode(bytes.subarray(8, 12)) !== 'WAVE'
  ) {
    throw new Error('Not a standard RIFF WAVE file');
  }

  const keptChunks: Uint8Array[] = [bytes.subarray(0, 12)];
  let offset = 12;
  while (offset + 8 <= bytes.byteLength) {
    const chunkId = decoder.decode(bytes.subarray(offset, offset + 4));
    const chunkSize = view.getUint32(offset + 4, true);
    const paddedEnd = Math.min(bytes.byteLength, offset + 8 + chunkSize + (chunkSize % 2));
    if (chunkId.toLowerCase() !== 'id3 ') {
      keptChunks.push(bytes.subarray(offset, paddedEnd));
    }
    if (paddedEnd <= offset) break;
    offset = paddedEnd;
  }

  const writer = new ID3Writer(new ArrayBuffer(0));
  applyMetadataFrames(writer, track, language, settings);
  const id3Payload = new Uint8Array(writer.addTag());

  const chunkHeader = new Uint8Array(8);
  chunkHeader.set([0x69, 0x64, 0x33, 0x20], 0); // 'id3 '
  new DataView(chunkHeader.buffer).setUint32(4, id3Payload.byteLength, true);
  const padSize = id3Payload.byteLength % 2;

  const totalLen =
    keptChunks.reduce((sum, c) => sum + c.byteLength, 0) +
    chunkHeader.byteLength +
    id3Payload.byteLength +
    padSize;
  const out = new Uint8Array(totalLen);
  let cursor = 0;
  for (const chunk of keptChunks) {
    out.set(chunk, cursor);
    cursor += chunk.byteLength;
  }
  out.set(chunkHeader, cursor);
  cursor += chunkHeader.byteLength;
  out.set(id3Payload, cursor);

  new DataView(out.buffer).setUint32(4, out.byteLength - 8, true);
  return out.buffer;
}

/**
 * Writes an ID3v2.3 tag with TLAN and optional TXXX:LANGUAGE / COMM frames
 * into an MP3 or RIFF WAV ArrayBuffer while preserving existing metadata and album art.
 */
export async function buildTaggedMp3Buffer(
  track: TrackItem,
  language: TargetLanguage,
  settings: TaggingSettings,
): Promise<ArrayBuffer> {
  const originalBuffer = await track.file.arrayBuffer();
  if (track.format === 'wav') {
    return buildTaggedWavBuffer(originalBuffer, track, language, settings);
  }
  const writer = new ID3Writer(originalBuffer);
  applyMetadataFrames(writer, track, language, settings);
  return writer.addTag();
}

/**
 * Writes the tagged buffer directly to disk via File System Access API
 * when a writable FileSystemFileHandle is available (macOS local browser).
 */
export async function writeBufferToDisk(
  fileHandle: FileSystemFileHandle,
  buffer: ArrayBuffer,
): Promise<void> {
  const writable = await fileHandle.createWritable();
  await writable.write(buffer);
  await writable.close();
}

export function triggerSingleFileDownload(buffer: ArrayBuffer, fileName: string): void {
  const isWav = fileName.toLowerCase().endsWith('.wav');
  const blob = new Blob([buffer], { type: isWav ? 'audio/wav' : 'audio/mpeg' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}

export async function exportTaggedLibraryZip(tracks: TrackItem[]): Promise<void> {
  const zip = new JSZip();
  let count = 0;

  for (const track of tracks) {
    if (track.taggedBuffer) {
      zip.file(track.relativePath || track.fileName, track.taggedBuffer);
      count++;
    }
  }

  if (count === 0) return;

  const content = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(content);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `linguatag-tagged-library-${new Date().toISOString().slice(0, 10)}.zip`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}

function escapeCsvCell(val: string | number | undefined): string {
  const s = val == null ? '' : String(val);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportLibraryCsvReport(tracks: TrackItem[], settings: TaggingSettings): void {
  const headers = [
    'Relative Path',
    'Title',
    'Artist',
    'Album',
    'Format',
    'Duration (s)',
    'Existing Language',
    'Detected Language',
    'Assigned Language',
    'TLAN Tag',
    'Confidence (%)',
    'Instrumental Likelihood (%)',
    'Status',
    'Heard Excerpt',
  ];

  const rows = tracks.map((t) => {
    const finalLang = t.assignedLanguage || t.classification?.language || '';
    const tlan = finalLang ? getTlanValue(finalLang, settings) : '';
    const conf = t.classification ? Math.round(t.classification.confidence * 100) : '';
    const noSpeech =
      typeof t.classification?.noSpeechProb === 'number'
        ? Math.round(t.classification.noSpeechProb * 100)
        : '';

    return [
      t.relativePath,
      t.metadata.title,
      t.metadata.artist,
      t.metadata.album,
      t.format.toUpperCase(),
      Math.round(t.metadata.durationSec || 0),
      t.metadata.existingLanguage || '',
      t.classification?.language || '',
      finalLang,
      tlan,
      conf,
      noSpeech,
      t.status,
      t.classification?.transcript || '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `linguatag-report-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}
