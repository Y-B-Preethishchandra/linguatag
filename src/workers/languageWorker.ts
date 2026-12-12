import {
  AutoModelForAudioClassification,
  AutoProcessor,
  Tensor,
  WhisperForConditionalGeneration,
  env,
} from '@huggingface/transformers';
import type { WhisperLanguageCode, WhisperModelId } from '../types';
import { WHISPER_CODES, mapMmsLabelToWhisperCode } from '../lib/languages';

env.allowLocalModels = false;
env.useBrowserCache = true;

type ProcessorInstance = Awaited<ReturnType<typeof AutoProcessor.from_pretrained>>;
type WhisperModelInstance = Awaited<ReturnType<typeof WhisperForConditionalGeneration.from_pretrained>>;
type AudioClassifierInstance = Awaited<ReturnType<typeof AutoModelForAudioClassification.from_pretrained>>;

let loadedModelId: WhisperModelId | null = null;
let loadedBackend: 'webgpu' | 'wasm' = 'wasm';
let processor: ProcessorInstance | null = null;
let model: WhisperModelInstance | AudioClassifierInstance | null = null;

function isMmsModel(modelId: WhisperModelId): boolean {
  return modelId.includes('mms-lid');
}

function isHeavyWhisper(modelId: WhisperModelId): boolean {
  return modelId.includes('medium') || modelId.includes('large');
}

async function hasWebGpuAdapter(): Promise<boolean> {
  try {
    const nav = navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown | null> } };
    if (!nav.gpu) return false;
    const adapter = await nav.gpu.requestAdapter();
    return Boolean(adapter);
  } catch {
    return false;
  }
}

async function ensureModelLoaded(modelId: WhisperModelId, preferWebGPU: boolean) {
  if (model && processor && loadedModelId === modelId) {
    return;
  }

  if (model && typeof (model as unknown as { dispose?: () => Promise<void> }).dispose === 'function') {
    try {
      await (model as unknown as { dispose: () => Promise<void> }).dispose();
    } catch {
      // ignore disposal error
    }
  }
  model = null;
  processor = null;

  const useWebGPU = preferWebGPU && (await hasWebGpuAdapter());
  const fileProgress = new Map<string, { loaded: number; total: number }>();

  const progressCallback = (info: {
    status?: string;
    file?: string;
    progress?: number;
    loaded?: number;
    total?: number;
  }) => {
    if (info.file && typeof info.loaded === 'number' && typeof info.total === 'number') {
      fileProgress.set(info.file, { loaded: info.loaded, total: info.total });
      let totalLoaded = 0;
      let totalSize = 0;
      for (const entry of fileProgress.values()) {
        totalLoaded += entry.loaded;
        totalSize += entry.total;
      }
      const overallPct = totalSize > 0 ? Math.min(100, Math.round((totalLoaded / totalSize) * 100)) : 0;
      self.postMessage({
        type: 'model_progress',
        payload: {
          status: 'loading',
          file: info.file,
          progress: overallPct,
          loadedBytes: totalLoaded,
          totalBytes: totalSize,
          backend: useWebGPU ? 'webgpu' : 'wasm',
          modelId,
        },
      });
    } else if (info.status === 'initiate' && info.file) {
      self.postMessage({
        type: 'model_progress',
        payload: {
          status: 'loading',
          file: info.file,
          progress: 0,
          backend: useWebGPU ? 'webgpu' : 'wasm',
          modelId,
        },
      });
    }
  };

  processor = await AutoProcessor.from_pretrained(modelId, {
    progress_callback: progressCallback,
  });

  if (isMmsModel(modelId)) {
    if (useWebGPU) {
      try {
        model = await AutoModelForAudioClassification.from_pretrained(modelId, {
          device: 'webgpu',
          dtype: 'q4',
          progress_callback: progressCallback,
        });
        loadedBackend = 'webgpu';
      } catch {
        model = await AutoModelForAudioClassification.from_pretrained(modelId, {
          device: 'wasm',
          dtype: 'q4',
          progress_callback: progressCallback,
        });
        loadedBackend = 'wasm';
      }
    } else {
      model = await AutoModelForAudioClassification.from_pretrained(modelId, {
        device: 'wasm',
        dtype: 'q4',
        progress_callback: progressCallback,
      });
      loadedBackend = 'wasm';
    }
  } else {
    const heavy = isHeavyWhisper(modelId);
    const webgpuDtype = {
      encoder_model: heavy ? 'q4' : 'fp32',
      decoder_model_merged: 'q4',
    } as const;
    const wasmDtype = heavy
      ? ({ encoder_model: 'q4', decoder_model_merged: 'q4' } as const)
      : ('q8' as const);

    if (useWebGPU) {
      try {
        model = await WhisperForConditionalGeneration.from_pretrained(modelId, {
          device: 'webgpu',
          dtype: webgpuDtype,
          progress_callback: progressCallback,
        });
        loadedBackend = 'webgpu';
      } catch {
        model = await WhisperForConditionalGeneration.from_pretrained(modelId, {
          device: 'wasm',
          dtype: wasmDtype,
          progress_callback: progressCallback,
        });
        loadedBackend = 'wasm';
      }
    } else {
      model = await WhisperForConditionalGeneration.from_pretrained(modelId, {
        device: 'wasm',
        dtype: wasmDtype,
        progress_callback: progressCallback,
      });
      loadedBackend = 'wasm';
    }
  }

  loadedModelId = modelId;

  self.postMessage({
    type: 'model_progress',
    payload: {
      status: 'ready',
      progress: 100,
      backend: loadedBackend,
      modelId,
    },
  });
}

