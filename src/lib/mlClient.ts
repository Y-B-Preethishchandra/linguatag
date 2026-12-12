import type {
  AcousticFeatures,
  ClassificationResult,
  LanguageScore,
  ModelConfig,
  TargetLanguage,
  TrackMetadata,
  WhisperLanguageCode,
  WorkerModelProgress,
} from '../types';
import {
  TARGET_LANGUAGES,
  WHISPER_CODES,
  disambiguateSpanishVsMexican,
  getScriptBoosts,
} from './languages';

interface WorkerResponse {
  id?: string;
  type: 'model_progress' | 'load_complete' | 'classify_complete' | 'error';
  payload: unknown;
}

class OnDeviceMLClient {
  private worker: Worker | null = null;
  private pending = new Map<
    string,
    { resolve: (val: unknown) => void; reject: (err: Error) => void }
  >();
  private progressListeners = new Set<(p: WorkerModelProgress) => void>();

  private getWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(
        new URL('../workers/languageWorker.ts', import.meta.url),
        { type: 'module' },
      );
      this.worker.addEventListener('message', (event: MessageEvent<WorkerResponse>) => {
        const { id, type, payload } = event.data;
        if (type === 'model_progress') {
          const prog = payload as WorkerModelProgress;
          this.progressListeners.forEach((cb) => cb(prog));
          return;
        }
        if (id && this.pending.has(id)) {
          const entry = this.pending.get(id)!;
          this.pending.delete(id);
          if (type === 'error') {
            const errPayload = payload as { message?: string };
            entry.reject(new Error(errPayload.message || 'Worker execution failed'));
          } else {
            entry.resolve(payload);
          }
        }
      });

      this.worker.addEventListener('error', (err) => {
        const msg = err.message || 'ML Web Worker encountered an unexpected error.';
        this.progressListeners.forEach((cb) =>
          cb({ status: 'error', error: msg }),
        );
      });
    }
    return this.worker;
  }

  onProgress(listener: (p: WorkerModelProgress) => void): () => void {
    this.progressListeners.add(listener);
    return () => {
      this.progressListeners.delete(listener);
    };
  }

  async loadModel(config: ModelConfig): Promise<{ backend: 'webgpu' | 'wasm' }> {
    const worker = this.getWorker();
    const id = crypto.randomUUID();
    return new Promise((resolve, reject) => {
      this.pending.set(id, {
        resolve: resolve as (val: unknown) => void,
        reject,
      });
      worker.postMessage({
        id,
        type: 'load_model',
        payload: {
          modelId: config.modelId,
          preferWebGPU: config.preferWebGPU,
        },
      });
    });
  }

  async classifyAudio(params: {
    pcm16k: Float32Array;
    sampleWindow: [number, number];
    acoustic: AcousticFeatures;
    metadata: TrackMetadata;
    fileName: string;
    config: ModelConfig;
  }): Promise<ClassificationResult> {
    const worker = this.getWorker();
    const id = crypto.randomUUID();

    const transferablePcm = params.pcm16k.slice();

    const raw = await new Promise<{
      targetCodeProbs: Record<string, number>;
      topCode: WhisperLanguageCode;
      transcript: string;
      inferenceMs: number;
      noSpeechProb?: number;
    }>((resolve, reject) => {
      this.pending.set(id, {
        resolve: resolve as (val: unknown) => void,
        reject,
      });
      worker.postMessage(
        {
          id,
          type: 'classify',
          payload: {
            modelId: params.config.modelId,
            preferWebGPU: params.config.preferWebGPU,
            pcm16k: transferablePcm,
          },
        },
        [transferablePcm.buffer],
      );
    });

    const rawTargetSum =
      WHISPER_CODES.reduce((sum, code) => sum + (raw.targetCodeProbs[code] ?? 0), 0) ||
      1e-6;

    const normalizedWhisper: Record<string, number> = {};
    for (const code of WHISPER_CODES) {
      normalizedWhisper[code] = (raw.targetCodeProbs[code] ?? 0) / rawTargetSum;
    }

    const textSignal = `${raw.transcript} ${params.metadata.lyrics ?? ''}`.trim();

    const dialectSplit = disambiguateSpanishVsMexican(
      normalizedWhisper.es ?? 0,
      textSignal,
      params.metadata,
      params.fileName,
      params.acoustic,
    );

    const scriptBoosts = getScriptBoosts(textSignal);

    const scoreMap: Record<TargetLanguage, number> = {};
    for (const spec of TARGET_LANGUAGES) {
      let baseProb = 0;
      if (spec.name === 'Spanish') {
        baseProb = dialectSplit.spanishShare;
      } else if (spec.name === 'Mexican') {
        baseProb = dialectSplit.mexicanShare;
      } else {
        baseProb = normalizedWhisper[spec.whisperCode] ?? 0;
      }
      scoreMap[spec.name] = baseProb + (scriptBoosts[spec.name] ?? 0);
    }

    const totalBoosted =
      Object.values(scoreMap).reduce((a, b) => a + b, 0) || 1;

    const scores: LanguageScore[] = TARGET_LANGUAGES.map((spec) => ({
      language: spec.name,
      probability: Number((scoreMap[spec.name] / totalBoosted).toFixed(4)),
    })).sort((a, b) => b.probability - a.probability);

    const winner = scores[0];
    let rawConfidence = Math.min(0.99, winner.probability);
    if (typeof raw.noSpeechProb === 'number' && raw.noSpeechProb > 0.5) {
      rawConfidence *= Math.max(0.25, 1 - (raw.noSpeechProb - 0.5) * 1.1);
    }
    const confidence = Number(rawConfidence.toFixed(3));
    const isLikelyInstrumental =
      typeof raw.noSpeechProb === 'number' &&
      (raw.noSpeechProb >= 0.78 || (raw.noSpeechProb >= 0.68 && !textSignal));

    return {
      language: winner.language,
      confidence,
      scores,
      transcript: raw.transcript,
      dialectReason:
        winner.language === 'Mexican' || winner.language === 'Spanish'
          ? dialectSplit.reason
          : undefined,
      inferenceMs: raw.inferenceMs,
      sampleWindow: params.sampleWindow,
      whisperRawCode: raw.topCode,
      noSpeechProb: raw.noSpeechProb,
      isLikelyInstrumental,
    };
  }
}

export const mlClient = new OnDeviceMLClient();
