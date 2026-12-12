import type { AcousticFeatures } from '../types';

export interface DecodedAudioSample {
  pcm16k: Float32Array;
  durationSec: number;
  sampleWindow: [number, number];
  waveform: number[];
  acoustic: AcousticFeatures;
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext {
  if (!sharedAudioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

/**
 * Decodes an audio File using Web Audio API, finds the most vocal-rich window,
 * resamples that segment to 16kHz mono Float32Array for Whisper, and computes
 * waveform bars + acoustic features.
 */
export async function decodeAudioForModel(
  file: File,
  sampleDurationSec = 60,
): Promise<DecodedAudioSample> {
  const arrayBuffer = await file.arrayBuffer();
  const ctx = getAudioContext();
  const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));

  const durationSec = audioBuffer.duration;
  const srcRate = audioBuffer.sampleRate;
  const numChannels = audioBuffer.numberOfChannels;

  // Mix down to mono Float32Array
  const totalSamples = audioBuffer.length;
  const mono = new Float32Array(totalSamples);
  for (let ch = 0; ch < numChannels; ch++) {
    const channelData = audioBuffer.getChannelData(ch);
    const scale = 1 / numChannels;
    for (let i = 0; i < totalSamples; i++) {
      mono[i] += channelData[i] * scale;
    }
  }

  // Generate 120-bar waveform amplitude array
  const waveform = buildWaveform(mono, 120);

  // Pick the most vocal-rich window(s) totaling up to `sampleDurationSec`
  const regions = selectVocalRegions(mono, srcRate, durationSec, sampleDurationSec);
  const startSec = regions[0][0];
  const endSec = regions[regions.length - 1][1];

  const totalSegSamples = regions.reduce((sum, [rStart, rEnd]) => {
    const sIdx = Math.floor(rStart * srcRate);
    const eIdx = Math.min(totalSamples, Math.floor(rEnd * srcRate));
    return sum + Math.max(0, eIdx - sIdx);
  }, 0);
  const segmentLength = Math.max(1, totalSegSamples);
  const mergedSegment = new Float32Array(segmentLength);
  let writeOffset = 0;
  for (const [rStart, rEnd] of regions) {
    const sIdx = Math.floor(rStart * srcRate);
    const eIdx = Math.min(totalSamples, Math.floor(rEnd * srcRate));
    if (eIdx > sIdx) {
      mergedSegment.set(mono.subarray(sIdx, eIdx), writeOffset);
      writeOffset += eIdx - sIdx;
    }
  }

  // Use OfflineAudioContext to apply vocal-band conditioning & resample cleanly to 16kHz
  const targetRate = 16000;
  const targetLength = Math.max(1, Math.round((segmentLength / srcRate) * targetRate));
  const offline = new OfflineAudioContext(1, targetLength, targetRate);

  const segmentBuffer = offline.createBuffer(1, segmentLength, srcRate);
  segmentBuffer.getChannelData(0).set(mergedSegment);

  const source = offline.createBufferSource();
  source.buffer = segmentBuffer;

  // Vocal-band conditioning: cut sub-bass kick/808 rumble (<120Hz), lift vocal formants (~1.6kHz), trim hi-hat hiss (>5kHz)
  const highpass = offline.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.value = 120;

  const vocalPresence = offline.createBiquadFilter();
  vocalPresence.type = 'peaking';
  vocalPresence.frequency.value = 1600;
  vocalPresence.Q.value = 0.8;
  vocalPresence.gain.value = 4;

  const lowpass = offline.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 5000;

  source.connect(highpass);
  highpass.connect(vocalPresence);
  vocalPresence.connect(lowpass);
  lowpass.connect(offline.destination);
  source.start(0);

  const rendered = await offline.startRendering();
  const pcm16k = rendered.getChannelData(0).slice();

  // Peak normalize slightly if very quiet so Whisper/MMS sees healthy signal
  let peak = 0;
  for (let i = 0; i < pcm16k.length; i++) {
    const abs = Math.abs(pcm16k[i]);
    if (abs > peak) peak = abs;
  }
  if (peak > 0.005 && peak < 0.7) {
    const gain = 0.8 / peak;
    for (let i = 0; i < pcm16k.length; i++) {
      pcm16k[i] *= gain;
    }
  }

  const acoustic = computeAcousticFeatures(pcm16k, targetRate);

  return {
    pcm16k,
    durationSec,
    sampleWindow: [Number(startSec.toFixed(1)), Number(endSec.toFixed(1))],
    waveform,
    acoustic,
  };
}

function buildWaveform(mono: Float32Array, bars: number): number[] {
  const step = Math.max(1, Math.floor(mono.length / bars));
  const peaks = new Array<number>(bars).fill(0);
  let maxVal = 0.0001;

  for (let b = 0; b < bars; b++) {
    const start = b * step;
    const end = Math.min(mono.length, start + step);
    let sumSq = 0;
    const stride = Math.max(1, Math.floor((end - start) / 64));
    let count = 0;
    for (let i = start; i < end; i += stride) {
      sumSq += mono[i] * mono[i];
      count++;
    }
    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    peaks[b] = rms;
    if (rms > maxVal) maxVal = rms;
  }

  return peaks.map((v) => Math.max(0.08, Math.min(1, v / maxVal)));
}

function scoreCandidateWindow(
  mono: Float32Array,
  sampleRate: number,
  startSec: number,
  windowSec: number,
): number {
  const startIdx = Math.floor(startSec * sampleRate);
  const endIdx = Math.min(mono.length, Math.floor((startSec + windowSec) * sampleRate));
  let rmsSum = 0;
  let vocalBandDiffSum = 0;
  let lowPassAcc = mono[startIdx] || 0;
  let lowEnergySum = 0;
  let count = 0;
  let prev = mono[startIdx] || 0;
  for (let i = startIdx; i < endIdx; i += 16) {
    const val = mono[i];
    lowPassAcc = lowPassAcc * 0.85 + val * 0.15;
    const highComp = val - lowPassAcc;
    rmsSum += val * val;
    lowEnergySum += lowPassAcc * lowPassAcc;
    vocalBandDiffSum += Math.abs(highComp - (prev - lowPassAcc));
    prev = val;
    count++;
  }
  if (count === 0) return -1;
  const totalRms = Math.sqrt(rmsSum / count);
  const lowRms = Math.sqrt(lowEnergySum / count);
  const vocalArticulation = vocalBandDiffSum / count;
  const vocalRatio = vocalArticulation / Math.max(0.01, lowRms + totalRms);
  return vocalArticulation * 0.6 + totalRms * 0.25 + vocalRatio * 0.15;
}

function pickBestWindowInRange(
  mono: Float32Array,
  sampleRate: number,
  minStart: number,
  maxStart: number,
  windowSec: number,
): [number, number] {
  if (maxStart <= minStart) return [minStart, minStart + windowSec];
  const stepSec = Math.max(2, Math.floor((maxStart - minStart) / 6));
  let bestStart = minStart;
  let bestScore = -1;
  for (let s = minStart; s <= maxStart; s += stepSec) {
    const score = scoreCandidateWindow(mono, sampleRate, s, windowSec);
    if (score > bestScore) {
      bestScore = score;
      bestStart = s;
    }
  }
  return [bestStart, bestStart + windowSec];
}

/**
 * Slides across the track to locate vocal-rich region(s). On tracks longer than
 * windowSec + 25s, samples two non-overlapping halves (verse + chorus regions)
 * to prevent a single instrumental solo from dominating classification.
 */
function selectVocalRegions(
  mono: Float32Array,
  sampleRate: number,
  durationSec: number,
  windowSec: number,
): [number, number][] {
  if (durationSec <= windowSec + 1) {
    return [[0, durationSec]];
  }

  if (durationSec >= windowSec + 25 && windowSec >= 30) {
    const halfDur = windowSec / 2;
    const minStart = 8;
    const midPoint = durationSec * 0.5;
    const firstRangeMax = Math.max(minStart, midPoint - halfDur - 2);
    const secondRangeMin = Math.max(midPoint, firstRangeMax + halfDur + 2);
    const secondRangeMax = Math.max(secondRangeMin, durationSec - halfDur - 4);

    const w1 = pickBestWindowInRange(mono, sampleRate, minStart, firstRangeMax, halfDur);
    const w2 = pickBestWindowInRange(mono, sampleRate, secondRangeMin, secondRangeMax, halfDur);
    return [
      [w1[0], Math.min(durationSec, w1[1])],
      [w2[0], Math.min(durationSec, w2[1])],
    ];
  }

  const minStart = durationSec > 45 ? 8 : 0;
  const maxStart = Math.max(minStart, durationSec - windowSec);
  const single = pickBestWindowInRange(mono, sampleRate, minStart, maxStart, windowSec);
  return [[single[0], Math.min(durationSec, single[1])]];
}

function computeAcousticFeatures(pcm16k: Float32Array, sampleRate: number): AcousticFeatures {
  // Compute zero-crossing rate, dynamic range, and lightweight DFT band energies
  let zcrCount = 0;
  let rmsSum = 0;
  let peak = 0;
  const step = Math.max(1, Math.floor(pcm16k.length / 16000));
  let sampleCount = 0;

  for (let i = step; i < pcm16k.length; i += step) {
    const curr = pcm16k[i];
    const prev = pcm16k[i - step];
    if ((curr >= 0 && prev < 0) || (curr < 0 && prev >= 0)) {
      zcrCount++;
    }
    rmsSum += curr * curr;
    const abs = Math.abs(curr);
    if (abs > peak) peak = abs;
    sampleCount++;
  }

  const zcr = sampleCount > 0 ? zcrCount / sampleCount : 0;
  const rms = sampleCount > 0 ? Math.sqrt(rmsSum / sampleCount) : 0.001;
  const dynamicRangeDb = 20 * Math.log10(Math.max(1.01, peak / Math.max(0.0001, rms)));

  // Fast radix-2 DFT on a 1024-sample frame from the middle of the window
  const N = 1024;
  const mid = Math.max(0, Math.floor(pcm16k.length / 2) - N / 2);
  let weightedFreq = 0;
  let totalMag = 0.0001;
  let lowMidMag = 0;
  let vocalBandMag = 0;

  // Evaluate bins 1..256 (0 Hz to 4000 Hz at 16kHz sample rate)
  for (let k = 1; k <= 256; k += 2) {
    let re = 0;
    let im = 0;
    const omega = (2 * Math.PI * k) / N;
    for (let n = 0; n < N; n += 2) {
      const s = pcm16k[mid + n] || 0;
      const hann = 0.5 * (1 - Math.cos((2 * Math.PI * n) / (N - 1)));
      const x = s * hann;
      re += x * Math.cos(omega * n);
      im -= x * Math.sin(omega * n);
    }
    const mag = Math.sqrt(re * re + im * im);
    const freq = (k * sampleRate) / N;
    weightedFreq += freq * mag;
    totalMag += mag;
    if (freq >= 120 && freq <= 750) lowMidMag += mag;
    if (freq >= 300 && freq <= 3400) vocalBandMag += mag;
  }

  return {
    spectralCentroidHz: Math.round(weightedFreq / totalMag),
    lowMidEnergyRatio: Number((lowMidMag / totalMag).toFixed(3)),
    vocalBandRatio: Number((vocalBandMag / totalMag).toFixed(3)),
    zeroCrossingRate: Number(zcr.toFixed(4)),
    dynamicRangeDb: Number(dynamicRangeDb.toFixed(1)),
  };
}
