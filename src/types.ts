export type WhisperLanguageCode =
  | 'en' | 'zh' | 'de' | 'es' | 'ru' | 'ko' | 'fr' | 'ja' | 'pt' | 'tr'
  | 'pl' | 'ca' | 'nl' | 'ar' | 'sv' | 'it' | 'id' | 'hi' | 'fi' | 'vi'
  | 'he' | 'uk' | 'el' | 'ms' | 'cs' | 'ro' | 'da' | 'hu' | 'ta' | 'no'
  | 'th' | 'ur' | 'hr' | 'bg' | 'lt' | 'la' | 'mi' | 'ml' | 'cy' | 'sk'
  | 'te' | 'fa' | 'lv' | 'bn' | 'sr' | 'az' | 'sl' | 'kn' | 'et' | 'mk'
  | 'br' | 'eu' | 'is' | 'hy' | 'ne' | 'mn' | 'bs' | 'kk' | 'sq' | 'sw'
  | 'gl' | 'mr' | 'pa' | 'si' | 'km' | 'sn' | 'yo' | 'so' | 'af' | 'oc'
  | 'ka' | 'be' | 'tg' | 'sd' | 'gu' | 'am' | 'yi' | 'lo' | 'uz' | 'fo'
  | 'ht' | 'ps' | 'tk' | 'nn' | 'mt' | 'sa' | 'lb' | 'my' | 'bo' | 'tl'
  | 'mg' | 'as' | 'tt' | 'haw' | 'ln' | 'ha' | 'ba' | 'jw' | 'su';

export type TargetLanguage = string;

export type TrackStatus =
  | 'pending'
  | 'decoding'
  | 'analyzing'
  | 'classified'
  | 'needs_review'
  | 'tagged'
  | 'error';

export type AudioFormat = 'mp3' | 'm4a' | 'flac' | 'wav' | 'ogg' | 'aac' | 'other';

export interface LanguageScore {
  language: TargetLanguage;
  probability: number;
}

export interface AcousticFeatures {
  spectralCentroidHz: number;
  lowMidEnergyRatio: number;
  vocalBandRatio: number;
  zeroCrossingRate: number;
  dynamicRangeDb: number;
}

export interface ClassificationResult {
  language: TargetLanguage;
  confidence: number;
  scores: LanguageScore[];
  transcript: string;
  dialectReason?: string;
  inferenceMs: number;
  sampleWindow: [number, number];
  whisperRawCode: string;
  noSpeechProb?: number;
  isLikelyInstrumental?: boolean;
}

export interface TrackMetadata {
  title: string;
  artist: string;
  album: string;
  albumArtist?: string;
  year?: number;
  genre?: string[];
  trackNumber?: string;
  composer?: string;
  existingLanguage?: string;
  existingTlan?: string;
  existingTxxxLanguage?: string;
  durationSec: number;
  bitrate?: number;
  sampleRate?: number;
  codec?: string;
  coverDataUrl?: string;
  coverBytes?: Uint8Array;
  coverMime?: string;
  lyrics?: string;
}

export interface TrackItem {
  id: string;
  file: File;
  fileHandle?: FileSystemFileHandle;
  fileName: string;
  relativePath: string;
  sizeBytes: number;
  format: AudioFormat;
  id3Writable: boolean;
  metadata: TrackMetadata;
  waveform: number[];
  status: TrackStatus;
  classification?: ClassificationResult;
  assignedLanguage?: TargetLanguage;
  errorMessage?: string;
  taggedAt?: string;
  taggedBuffer?: ArrayBuffer;
}

export type TlanFormatMode = 'iso639_2' | 'full_name';
export type MexicanTlanMode = 'spa_plus_txxx' | 'mex_custom';

export interface TaggingSettings {
  tlanFormat: TlanFormatMode;
  mexicanTlanMode: MexicanTlanMode;
  writeTxxxLanguage: boolean;
  writeCommentSummary: boolean;
  autoTagOnClassify: boolean;
  skipAlreadyTagged: boolean;
  confidenceThreshold: number;
}

export type WhisperModelId =
  | 'onnx-community/whisper-tiny'
  | 'onnx-community/whisper-base'
  | 'onnx-community/whisper-small'
  | 'onnx-community/whisper-medium-ONNX'
  | 'onnx-community/whisper-large-v3-turbo'
  | 'Xenova/mms-lid-126';

export interface ModelConfig {
  modelId: WhisperModelId;
  preferWebGPU: boolean;
  sampleDurationSec: number;
}

export interface WorkerModelProgress {
  status: 'idle' | 'loading' | 'ready' | 'error';
  file?: string;
  progress?: number;
  loadedBytes?: number;
  totalBytes?: number;
  backend?: 'webgpu' | 'wasm';
  modelId?: WhisperModelId;
  error?: string;
}