function softmaxOverIndices(logitsData: Float32Array | number[], tokenIndices: number[]): number[] {
  let maxLogit = -Infinity;
  for (const idx of tokenIndices) {
    const val = logitsData[idx];
    if (val > maxLogit) maxLogit = val;
  }
  const exps = tokenIndices.map((idx) => Math.exp(logitsData[idx] - maxLogit));
  const sum = exps.reduce((acc, v) => acc + v, 0) || 1;
  return exps.map((e) => e / sum);
}

function softmaxAll(logitsData: Float32Array | number[]): number[] {
  let maxLogit = -Infinity;
  for (let i = 0; i < logitsData.length; i++) {
    if (logitsData[i] > maxLogit) maxLogit = logitsData[i];
  }
  const exps = new Array<number>(logitsData.length);
  let sum = 0;
  for (let i = 0; i < logitsData.length; i++) {
    const v = Math.exp(logitsData[i] - maxLogit);
    exps[i] = v;
    sum += v;
  }
  const denom = sum || 1;
  return exps.map((v) => v / denom);
}

function computeChunkRms(chunk: Float32Array): number {
  let sqSum = 0;
  let count = 0;
  for (let i = 0; i < chunk.length; i += 16) {
    sqSum += chunk[i] * chunk[i];
    count++;
  }
  return Math.sqrt(sqSum / Math.max(1, count));
}

function splitAudioChunks(pcm: Float32Array, chunkSec: number): Float32Array[] {
  const SAMPLE_RATE = 16000;
  const CHUNK_SAMPLES = SAMPLE_RATE * chunkSec;
  const chunks: Float32Array[] = [];
  for (let offset = 0; offset < pcm.length; offset += CHUNK_SAMPLES) {
    const slice = pcm.subarray(offset, Math.min(pcm.length, offset + CHUNK_SAMPLES));
    if (chunks.length > 0 && slice.length < SAMPLE_RATE * 2) continue;
    chunks.push(slice);
  }
  if (chunks.length === 0) chunks.push(pcm);
  return chunks;
}

