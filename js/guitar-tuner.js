(function (root) {
  "use strict";
  const NS = (root.TunerPro = root.TunerPro || {});
  const { midiToFrequency, getTuningStatus } = NS.Theory;

  function findClosestTargetString(freq, strings, a4Hz, toleranceCents) {
    if (!strings || !strings.length || freq <= 0) return null;
    let best = null;
    for (const s of strings) {
      const targetFreq = midiToFrequency(s.midi, a4Hz);
      const cents = 1200 * Math.log2(freq / targetFreq);
      const absCents = Math.abs(cents);
      if (!best || absCents < best.absCents) {
        best = {
          stringItem: s,
          targetFreq,
          cents,
          absCents,
          status: getTuningStatus(cents, toleranceCents),
        };
      }
    }
    return best;
  }

  function evaluateStringMatch(freq, targetString, a4Hz, toleranceCents) {
    const targetFreq = midiToFrequency(targetString.midi, a4Hz);
    const cents = 1200 * Math.log2(freq / targetFreq);
    return {
      stringItem: targetString,
      targetFreq,
      cents,
      absCents: Math.abs(cents),
      status: getTuningStatus(cents, toleranceCents),
    };
  }

  NS.GuitarTuner = { findClosestTargetString, evaluateStringMatch };
})(typeof window !== "undefined" ? window : globalThis);
