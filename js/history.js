(function (root) {
  "use strict";
  const NS = (root.TunerPro = root.TunerPro || {});
  const KEY = "tuner_pro_vanilla_history_v1";
  const MAX = 50;

  function loadHistory() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.slice(0, MAX) : [];
    } catch { return []; }
  }

  function saveHistory(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX))); } catch {}
  }

  function clearHistory() {
    try { localStorage.removeItem(KEY); } catch {}
    return [];
  }

  function addEntry(list, candidate) {
    const latest = list[0];
    if (latest) {
      const same = latest.intlName === candidate.intlName && latest.octave === candidate.octave;
      const elapsed = candidate.timestamp - latest.timestamp;
      if (same && elapsed < 2200) return { updated: list, added: false };
      if (!same && elapsed < 700) return { updated: list, added: false };
    }
    const updated = [{ ...candidate, id: String(candidate.timestamp) + "-" + Math.random().toString(36).slice(2, 6) }, ...list].slice(0, MAX);
    saveHistory(updated);
    return { updated, added: true };
  }

  NS.History = { loadHistory, saveHistory, clearHistory, addEntry };
})(typeof window !== "undefined" ? window : globalThis);