self.addEventListener('message', async (event: MessageEvent) => {
  const { id, type, payload } = event.data as {
    id: string;
    type: 'load_model' | 'classify';
    payload: {
      modelId: WhisperModelId;
      preferWebGPU: boolean;
      pcm16k?: Float32Array;
    };
  };

  try {
    if (type === 'load_model') {
      await ensureModelLoaded(payload.modelId, payload.preferWebGPU);
      self.postMessage({ id, type: 'load_complete', payload: { backend: loadedBackend, modelId: loadedModelId } });
      return;
    }

    if (type === 'classify') {
      const startTime = performance.now();
      await ensureModelLoaded(payload.modelId, payload.preferWebGPU);

      if (!processor || !model || !payload.pcm16k) {
        throw new Error('Model or audio buffer is not initialized.');
      }

      const pcm = payload.pcm16k;
      const aggregatedProbs: Record<string, number> = {};
      for (const code of WHISPER_CODES) {
        aggregatedProbs[code] = 0;
      }

      if (isMmsModel(payload.modelId)) {
        // Wav2Vec2 MMS-LID scales quadratically with audio length: evaluate 20s sub-chunks
        const chunks = splitAudioChunks(pcm, 20);
        const id2label =
          ((model as unknown as { config?: { id2label?: Record<string, string> } }).config?.id2label) ||
          {};

        let totalWeight = 0;
        for (const chunk of chunks) {
          const rms = computeChunkRms(chunk);
          const weight = Math.max(0.15, rms);
          const inputs = await (
            processor as unknown as (audio: Float32Array, opts?: Record<string, unknown>) => Promise<Record<string, Tensor>>
          )(chunk);

          const out = await (
            model as unknown as (inputs: Record<string, Tensor>) => Promise<{ logits: Tensor }>
          )(inputs);

          const logitsData = out.logits.data as Float32Array;
          const probs = softmaxAll(logitsData);

          for (let i = 0; i < probs.length; i++) {
            const iso3 = id2label[String(i)];
            if (!iso3) continue;
            const whisperCode = mapMmsLabelToWhisperCode(iso3);
            if (whisperCode) {
              aggregatedProbs[whisperCode] = (aggregatedProbs[whisperCode] || 0) + probs[i] * weight;
            }
          }
          totalWeight += weight;
        }

        const targetCodeProbs: Record<string, number> = {};
        for (const code of WHISPER_CODES) {
          targetCodeProbs[code] = aggregatedProbs[code] / (totalWeight || 1);
        }

        let topCode: WhisperLanguageCode = 'en';
        let topVal = -1;
        for (const code of WHISPER_CODES) {
          if (targetCodeProbs[code] > topVal) {
            topVal = targetCodeProbs[code];
            topCode = code;
          }
        }

        const inferenceMs = Math.round(performance.now() - startTime);
        self.postMessage({
          id,
          type: 'classify_complete',
          payload: {
            targetCodeProbs,
            topCode,
            transcript: '',
            inferenceMs,
            backend: loadedBackend,
          },
        });
        return;
      }

      // Whisper models: 30s native chunks with <|nospeech|> gating
      const chunks = splitAudioChunks(pcm, 30);
      const genConfig = (model as unknown as {
        generation_config: {
          decoder_start_token_id: number;
          no_timestamps_token_id?: number;
          lang_to_id: Record<string, number>;
        };
      }).generation_config;

      const sotId = genConfig.decoder_start_token_id;
      const langToId = genConfig.lang_to_id || {};
      const allLangEntries = Object.entries(langToId);
      const allLangIds = allLangEntries.map(([, tokId]) => tokId);
      const noSpeechId =
        typeof genConfig.no_timestamps_token_id === 'number'
          ? genConfig.no_timestamps_token_id - 1
          : 50362;
      const evalIds = [...allLangIds, noSpeechId];
      const decoderInputIds = new Tensor('int64', new BigInt64Array([BigInt(sotId)]), [1, 1]);

      let totalWeight = 0;
      let weightedNoSpeech = 0;
      let rawRmsSum = 0;
      const chunkCandidates: { features: Tensor; noSpeechProb: number }[] = [];

      for (const chunk of chunks) {
        const rms = computeChunkRms(chunk);
        const inputs = await (processor as unknown as (audio: Float32Array) => Promise<{ input_features: Tensor }>)(
          chunk,
        );

        const forwardOut = await (
          model as unknown as (inputs: Record<string, Tensor>) => Promise<{ logits: Tensor }>
        )({
          input_features: inputs.input_features,
          decoder_input_ids: decoderInputIds,
        });

        const logitsTensor = forwardOut.logits;
        const dims = logitsTensor.dims;
        const vocabSize = dims[dims.length - 1];
        const seqLen = dims.length >= 2 ? dims[dims.length - 2] : 1;
        const offset = (seqLen - 1) * vocabSize;
        const rawLogits = logitsTensor.data as Float32Array;
        const stepLogits = rawLogits.subarray(offset, offset + vocabSize);

        const probsWithNoSpeech = softmaxOverIndices(stepLogits, evalIds);
        const noSpeechProb = probsWithNoSpeech[allLangIds.length] ?? 0;

        // Re-normalize language probabilities across language tokens alone for score accumulation
        const langProbs = softmaxOverIndices(stepLogits, allLangIds);
        const globalLangProbMap: Record<string, number> = {};
        allLangEntries.forEach(([tokenStr], idx) => {
          const cleanCode = tokenStr.replace(/^<\|/, '').replace(/\|>$/, '');
          const mapped = cleanCode === 'yue' ? 'zh' : cleanCode;
          globalLangProbMap[mapped] = (globalLangProbMap[mapped] ?? 0) + langProbs[idx];
        });

        // Downweight instrumental / non-vocal chunks heavily so accompaniment doesn't trigger false positives
        const vocalPresence = Math.max(0.08, 1 - noSpeechProb);
        const weight = Math.pow(vocalPresence, 2) * Math.max(0.15, rms);

        for (const code of WHISPER_CODES) {
          aggregatedProbs[code] += (globalLangProbMap[code] ?? 0) * weight;
        }
        totalWeight += weight;
        const rmsWeight = Math.max(0.15, rms);
        weightedNoSpeech += noSpeechProb * rmsWeight;
        rawRmsSum += rmsWeight;
        chunkCandidates.push({ features: inputs.input_features, noSpeechProb });
      }

      const avgNoSpeechProb = weightedNoSpeech / (rawRmsSum || 1);
      const targetCodeProbs: Record<string, number> = {};
      for (const code of WHISPER_CODES) {
        targetCodeProbs[code] = aggregatedProbs[code] / (totalWeight || 1);
      }

      let topCode: WhisperLanguageCode = 'en';
      let topVal = -1;
      for (const code of WHISPER_CODES) {
        if (targetCodeProbs[code] > topVal) {
          topVal = targetCodeProbs[code];
          topCode = code;
        }
      }

      // Transcribe starting from the chunk with the clearest vocals (lowest noSpeechProb)
      chunkCandidates.sort((a, b) => a.noSpeechProb - b.noSpeechProb);
      const transcriptParts: string[] = [];
      for (const cand of chunkCandidates.slice(0, 2)) {
        try {
          const generated = await (
            model as unknown as {
              generate: (opts: Record<string, unknown>) => Promise<Tensor>;
            }
          ).generate({
            inputs: cand.features,
            language: topCode,
            task: 'transcribe',
            max_new_tokens: 36,
          });

          const decoded = (
            processor as unknown as {
              batch_decode: (seqs: Tensor, opts: { skip_special_tokens: boolean }) => string[];
            }
          ).batch_decode(generated, { skip_special_tokens: true });

          const text = (decoded[0] || '').trim();
          if (text) transcriptParts.push(text);
        } catch {
          // ignore individual chunk transcription errors
        }
      }
      const transcript = transcriptParts.join(' ');
      const inferenceMs = Math.round(performance.now() - startTime);

      self.postMessage({
        id,
        type: 'classify_complete',
        payload: {
          targetCodeProbs,
          topCode,
          transcript,
          inferenceMs,
          backend: loadedBackend,
          noSpeechProb: Number(avgNoSpeechProb.toFixed(3)),
        },
      });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    self.postMessage({
      id,
      type: 'error',
      payload: { message },
    });
  }
});
