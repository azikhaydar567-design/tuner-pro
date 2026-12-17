(function (root) {
  "use strict";
  const NS = (root.TunerPro = root.TunerPro || {});

  const INTL_NOTES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
  const SOLFEGE_NOTES = ["do", "do♯", "re", "re♯", "mi", "fa", "fa♯", "sol", "sol♯", "la", "la♯", "si"];

  function midiToFrequency(midi, a4Hz) {
    const ref = a4Hz || 440;
    return ref * Math.pow(2, (midi - 69) / 12);
  }

  function frequencyToMidi(freq, a4Hz) {
    const ref = a4Hz || 440;
    return 69 + 12 * Math.log2(freq / ref);
  }

  function noteToMidi(noteIndex, octave) {
    const idx = ((noteIndex % 12) + 12) % 12;
    return (octave + 1) * 12 + idx;
  }

  function getTuningStatus(cents, toleranceCents) {
    const tol = toleranceCents || 8;
    if (Math.abs(cents) <= tol) return "in-tune";
    return cents < 0 ? "flat" : "sharp";
  }

  function frequencyToNoteInfo(freq, a4Hz, toleranceCents) {
    const midi = frequencyToMidi(freq, a4Hz);
    const nearestMidi = Math.round(midi);
    const cents = (midi - nearestMidi) * 100;
    const noteIndex = ((nearestMidi % 12) + 12) % 12;
    const octave = Math.floor(nearestMidi / 12) - 1;
    return {
      midi,
      nearestMidi,
      noteIndex,
      intlName: INTL_NOTES[noteIndex],
      solfegeName: SOLFEGE_NOTES[noteIndex],
      octave,
      cents,
      absCents: Math.abs(cents),
      targetFreq: midiToFrequency(nearestMidi, a4Hz),
      detectedFreq: freq,
      status: getTuningStatus(cents, toleranceCents),
    };
  }

  function detectPitch(buffer, opts) {
    const sampleRate = opts.sampleRate;
    const minFreq = opts.minFreq || 50;
    const maxFreq = opts.maxFreq || 1600;
    const noiseThresholdDb = opts.noiseThresholdDb ?? -46;
    const sensitivity = opts.sensitivity ?? 0.78;
    const len = buffer.length;

    let energy = 0;
    let peak = 0;
    for (let i = 0; i < len; i++) {
      const v = buffer[i];
      energy += v * v;
      const a = Math.abs(v);
      if (a > peak) peak = a;
    }

    const rms = Math.sqrt(energy / len);
    const dbfs = rms > 1e-9 ? 20 * Math.log10(rms) : -120;
    if (dbfs < noiseThresholdDb || rms < 0.0015) {
      return { frequency: null, clarity: 0, rms, peak, dbfs, voiced: false };
    }

    const minLag = Math.max(2, Math.floor(sampleRate / maxFreq));
    const maxLag = Math.min(Math.floor(len / 2) - 2, Math.ceil(sampleRate / minFreq));
    if (maxLag <= minLag + 2) {
      return { frequency: null, clarity: 0, rms, peak, dbfs, voiced: false };
    }

    const W = Math.min(len - maxLag - 2, Math.max(1024, Math.floor(len / 2)));
    const yin = new Float32Array(maxLag + 2);

    for (let tau = 1; tau <= maxLag + 1; tau++) {
      let diff = 0;
      for (let i = 0; i < W; i++) {
        const d = buffer[i] - buffer[i + tau];
        diff += d * d;
      }
      yin[tau] = diff;
    }

    yin[0] = 1;
    let running = 0;
    for (let tau = 1; tau <= maxLag + 1; tau++) {
      running += yin[tau];
      yin[tau] = running > 0 ? (yin[tau] * tau) / running : 1;
    }

    const clampedSens = Math.max(0.2, Math.min(1, sensitivity));
    const yinThreshold = 0.08 + clampedSens * 0.2;

    let tauEst = -1;
    for (let tau = minLag; tau <= maxLag; tau++) {
      if (yin[tau] < yinThreshold) {
        while (tau + 1 <= maxLag && yin[tau + 1] < yin[tau]) tau++;
        tauEst = tau;
        break;
      }
    }

    if (tauEst === -1) {
      let minVal = Infinity;
      let minIdx = -1;
      for (let tau = minLag; tau <= maxLag; tau++) {
        if (yin[tau] < minVal) {
          minVal = yin[tau];
          minIdx = tau;
        }
      }
      if (minIdx !== -1 && minVal < 0.38) tauEst = minIdx;
    }

    if (tauEst === -1) {
      return { frequency: null, clarity: 0, rms, peak, dbfs, voiced: false };
    }

    let betterTau = tauEst;
    if (tauEst > 1 && tauEst < maxLag) {
      const s0 = yin[tauEst - 1], s1 = yin[tauEst], s2 = yin[tauEst + 1];
      const denom = 2 * (2 * s1 - s2 - s0);
      if (Math.abs(denom) > 1e-12) {
        const shift = (s2 - s0) / denom;
        if (Math.abs(shift) < 1) betterTau = tauEst + shift;
      }
    }

    let acf = 0, normA = 0, normB = 0;
    for (let i = 0; i < W; i++) {
      const a = buffer[i], b = buffer[i + tauEst];
      acf += a * b;
      normA += a * a;
      normB += b * b;
    }
    const nsdfClarity = normA > 0 && normB > 0 ? Math.max(0, Math.min(1, (2 * acf) / (normA + normB))) : 0;
    const yinClarity = Math.max(0, Math.min(1, 1 - yin[tauEst]));
    const clarity = Math.max(0, Math.min(1, 0.55 * nsdfClarity + 0.45 * yinClarity));
    const minClarityGate = 0.86 - clampedSens * 0.24;
    const frequency = sampleRate / betterTau;

    if (!Number.isFinite(frequency) || frequency < minFreq * 0.95 || frequency > maxFreq * 1.05 || clarity < minClarityGate) {
      return { frequency: null, clarity, rms, peak, dbfs, voiced: false };
    }

    return { frequency, clarity, rms, peak, dbfs, voiced: true };
  }

  class PitchSmoother {
    constructor(alpha = 0.26) {
      this.alpha = alpha;
      this.window = [];
      this.smoothedMidi = null;
    }
    push(midi) {
      this.window.push(midi);
      if (this.window.length > 3) this.window.shift();
      const sorted = [...this.window].sort((a, b) => a - b);
      const median = sorted[sorted.length >> 1];
      if (this.smoothedMidi === null || Math.abs(median - this.smoothedMidi) > 1.5) {
        this.smoothedMidi = median;
      } else {
        this.smoothedMidi = this.smoothedMidi + (median - this.smoothedMidi) * this.alpha;
      }
      return this.smoothedMidi;
    }
    reset() {
      this.window = [];
      this.smoothedMidi = null;
    }
  }

  NS.Theory = {
    INTL_NOTES,
    SOLFEGE_NOTES,
    midiToFrequency,
    frequencyToMidi,
    noteToMidi,
    getTuningStatus,
    frequencyToNoteInfo,
  };
  NS.PitchDetection = { detectPitch, PitchSmoother };
})(typeof window !== "undefined" ? window : globalThis);
