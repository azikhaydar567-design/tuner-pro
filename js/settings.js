(function (root) {
  "use strict";
  const NS = (root.TunerPro = root.TunerPro || {});
  const KEY = "tuner_pro_vanilla_settings_v1";

  const DEFAULTS = {
    theme: "dark",
    notation: "intl",
    a4Hz: 440,
    sensitivity: 0.78,
    noiseThresholdDb: -46,
    toleranceCents: 8,
    selectedDeviceId: "",
    selectedInstrumentId: "chromatic",
    selectedPresetId: "standard",
  };

  function loadSettings() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : { ...DEFAULTS };
    } catch { return { ...DEFAULTS }; }
  }

  function saveSettings(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
  }

  NS.Settings = { DEFAULTS, loadSettings, saveSettings };
})(typeof window !== "undefined" ? window : globalThis);
