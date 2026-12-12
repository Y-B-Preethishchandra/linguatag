#!/usr/bin/env node
/**
 * LinguaTag macOS Local CLI
 * Recursively scans a music directory, classifies each track's language on-device
 * using Whisper ONNX (@huggingface/transformers), and writes ID3v2.3 TLAN + TXXX:LANGUAGE
 * tags in-place to MP3 files while preserving existing metadata and album artwork.
 *
 * Usage:
 *   node scripts/linguatag-macos.mjs "/Users/you/Music/MyLibrary"
 *   node scripts/linguatag-macos.mjs ~/Music --only-languages tamil,telugu,hindi
 *   node scripts/linguatag-macos.mjs ~/Music --only-language english --only-language mexican
 *   node scripts/linguatag-macos.mjs ~/Music --model onnx-community/whisper-base --dry-run
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  AutoModelForAudioClassification,
  AutoProcessor,
  Tensor,
  WhisperForConditionalGeneration,
} from '@huggingface/transformers';
import { parseFile } from 'music-metadata';
import { ID3Writer } from 'browser-id3-writer';

const execFileAsync = promisify(execFile);

const AUDIO_EXTS = new Set(['.mp3', '.m4a', '.flac', '.wav', '.ogg', '.aac']);
const CODE_TO_LANG = {
  en: { name: 'English', iso: 'eng' },
  zh: { name: 'Chinese', iso: 'zho' },
  de: { name: 'German', iso: 'deu' },
  es: { name: 'Spanish', iso: 'spa' },
  ru: { name: 'Russian', iso: 'rus' },
  ko: { name: 'Korean', iso: 'kor' },
  fr: { name: 'French', iso: 'fra' },
  ja: { name: 'Japanese', iso: 'jpn' },
  pt: { name: 'Portuguese', iso: 'por' },
  tr: { name: 'Turkish', iso: 'tur' },
  pl: { name: 'Polish', iso: 'pol' },
  ca: { name: 'Catalan', iso: 'cat' },
  nl: { name: 'Dutch', iso: 'nld' },
  ar: { name: 'Arabic', iso: 'ara' },
  sv: { name: 'Swedish', iso: 'swe' },
  it: { name: 'Italian', iso: 'ita' },
  id: { name: 'Indonesian', iso: 'ind' },
  hi: { name: 'Hindi', iso: 'hin' },
  fi: { name: 'Finnish', iso: 'fin' },
  vi: { name: 'Vietnamese', iso: 'vie' },
  he: { name: 'Hebrew', iso: 'heb' },
  uk: { name: 'Ukrainian', iso: 'ukr' },
  el: { name: 'Greek', iso: 'ell' },
  ms: { name: 'Malay', iso: 'msa' },
  cs: { name: 'Czech', iso: 'ces' },
  ro: { name: 'Romanian', iso: 'ron' },
  da: { name: 'Danish', iso: 'dan' },
  hu: { name: 'Hungarian', iso: 'hun' },
  ta: { name: 'Tamil', iso: 'tam' },
  no: { name: 'Norwegian', iso: 'nor' },
  th: { name: 'Thai', iso: 'tha' },
  ur: { name: 'Urdu', iso: 'urd' },
  hr: { name: 'Croatian', iso: 'hrv' },
  bg: { name: 'Bulgarian', iso: 'bul' },
  lt: { name: 'Lithuanian', iso: 'lit' },
  la: { name: 'Latin', iso: 'lat' },
  mi: { name: 'Maori', iso: 'mri' },
  ml: { name: 'Malayalam', iso: 'mal' },
  cy: { name: 'Welsh', iso: 'cym' },
  sk: { name: 'Slovak', iso: 'slk' },
  te: { name: 'Telugu', iso: 'tel' },
  fa: { name: 'Persian', iso: 'fas' },
  lv: { name: 'Latvian', iso: 'lav' },
  bn: { name: 'Bengali', iso: 'ben' },
  sr: { name: 'Serbian', iso: 'srp' },
  az: { name: 'Azerbaijani', iso: 'aze' },
  sl: { name: 'Slovenian', iso: 'slv' },
  kn: { name: 'Kannada', iso: 'kan' },
  et: { name: 'Estonian', iso: 'est' },
  mk: { name: 'Macedonian', iso: 'mkd' },
  br: { name: 'Breton', iso: 'bre' },
  eu: { name: 'Basque', iso: 'eus' },
  is: { name: 'Icelandic', iso: 'isl' },
  hy: { name: 'Armenian', iso: 'hye' },
  ne: { name: 'Nepali', iso: 'nep' },
  mn: { name: 'Mongolian', iso: 'mon' },
  bs: { name: 'Bosnian', iso: 'bos' },
  kk: { name: 'Kazakh', iso: 'kaz' },
  sq: { name: 'Albanian', iso: 'sqi' },
  sw: { name: 'Swahili', iso: 'swa' },
  gl: { name: 'Galician', iso: 'glg' },
  mr: { name: 'Marathi', iso: 'mar' },
  pa: { name: 'Punjabi', iso: 'pan' },
  si: { name: 'Sinhala', iso: 'sin' },
  km: { name: 'Khmer', iso: 'khm' },
  sn: { name: 'Shona', iso: 'sna' },
  yo: { name: 'Yoruba', iso: 'yor' },
  so: { name: 'Somali', iso: 'som' },
  af: { name: 'Afrikaans', iso: 'afr' },
  oc: { name: 'Occitan', iso: 'oci' },
  ka: { name: 'Georgian', iso: 'kat' },
  be: { name: 'Belarusian', iso: 'bel' },
  tg: { name: 'Tajik', iso: 'tgk' },
  sd: { name: 'Sindhi', iso: 'snd' },
  gu: { name: 'Gujarati', iso: 'guj' },
  am: { name: 'Amharic', iso: 'amh' },
  yi: { name: 'Yiddish', iso: 'yid' },
  lo: { name: 'Lao', iso: 'lao' },
  uz: { name: 'Uzbek', iso: 'uzb' },
  fo: { name: 'Faroese', iso: 'fao' },
  ht: { name: 'Haitian Creole', iso: 'hat' },
  ps: { name: 'Pashto', iso: 'pus' },
  tk: { name: 'Turkmen', iso: 'tuk' },
  nn: { name: 'Nynorsk', iso: 'nno' },
  mt: { name: 'Maltese', iso: 'mlt' },
  sa: { name: 'Sanskrit', iso: 'san' },
  lb: { name: 'Luxembourgish', iso: 'ltz' },
  my: { name: 'Myanmar', iso: 'mya' },
  bo: { name: 'Tibetan', iso: 'bod' },
  tl: { name: 'Tagalog', iso: 'tgl' },
  mg: { name: 'Malagasy', iso: 'mlg' },
  as: { name: 'Assamese', iso: 'asm' },
  tt: { name: 'Tatar', iso: 'tat' },
  haw: { name: 'Hawaiian', iso: 'haw' },
  ln: { name: 'Lingala', iso: 'lin' },
  ha: { name: 'Hausa', iso: 'hau' },
  ba: { name: 'Bashkir', iso: 'bak' },
  jw: { name: 'Javanese', iso: 'jav' },
  su: { name: 'Sundanese', iso: 'sun' },
};

const WHISPER_CODES = Object.keys(CODE_TO_LANG);

const MEXICAN_MARKERS = [
  'mexico', 'méxico', 'mexicano', 'sinaloa', 'jalisco', 'guadalajara',
  'monterrey', 'corrido', 'corridos', 'banda', 'mariachi', 'norteño',
  'norteno', 'ranchera', 'sierreño', 'tumbado', 'compa', 'plebe',
  'morro', 'güey', 'chido', 'chamba', 'troca', 'rancho', 'cuate',
  'ándale', 'órale', 'carnal', 'tequila', 'mezcal', 'charro',
];

const LANGUAGE_ALIASES = {
  mexican: 'Mexican',
  mex: 'Mexican',
  'es-mx': 'Mexican',
};
for (const [code, spec] of Object.entries(CODE_TO_LANG)) {
  LANGUAGE_ALIASES[spec.name.toLowerCase()] = spec.name;
  LANGUAGE_ALIASES[spec.iso.toLowerCase()] = spec.name;
  LANGUAGE_ALIASES[code.toLowerCase()] = spec.name;
}

const MMS_ISO3_TO_WHISPER = {
  ...Object.fromEntries(Object.entries(CODE_TO_LANG).map(([code, spec]) => [spec.iso, code])),
  cmn: 'zh',
  yue: 'zh',
  zlm: 'ms',
  swh: 'sw',
  nob: 'no',
  npi: 'ne',
  jav: 'jw',
  lvs: 'lv',
  arb: 'ar',
  pes: 'fa',
  als: 'sq',
  azj: 'az',
  uzn: 'uz',
  ekk: 'et',
};

function addLanguageFilter(targetList, rawValue) {
  const tokens = rawValue
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);

  if (tokens.length === 0) {
    console.error('Empty language filter value provided.');
    process.exit(1);
  }

  for (const token of tokens) {
    const canonical = LANGUAGE_ALIASES[token];
    if (!canonical) {
      console.error(
        `Unknown language "${token}". Pass any Whisper language name or code (e.g. english, spanish, mexican, french, japanese, tamil, hindi).`,
      );
      process.exit(1);
    }
    if (!targetList.includes(canonical)) {
      targetList.push(canonical);
    }
  }
}

function parseArgs(argv) {
  const opts = {
    dir: '',
    model: 'onnx-community/whisper-tiny',
    dryRun: false,
    skipTagged: false,
    backup: false,
    forceInstrumental: false,
    reportPath: null,
    tlanFormat: 'iso', // 'iso' | 'name'
    mexicanTlan: 'spa', // 'spa' | 'mex'
    threshold: 0.45,
    onlyLanguages: [],
    sampleSeconds: 60,
    help: false,
  };

  const langFlags = new Set([
    '--only-language',
    '--only-languages',
    '--language',
    '--languages',
    '--only',
  ]);

  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--skip-tagged') opts.skipTagged = true;
    else if (arg === '--backup') opts.backup = true;
    else if (arg === '--force-instrumental') opts.forceInstrumental = true;
    else if (arg === '--report' && argv[i + 1]) opts.reportPath = argv[++i];
    else if (arg === '--model' && argv[i + 1]) opts.model = argv[++i];
    else if (arg === '--tlan-format' && argv[i + 1]) opts.tlanFormat = argv[++i];
    else if (arg === '--mexican-tlan' && argv[i + 1]) opts.mexicanTlan = argv[++i];
    else if (arg === '--threshold' && argv[i + 1]) opts.threshold = Number(argv[++i]);
    else if (arg === '--sample-seconds' && argv[i + 1]) {
      const secs = Number(argv[++i]);
      if (Number.isFinite(secs) && secs >= 10) opts.sampleSeconds = secs;
    } else if (arg.includes('=')) {
      const eqIdx = arg.indexOf('=');
      const flag = arg.slice(0, eqIdx);
      const val = arg.slice(eqIdx + 1);
      if (langFlags.has(flag)) {
        addLanguageFilter(opts.onlyLanguages, val);
      } else if (flag === '--model') opts.model = val;
      else if (flag === '--report') opts.reportPath = val;
      else if (flag === '--tlan-format') opts.tlanFormat = val;
      else if (flag === '--mexican-tlan') opts.mexicanTlan = val;
      else if (flag === '--threshold') opts.threshold = Number(val);
      else if (flag === '--sample-seconds') {
        const secs = Number(val);
        if (Number.isFinite(secs) && secs >= 10) opts.sampleSeconds = secs;
      }
    } else if (langFlags.has(arg) && argv[i + 1]) {
      addLanguageFilter(opts.onlyLanguages, argv[++i]);
    } else if (!arg.startsWith('--') && !opts.dir) {
      opts.dir = arg;
    }
  }

  return opts;
}

function walkAudioFiles(rootDir) {
  const results = [];
  function walk(current) {
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (AUDIO_EXTS.has(ext)) results.push(fullPath);
      }
    }
  }
  walk(rootDir);
  return results;
}

async function decodeTo16kPcm(filePath, sampleSeconds = 60) {
  const tmpWav = path.join(
    os.tmpdir(),
    `linguatag-${Date.now()}-${Math.random().toString(36).slice(2)}.wav`,
  );

  try {
    const ext = path.extname(filePath).toLowerCase();
    // On macOS, /usr/bin/afconvert handles mp3, m4a, aac, wav, aiff natively.
    // Fallback to ffmpeg for flac/ogg or non-macOS systems.
    if (process.platform === 'darwin' && ext !== '.flac' && ext !== '.ogg') {
      await execFileAsync('/usr/bin/afconvert', [
        '-f', 'WAVE',
        '-d', 'LEI16@16000',
        '-c', '1',
        filePath,
        tmpWav,
      ]);
    } else {
      await execFileAsync('ffmpeg', [
        '-y', '-i', filePath,
        '-ar', '16000', '-ac', '1', '-f', 'wav',
        tmpWav,
      ]);
    }

    const buf = fs.readFileSync(tmpWav);
    // Find 'data' chunk in WAV header
    let offset = 12;
    let dataOffset = 44;
    let dataSize = buf.length - 44;
    while (offset + 8 <= buf.length) {
      const chunkId = buf.toString('ascii', offset, offset + 4);
      const chunkSize = buf.readUInt32LE(offset + 4);
      if (chunkId === 'data') {
        dataOffset = offset + 8;
        dataSize = chunkSize;
        break;
      }
      offset += 8 + chunkSize;
    }

    const sampleCount = Math.floor(Math.min(dataSize, buf.length - dataOffset) / 2);
    const fullPcm = new Float32Array(sampleCount);
    for (let i = 0; i < sampleCount; i++) {
      fullPcm[i] = buf.readInt16LE(dataOffset + i * 2) / 32768;
    }

    // Multi-region vocal-rich sampling across early & late halves on longer tracks
    const windowSamples = 16000 * sampleSeconds;
    const scoreRange = (start, winLen) => {
      let rmsSum = 0;
      let lowEnergySum = 0;
      let vocalDiffSum = 0;
      let lowAcc = fullPcm[start] || 0;
      let prev = lowAcc;
      let count = 0;
      for (let i = start; i < start + winLen && i < fullPcm.length; i += 16) {
        const val = fullPcm[i];
        lowAcc = lowAcc * 0.85 + val * 0.15;
        const highComp = val - lowAcc;
        rmsSum += val * val;
        lowEnergySum += lowAcc * lowAcc;
        vocalDiffSum += Math.abs(highComp - (prev - lowAcc));
        prev = val;
        count++;
      }
      const totalRms = Math.sqrt(rmsSum / Math.max(1, count));
      const lowRms = Math.sqrt(lowEnergySum / Math.max(1, count));
      const vocalArticulation = vocalDiffSum / Math.max(1, count);
      const vocalRatio = vocalArticulation / Math.max(0.01, lowRms + totalRms);
      return vocalArticulation * 0.6 + totalRms * 0.25 + vocalRatio * 0.15;
    };

    const bestInRange = (minS, maxS, winLen) => {
      if (maxS <= minS) return minS;
      const step = Math.max(16000 * 2, Math.floor((maxS - minS) / 6));
      let bestStart = minS;
      let bestScore = -1;
      for (let s = minS; s <= maxS; s += step) {
        const sc = scoreRange(s, winLen);
        if (sc > bestScore) {
          bestScore = sc;
          bestStart = s;
        }
      }
      return bestStart;
    };

    let segment = fullPcm;
    if (fullPcm.length > windowSamples) {
      if (fullPcm.length >= windowSamples + 16000 * 25 && sampleSeconds >= 30) {
        const halfSamples = Math.floor(windowSamples / 2);
        const minS = 16000 * 8;
        const mid = Math.floor(fullPcm.length / 2);
        const r1Max = Math.max(minS, mid - halfSamples - 16000 * 2);
        const r2Min = Math.max(mid, r1Max + halfSamples + 16000 * 2);
        const r2Max = Math.max(r2Min, fullPcm.length - halfSamples - 16000 * 4);
        const s1 = bestInRange(minS, r1Max, halfSamples);
        const s2 = bestInRange(r2Min, r2Max, halfSamples);
        const merged = new Float32Array(halfSamples * 2);
        merged.set(fullPcm.subarray(s1, s1 + halfSamples), 0);
        merged.set(fullPcm.subarray(s2, s2 + halfSamples), halfSamples);
        segment = merged;
      } else {
        const minS = fullPcm.length > 16000 * (sampleSeconds + 15) ? 16000 * 8 : 0;
        const maxS = Math.max(minS, fullPcm.length - windowSamples);
        const bestStart = bestInRange(minS, maxS, windowSamples);
        segment = fullPcm.subarray(bestStart, bestStart + windowSamples);
      }
    }

    // Apply lightweight 120Hz 1-pole highpass filter so sub-bass kick/808 rumble doesn't mask sung vocals
    const conditioned = new Float32Array(segment.length);
    const alpha = 0.954; // ~120Hz cutoff at 16kHz
    let prevIn = 0;
    let prevOut = 0;
    let peak = 0;
    for (let i = 0; i < segment.length; i++) {
      const x = segment[i];
      const y = alpha * (prevOut + x - prevIn);
      prevIn = x;
      prevOut = y;
      conditioned[i] = y;
      const abs = Math.abs(y);
      if (abs > peak) peak = abs;
    }
    if (peak > 0.005 && peak < 0.7) {
      const gain = 0.8 / peak;
      for (let i = 0; i < conditioned.length; i++) conditioned[i] *= gain;
    }
    return conditioned;
  } finally {
    if (fs.existsSync(tmpWav)) fs.unlinkSync(tmpWav);
  }
}

function softmaxIndices(logits, indices) {
  let maxVal = -Infinity;
  for (const idx of indices) if (logits[idx] > maxVal) maxVal = logits[idx];
  const exps = indices.map((idx) => Math.exp(logits[idx] - maxVal));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;
  return exps.map((e) => e / sum);
}

function softmaxAll(logits) {
  let maxVal = -Infinity;
  for (let i = 0; i < logits.length; i++) if (logits[i] > maxVal) maxVal = logits[i];
  const exps = new Array(logits.length);
  let sum = 0;
  for (let i = 0; i < logits.length; i++) {
    const v = Math.exp(logits[i] - maxVal);
    exps[i] = v;
    sum += v;
  }
  const denom = sum || 1;
  return exps.map((v) => v / denom);
}

function buildId3TagBuffer(baseBuffer, parsedCommon, tlanValue, finalLanguage) {
  const writer = new ID3Writer(baseBuffer);
  const c = parsedCommon;
  if (c.title) writer.setFrame('TIT2', c.title);
  if (c.artist) writer.setFrame('TPE1', [c.artist]);
  if (c.album) writer.setFrame('TALB', c.album);
  if (c.albumArtist) writer.setFrame('TPE2', c.albumArtist);
  if (c.year) writer.setFrame('TYER', c.year);
  if (c.genres?.length) writer.setFrame('TCON', c.genres);
  if (c.picture?.length) {
    const pic = c.picture[0];
    writer.setFrame('APIC', {
      type: 3,
      data: Buffer.from(pic.data),
      description: 'Cover',
      useUnicodeEncoding: false,
    });
  }
  writer.setFrame('TLAN', tlanValue);
  writer.setFrame('TXXX', { description: 'LANGUAGE', value: finalLanguage });
  return Buffer.from(writer.addTag());
}

function writeWavId3Chunk(filePath, parsedCommon, tlanValue, finalLanguage) {
  const wavBuf = fs.readFileSync(filePath);
  if (
    wavBuf.length < 12 ||
    wavBuf.toString('ascii', 0, 4) !== 'RIFF' ||
    wavBuf.toString('ascii', 8, 12) !== 'WAVE'
  ) {
    throw new Error('Not a standard RIFF WAVE file');
  }

  // Strip any existing id3 / ID3 chunk and keep all audio/fmt chunks
  const keptChunks = [wavBuf.subarray(0, 12)];
  let offset = 12;
  while (offset + 8 <= wavBuf.length) {
    const chunkId = wavBuf.toString('ascii', offset, offset + 4);
    const chunkSize = wavBuf.readUInt32LE(offset + 4);
    const paddedEnd = Math.min(wavBuf.length, offset + 8 + chunkSize + (chunkSize % 2));
    if (chunkId.toLowerCase() !== 'id3 ') {
      keptChunks.push(wavBuf.subarray(offset, paddedEnd));
    }
    if (paddedEnd <= offset) break;
    offset = paddedEnd;
  }

  const id3Payload = buildId3TagBuffer(Buffer.alloc(0), parsedCommon, tlanValue, finalLanguage);
  const chunkHeader = Buffer.alloc(8);
  chunkHeader.write('id3 ', 0, 4, 'ascii');
  chunkHeader.writeUInt32LE(id3Payload.length, 4);
  const padByte = id3Payload.length % 2 === 1 ? Buffer.from([0]) : Buffer.alloc(0);

  const outBuf = Buffer.concat([...keptChunks, chunkHeader, id3Payload, padByte]);
  outBuf.writeUInt32LE(outBuf.length - 8, 4);
  fs.writeFileSync(filePath, outBuf);
}

async function checkFfmpegAvailable() {
  try {
    await execFileAsync('ffmpeg', ['-version']);
    return true;
  } catch {
    return false;
  }
}

async function writeFfmpegLanguageTag(filePath, ext, tlanValue, finalLanguage) {
  const tmpOut = path.join(
    path.dirname(filePath),
    `.linguatag-tmp-${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`,
  );
  try {
    const args = [
      '-y',
      '-i', filePath,
      '-map', '0',
      '-map_metadata', '0',
      '-c', 'copy',
      '-metadata', `language=${tlanValue}`,
      '-metadata:s:a:0', `language=${tlanValue}`,
    ];
    if (ext === '.flac' || ext === '.ogg') {
      args.push('-metadata', `LANGUAGE=${finalLanguage}`);
    }
    args.push(tmpOut);
    await execFileAsync('ffmpeg', args);
    const stat = fs.statSync(tmpOut);
    if (stat.size > 0) {
      fs.renameSync(tmpOut, filePath);
    }
  } finally {
    if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut);
  }
}

function printUsage() {
  console.log(
    [
      'Usage: node scripts/linguatag-macos.mjs <music-directory> [options]',
      '',
      'Options:',
      '  --only-languages <l1,l2,...>  Tag only tracks matching any listed language (repeatable;',
      '                                aliases: --only-language, --languages, --language, --only)',
      '  --model <id>                  Model ID (default: onnx-community/whisper-tiny)',
      '                                Higher-accuracy options:',
      '                                  Xenova/mms-lid-126 (best anti-false-positive LID)',
      '                                  onnx-community/whisper-large-v3-turbo (best Whisper)',
      '                                  onnx-community/whisper-medium-ONNX',
      '  --sample-seconds <sec>        Vocal window duration in seconds (default: 60)',
      '  --threshold <0..1>            Minimum confidence to write tags (default: 0.45)',
      '  --tlan-format <iso|name>      TLAN frame format (default: iso)',
      '  --mexican-tlan <spa|mex>      TLAN code for Mexican tracks (default: spa)',
      '  --skip-tagged                 Skip files that already have a language tag',
      '  --backup                      Save a .bak copy before modifying a file in-place',
      '  --force-instrumental          Write tags even when Whisper flags instrumental audio',
      '  --report <file.csv|json>      Save a classification & tagging report to disk',
      '  --dry-run                     Classify only without modifying files',
      '  -h, --help                    Show this help message',
      '',
      'Examples:',
      '  node scripts/linguatag-macos.mjs ~/Music --model Xenova/mms-lid-126 --backup',
      '  node scripts/linguatag-macos.mjs ~/Music --model onnx-community/whisper-large-v3-turbo --report audit.csv',
      '  node scripts/linguatag-macos.mjs ~/Music --only-languages tamil,telugu,hindi',
      '  node scripts/linguatag-macos.mjs ~/Music --only-language english --only-language spanish',
    ].join('\n'),
  );
}

async function main() {
  const opts = parseArgs(process.argv);
  if (opts.help || !opts.dir) {
    printUsage();
    process.exit(opts.help ? 0 : 1);
  }

  const resolvedDir = path.resolve(opts.dir.replace(/^~/, os.homedir()));
  if (!fs.existsSync(resolvedDir)) {
    console.error(`Directory not found: ${resolvedDir}`);
    process.exit(1);
  }

  const hasFfmpeg = await checkFfmpegAvailable();

  console.log(`\nScanning directory recursively: ${resolvedDir}`);
  if (opts.onlyLanguages.length > 0) {
    console.log(
      `Language filter active: tagging ONLY [${opts.onlyLanguages.join(', ')}] tracks.`,
    );
  }
  const files = walkAudioFiles(resolvedDir);
  console.log(`Found ${files.length} audio file(s).\n`);
  if (files.length === 0) return;

  const isMmsModel = opts.model.includes('mms-lid');
  const isHeavyWhisper = opts.model.includes('medium') || opts.model.includes('large');

  console.log(`Loading on-device model (${opts.model})...`);
  const processor = await AutoProcessor.from_pretrained(opts.model);
  const model = isMmsModel
    ? await AutoModelForAudioClassification.from_pretrained(opts.model, { dtype: 'q4' })
    : await WhisperForConditionalGeneration.from_pretrained(opts.model, {
        dtype: isHeavyWhisper ? { encoder_model: 'q4', decoder_model_merged: 'q4' } : 'q8',
      });
  console.log('Model ready.\n');

  const sotId = !isMmsModel ? model.generation_config.decoder_start_token_id : 0;
  const langToId = !isMmsModel ? model.generation_config.lang_to_id || {} : {};
  const allEntries = Object.entries(langToId);
  const allIds = allEntries.map(([, id]) => id);
  const noSpeechId =
    !isMmsModel && typeof model.generation_config.no_timestamps_token_id === 'number'
      ? model.generation_config.no_timestamps_token_id - 1
      : 50362;
  const evalIds = [...allIds, noSpeechId];

  const runStartedAt = Date.now();
  let taggedCount = 0;
  let skippedCount = 0;
  const languageCounts = new Map();
  const reportRows = [];

  for (let idx = 0; idx < files.length; idx++) {
    const filePath = files[idx];
    const rel = path.relative(resolvedDir, filePath);
    const ext = path.extname(filePath).toLowerCase();

    try {
      const parsed = await parseFile(filePath, { duration: true });
      const existingLang = parsed.common.language;
      if (opts.skipTagged && existingLang) {
        console.log(`[${idx + 1}/${files.length}] SKIP (already tagged: ${existingLang}) ${rel}`);
        skippedCount++;
        continue;
      }

      const pcm16k = await decodeTo16kPcm(filePath, opts.sampleSeconds);
      const chunkSec = isMmsModel ? 20 : 30;
      const CHUNK_SAMPLES = 16000 * chunkSec;
      const chunks = [];
      for (let offset = 0; offset < pcm16k.length; offset += CHUNK_SAMPLES) {
        const slice = pcm16k.subarray(offset, Math.min(pcm16k.length, offset + CHUNK_SAMPLES));
        if (chunks.length > 0 && slice.length < 16000 * 2) continue;
        chunks.push(slice);
      }
      if (chunks.length === 0) chunks.push(pcm16k);

      const aggregated = Object.fromEntries(WHISPER_CODES.map((c) => [c, 0]));
      let totalWeight = 0;
      let weightedNoSpeech = 0;
      let rmsWeightSum = 0;
      const chunkCandidates = [];

      if (isMmsModel) {
        const id2label = model.config?.id2label || {};
        for (const chunk of chunks) {
          let sqSum = 0;
          let count = 0;
          for (let i = 0; i < chunk.length; i += 16) {
            sqSum += chunk[i] * chunk[i];
            count++;
          }
          const weight = Math.max(0.15, Math.sqrt(sqSum / Math.max(1, count)));
          const inputs = await processor(chunk);
          const out = await model(inputs);
          const probs = softmaxAll(out.logits.data);
          for (let i = 0; i < probs.length; i++) {
            const iso3 = id2label[String(i)];
            const wCode = iso3 ? MMS_ISO3_TO_WHISPER[iso3.toLowerCase()] : null;
            if (wCode) aggregated[wCode] += probs[i] * weight;
          }
          totalWeight += weight;
        }
      } else {
        const decoderInputIds = new Tensor('int64', new BigInt64Array([BigInt(sotId)]), [1, 1]);
        for (const chunk of chunks) {
          let sqSum = 0;
          let count = 0;
          for (let i = 0; i < chunk.length; i += 16) {
            sqSum += chunk[i] * chunk[i];
            count++;
          }
          const rms = Math.sqrt(sqSum / Math.max(1, count));
          const rmsWeight = Math.max(0.15, rms);

          const inputs = await processor(chunk);
          const forwardOut = await model({
            input_features: inputs.input_features,
            decoder_input_ids: decoderInputIds,
          });

          const vocabSize = forwardOut.logits.dims.at(-1);
          const logits = forwardOut.logits.data.subarray(0, vocabSize);
          const probsWithNoSpeech = softmaxIndices(logits, evalIds);
          const noSpeechProb = probsWithNoSpeech[allIds.length] ?? 0;

          const allProbs = softmaxIndices(logits, allIds);
          const codeProbs = {};
          allEntries.forEach(([tok], i) => {
            const code = tok.replace(/^<\|/, '').replace(/\|>$/, '');
            const mapped = code === 'yue' ? 'zh' : code;
            codeProbs[mapped] = (codeProbs[mapped] || 0) + allProbs[i];
          });

          const vocalPresence = Math.max(0.08, 1 - noSpeechProb);
          const weight = Math.pow(vocalPresence, 2) * rmsWeight;
          for (const code of WHISPER_CODES) {
            aggregated[code] += (codeProbs[code] || 0) * weight;
          }
          totalWeight += weight;
          weightedNoSpeech += noSpeechProb * rmsWeight;
          rmsWeightSum += rmsWeight;
          chunkCandidates.push({ features: inputs.input_features, noSpeechProb });
        }
      }

      const avgProbs = Object.fromEntries(
        WHISPER_CODES.map((c) => [c, aggregated[c] / (totalWeight || 1)]),
      );
      const targetSum = WHISPER_CODES.reduce((acc, c) => acc + (avgProbs[c] || 0), 0) || 1e-6;
      let topCode = 'en';
      let topProb = -1;
      for (const code of WHISPER_CODES) {
        const p = (avgProbs[code] || 0) / targetSum;
        if (p > topProb) {
          topProb = p;
          topCode = code;
        }
      }

      const avgNoSpeech = !isMmsModel ? weightedNoSpeech / (rmsWeightSum || 1) : 0;
      if (!isMmsModel && avgNoSpeech > 0.5) {
        topProb *= Math.max(0.25, 1 - (avgNoSpeech - 0.5) * 1.1);
      }

      const transcriptParts = [];
      if (!isMmsModel) {
        chunkCandidates.sort((a, b) => a.noSpeechProb - b.noSpeechProb);
        for (const cand of chunkCandidates.slice(0, 2)) {
          const seqs = await model.generate({
            inputs: cand.features,
            language: topCode,
            task: 'transcribe',
            max_new_tokens: 32,
          });
          const text = (processor.batch_decode(seqs, { skip_special_tokens: true })[0] || '').trim();
          if (text) transcriptParts.push(text);
        }
      }
      const transcript = transcriptParts.join(' ');

      let finalLanguage = CODE_TO_LANG[topCode].name;
      let tlanCode = CODE_TO_LANG[topCode].iso;

      const lyricsText = (parsed.common.lyrics || []).map((l) => l.text).filter(Boolean).join(' ');
      if (topCode === 'es') {
        const haystack = `${transcript} ${lyricsText} ${parsed.common.title || ''} ${parsed.common.artist || ''} ${(parsed.common.genres || []).join(' ')} ${rel}`.toLowerCase();
        const isMexican = MEXICAN_MARKERS.some((m) => haystack.includes(m));
        if (isMexican) {
          finalLanguage = 'Mexican';
          tlanCode = opts.mexicanTlan === 'mex' ? 'mex' : 'spa';
        }
      }

      const tlanValue = opts.tlanFormat === 'name' ? finalLanguage : tlanCode;
      const pct = Math.round(topProb * 100);
      const isInstrumental = !isMmsModel && avgNoSpeech >= 0.8 && !transcript;
      languageCounts.set(finalLanguage, (languageCounts.get(finalLanguage) || 0) + 1);

      if (opts.onlyLanguages.length > 0 && !opts.onlyLanguages.includes(finalLanguage)) {
        console.log(
          `[${idx + 1}/${files.length}] SKIP (detected ${finalLanguage} ${pct}%, filter: ${opts.onlyLanguages.join(', ')}) <- ${rel}`,
        );
        reportRows.push({
          path: rel,
          language: finalLanguage,
          tlan: tlanValue,
          confidencePct: pct,
          noSpeechPct: Math.round(avgNoSpeech * 100),
          action: 'skipped_filter',
        });
        skippedCount++;
        continue;
      }

      if (isInstrumental && !opts.forceInstrumental) {
        console.log(
          `[${idx + 1}/${files.length}] SKIP (likely instrumental, non-vocal ${Math.round(avgNoSpeech * 100)}%, guessed ${finalLanguage} ${pct}%) <- ${rel}`,
        );
        reportRows.push({
          path: rel,
          language: finalLanguage,
          tlan: tlanValue,
          confidencePct: pct,
          noSpeechPct: Math.round(avgNoSpeech * 100),
          action: 'skipped_instrumental',
        });
        skippedCount++;
        continue;
      }

      console.log(`[${idx + 1}/${files.length}] ${finalLanguage} (${pct}%, TLAN=${tlanValue}) <- ${rel}`);

      let action = opts.dryRun ? 'dry_run' : 'below_threshold';
      if (!opts.dryRun && topProb >= opts.threshold) {
        if (opts.backup && !fs.existsSync(`${filePath}.bak`)) {
          fs.copyFileSync(filePath, `${filePath}.bak`);
        }
        if (ext === '.mp3') {
          const buf = fs.readFileSync(filePath);
          const tagged = buildId3TagBuffer(buf, parsed.common, tlanValue, finalLanguage);
          fs.writeFileSync(filePath, tagged);
          taggedCount++;
          action = 'tagged';
        } else if (ext === '.wav') {
          writeWavId3Chunk(filePath, parsed.common, tlanValue, finalLanguage);
          taggedCount++;
          action = 'tagged';
        } else if (hasFfmpeg) {
          await writeFfmpegLanguageTag(filePath, ext, tlanValue, finalLanguage);
          taggedCount++;
          action = 'tagged';
        } else {
          console.log(
            `   Skipped write for ${ext}: ${ext} uses container metadata (MP4/Vorbis) instead of ID3v2. Install ffmpeg (brew install ffmpeg) to tag ${ext} losslessly.`,
          );
          skippedCount++;
          action = 'skipped_no_ffmpeg';
        }
      } else if (!opts.dryRun) {
        skippedCount++;
      }

      reportRows.push({
        path: rel,
        language: finalLanguage,
        tlan: tlanValue,
        confidencePct: pct,
        noSpeechPct: Math.round(avgNoSpeech * 100),
        action,
      });
    } catch (err) {
      console.error(`[${idx + 1}/${files.length}] ERROR ${rel}: ${err.message}`);
      reportRows.push({
        path: rel,
        language: '',
        tlan: '',
        confidencePct: 0,
        noSpeechPct: 0,
        action: `error: ${err.message}`,
      });
    }
  }

  const elapsedSec = ((Date.now() - runStartedAt) / 1000).toFixed(1);
  console.log(`\nFinished in ${elapsedSec}s. Tagged: ${taggedCount}, Skipped: ${skippedCount}, Total: ${files.length}`);
  if (languageCounts.size > 0) {
    const breakdown = Array.from(languageCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([lang, count]) => `${lang}: ${count}`)
      .join(', ');
    console.log(`Language breakdown: ${breakdown}`);
  }

  if (opts.reportPath) {
    const resolvedReport = path.resolve(opts.reportPath.replace(/^~/, os.homedir()));
    if (resolvedReport.toLowerCase().endsWith('.json')) {
      fs.writeFileSync(resolvedReport, JSON.stringify(reportRows, null, 2));
    } else {
      const esc = (v) => {
        const s = String(v ?? '');
        return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const lines = [
        'Path,Language,TLAN,ConfidencePct,NoSpeechPct,Action',
        ...reportRows.map((r) =>
          [r.path, r.language, r.tlan, r.confidencePct, r.noSpeechPct, r.action].map(esc).join(','),
        ),
      ];
      fs.writeFileSync(resolvedReport, lines.join('\n'));
    }
    console.log(`Audit report written to: ${resolvedReport}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
