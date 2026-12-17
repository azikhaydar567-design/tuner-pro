(function (root) {
  "use strict";
  const NS = (root.TunerPro = root.TunerPro || {});

  function mapMicrophoneError(err) {
    if (!err || typeof err !== "object") return "Mikrofonni ulashda kutilmagan xatolik.";
    switch (err.name) {
      case "NotAllowedError":
      case "PermissionDeniedError":
        return "Mikrofonga ruxsat berilmadi. Brauzer sozlamasidan mikrofon ruxsatini yoqing.";
      case "NotFoundError":
      case "DevicesNotFoundError":
        return "Mikrofon qurilmasi topilmadi.";
      case "NotReadableError":
      case "TrackStartError":
        return "Mikrofon boshqa dastur tomonidan band qilingan.";
      case "OverconstrainedError":
        return "Tanlangan mikrofon topilmadi. Standart mikrofonga qayting.";
      default:
        return err.message ? "Mikrofon xatoligi: " + err.message : "Mikrofon ulanmadi.";
    }
  }

  async function queryMicPermission() {
    try {
      if (!navigator.permissions?.query) return "unknown";
      const s = await navigator.permissions.query({ name: "microphone" });
      return s.state || "unknown";
    } catch { return "unknown"; }
  }

  async function listAudioInputDevices() {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return [];
      const list = await navigator.mediaDevices.enumerateDevices();
      return list.filter((d) => d.kind === "audioinput").map((d, i) => ({
        deviceId: d.deviceId,
        label: d.label || "Mikrofon " + (i + 1),
      }));
    } catch { return []; }
  }

  class AudioManager {
    constructor() {
      this.ctx = null;
      this.stream = null;
      this.source = null;
      this.analyser = null;
      this.buffer = null;
    }
    get isActive() { return Boolean(this.stream && this.analyser && this.ctx); }
    get sampleRate() { return this.ctx ? this.ctx.sampleRate : 48000; }
    async start(opts) {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Brauzeringiz Web Audio mikrofon API ni qoʻllab-quvvatlamaydi.");
      }
      this.stop();
      const constraints = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
      if (opts?.deviceId) constraints.deviceId = { exact: opts.deviceId };
      const stream = await navigator.mediaDevices.getUserMedia({ audio: constraints, video: false });
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      if (ctx.state === "suspended") await ctx.resume();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = opts?.fftSize || 4096;
      analyser.smoothingTimeConstant = 0;
      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser);
      this.stream = stream;
      this.ctx = ctx;
      this.source = source;
      this.analyser = analyser;
      this.buffer = new Float32Array(analyser.fftSize);
    }
    setFftSize(fftSize) {
      if (this.analyser && this.analyser.fftSize !== fftSize) {
        this.analyser.fftSize = fftSize;
        this.buffer = new Float32Array(fftSize);
      }
    }
    readTimeDomainData() {
      if (!this.analyser || !this.buffer) return null;
      this.analyser.getFloatTimeDomainData(this.buffer);
      return this.buffer;
    }
    stop() {
      try { this.source?.disconnect(); } catch {}
      try { this.analyser?.disconnect(); } catch {}
      if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
      if (this.ctx && this.ctx.state !== "closed") void this.ctx.close();
      this.ctx = null; this.stream = null; this.source = null; this.analyser = null; this.buffer = null;
    }
  }

  NS.AudioManager = { AudioManager, mapMicrophoneError, queryMicPermission, listAudioInputDevices };
})(typeof window !== "undefined" ? window : globalThis);
