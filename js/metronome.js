(function (root) {
  "use strict";
  const NS = (root.TunerPro = root.TunerPro || {});

  const TIME_SIGNATURES = { "2/4": 2, "3/4": 3, "4/4": 4, "6/8": 6 };

  function clampBpm(bpm) {
    if (!Number.isFinite(bpm)) return 120;
    return Math.max(40, Math.min(240, Math.round(bpm)));
  }

  function bpmToIntervalSec(bpm, ts) {
    const q = 60 / clampBpm(bpm);
    return ts === "6/8" ? q / 2 : q;
  }

  function computeTapTempoBpm(list) {
    if (list.length < 2) return null;
    const recent = list.slice(-5);
    let sum = 0, count = 0;
    for (let i = 1; i < recent.length; i++) {
      const d = recent[i] - recent[i - 1];
      if (d >= 200 && d <= 2000) { sum += d; count++; }
    }
    return count ? clampBpm(60000 / (sum / count)) : null;
  }

  class Metronome {
    constructor(onBeat) {
      this.onBeat = onBeat;
      this.ctx = null;
      this.isRunning = false;
      this.bpm = 120;
      this.ts = "4/4";
      this.volume = 0.75;
      this.currentBeat = 0;
      this.nextNoteTime = 0;
      this.timer = null;
      this.uiTimers = [];
    }
    setBpm(b) { this.bpm = clampBpm(b); }
    setTimeSignature(ts) { this.ts = ts; if (this.currentBeat >= TIME_SIGNATURES[ts]) this.currentBeat = 0; }
    setVolume(v) { this.volume = Math.max(0, Math.min(1, v)); }
    async start() {
      if (this.isRunning) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!this.ctx || this.ctx.state === "closed") this.ctx = new AC();
      if (this.ctx.state === "suspended") await this.ctx.resume();
      this.isRunning = true;
      this.currentBeat = 0;
      this.nextNoteTime = this.ctx.currentTime + 0.04;
      this.timer = window.setInterval(() => this.scheduler(), 25);
    }
    stop() {
      this.isRunning = false;
      if (this.timer !== null) { window.clearInterval(this.timer); this.timer = null; }
      this.uiTimers.forEach((id) => window.clearTimeout(id));
      this.uiTimers = [];
      this.currentBeat = 0;
    }
    scheduler() {
      if (!this.ctx || !this.isRunning) return;
      while (this.nextNoteTime < this.ctx.currentTime + 0.12) {
        this.scheduleBeat(this.currentBeat, this.nextNoteTime);
        this.nextNoteTime += bpmToIntervalSec(this.bpm, this.ts);
        this.currentBeat = (this.currentBeat + 1) % TIME_SIGNATURES[this.ts];
      }
    }
    scheduleBeat(beat, time) {
      const isAccent = beat === 0;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = isAccent ? "triangle" : "sine";
      osc.frequency.setValueAtTime(isAccent ? 1120 : 780, time);
      const peak = Math.max(0.01, this.volume * (isAccent ? 0.55 : 0.35));
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.exponentialRampToValueAtTime(peak, time + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);
      osc.connect(gain); gain.connect(this.ctx.destination);
      osc.start(time); osc.stop(time + 0.065);

      const delay = Math.max(0, (time - this.ctx.currentTime) * 1000);
      const id = window.setTimeout(() => { if (this.isRunning) this.onBeat(beat, isAccent); }, delay);
      this.uiTimers.push(id);
      if (this.uiTimers.length > 16) this.uiTimers.shift();
    }
  }

  NS.Metronome = { TIME_SIGNATURES, clampBpm, bpmToIntervalSec, computeTapTempoBpm, Metronome };
})(typeof window !== "undefined" ? window : globalThis);
