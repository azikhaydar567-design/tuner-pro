(function (root) {
  "use strict";
  const NS = (root.TunerPro = root.TunerPro || {});

  class ToneGenerator {
    constructor() {
      this.ctx = null;
      this.osc = null;
      this.harmOsc = null;
      this.harmGain = null;
      this.masterGain = null;
      this.pulseTimer = null;
      this.isPlaying = false;
      this.frequency = 440;
      this.volume = 0.45;
      this.waveform = "sine";
      this.pulseMode = false;
    }
    ensureContext() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!this.ctx || this.ctx.state === "closed") this.ctx = new AC();
      return this.ctx;
    }
    async play(freq, opts) {
      this.frequency = freq;
      if (opts?.volume !== undefined) this.volume = opts.volume;
      if (opts?.waveform !== undefined) this.waveform = opts.waveform;
      if (opts?.pulseMode !== undefined) this.pulseMode = opts.pulseMode;

      const ctx = this.ensureContext();
      if (ctx.state === "suspended") await ctx.resume();
      this.stopNodesOnly();
      this.isPlaying = true;

      if (this.pulseMode) {
        this.triggerPulse();
        this.pulseTimer = window.setInterval(() => {
          if (this.isPlaying) this.triggerPulse();
        }, 2100);
      } else {
        this.startContinuous();
      }
    }
    startContinuous() {
      const now = this.ctx.currentTime;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(Math.max(0.005, this.volume * 0.4), now + 0.04);
      g.connect(this.ctx.destination);

      const osc = this.ctx.createOscillator();
      osc.type = this.waveform === "warm" ? "triangle" : this.waveform;
      osc.frequency.setValueAtTime(this.frequency, now);
      osc.connect(g);
      osc.start(now);

      if (this.waveform === "warm") {
        const hOsc = this.ctx.createOscillator();
        const hGain = this.ctx.createGain();
        hOsc.type = "sine";
        hOsc.frequency.setValueAtTime(this.frequency * 2, now);
        hGain.gain.setValueAtTime(0.18, now);
        hOsc.connect(hGain);
        hGain.connect(g);
        hOsc.start(now);
        this.harmOsc = hOsc;
        this.harmGain = hGain;
      }
      this.osc = osc;
      this.masterGain = g;
    }
    triggerPulse() {
      const now = this.ctx.currentTime;
      const g = this.ctx.createGain();
      const osc = this.ctx.createOscillator();
      osc.type = this.waveform === "warm" ? "triangle" : this.waveform;
      osc.frequency.setValueAtTime(this.frequency, now);
      const peak = Math.max(0.005, this.volume * 0.42);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(peak, now + 0.025);
      g.gain.exponentialRampToValueAtTime(peak * 0.55, now + 0.8);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 1.65);
    }
    updateFrequency(freq) {
      this.frequency = freq;
      if (this.ctx && this.osc && this.isPlaying) {
        const now = this.ctx.currentTime;
        this.osc.frequency.setTargetAtTime(freq, now, 0.015);
        if (this.harmOsc) this.harmOsc.frequency.setTargetAtTime(freq * 2, now, 0.015);
      }
    }
    updateVolume(vol) {
      this.volume = Math.max(0, Math.min(1, vol));
      if (this.ctx && this.masterGain && this.isPlaying) {
        this.masterGain.gain.setTargetAtTime(Math.max(0.0001, this.volume * 0.4), this.ctx.currentTime, 0.02);
      }
    }
    stopNodesOnly() {
      if (this.pulseTimer !== null) {
        window.clearInterval(this.pulseTimer);
        this.pulseTimer = null;
      }
      const oldOsc = this.osc, oldHarm = this.harmOsc, oldG = this.masterGain, oldHG = this.harmGain;
      this.osc = null; this.harmOsc = null; this.masterGain = null; this.harmGain = null;
      if (this.ctx && oldG) {
        try {
          oldG.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.02);
        } catch {}
      }
      if (oldOsc || oldHarm) {
        window.setTimeout(() => {
          try { oldOsc?.stop(); oldOsc?.disconnect(); oldHarm?.stop(); oldHarm?.disconnect(); oldHG?.disconnect(); oldG?.disconnect(); } catch {}
        }, 80);
      }
    }
    stop() {
      this.isPlaying = false;
      this.stopNodesOnly();
    }
  }

  NS.ToneGenerator = ToneGenerator;
})(typeof window !== "undefined" ? window : globalThis);
