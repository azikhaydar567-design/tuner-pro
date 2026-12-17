(function (root) {
  "use strict";
  const NS = (root.TunerPro = root.TunerPro || {});
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));

  const state = {
    settings: NS.Settings.loadSettings(),
    history: NS.History.loadHistory(),
    micActive: false,
    lockedString: null,
    tunedStrings: {},
    toneNoteIndex: 9,
    toneOctave: 4,
    toneVolume: 0.45,
    toneWaveform: "sine",
    tonePulse: false,
    bpm: 120,
    ts: "4/4",
    tapTimes: [],
    canvasMode: "trace",
    traceSamples: [],
    traceCenter: 60,
    waveBuffer: null,
    lastVoiced: 0,
    sm: { level: 0, stability: 0, clarity: 0 },
  };

  const audio = new NS.AudioManager.AudioManager();
  const smoother = new NS.PitchDetection.PitchSmoother(0.26);
  const toneGen = new NS.ToneGenerator();
  const metronome = new NS.Metronome.Metronome((beat) => renderBeats(beat));
  let rafId = 0, lastFrame = 0;

  function showError(msg) {
    $("errorText").textContent = msg;
    $("errorBanner").classList.remove("hidden");
  }

  function applyTheme() {
    document.documentElement.classList.toggle("dark", state.settings.theme === "dark");
    $("themeBtn").textContent = state.settings.theme === "dark" ? "Kunduzgi" : "Tungi";
  }

  function updateNotationUI() {
    $("notationBtn").textContent = state.settings.notation === "intl" ? "Xalqaro (C D E)" : "Solfedjio (do re mi)";
    NS.TunerUI.renderPiano($("piano"), state.settings.notation, (pc, oct) => {
      state.toneNoteIndex = pc; state.toneOctave = oct;
      $("toneOctave").value = String(oct);
      playTone();
    });
    renderToneButtons();
    renderToneHeader();
    renderStrings();
    renderHistory();
  }

  function renderInstruments() {
    const group = $("instrumentGroup");
    group.innerHTML = "";
    NS.Instruments.INSTRUMENTS.forEach((inst) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn" + (inst.id === state.settings.selectedInstrumentId ? " btn-active" : "");
      btn.textContent = inst.nameUz;
      btn.addEventListener("click", () => {
        state.settings.selectedInstrumentId = inst.id;
        state.settings.selectedPresetId = inst.presets[0]?.id || "standard";
        state.settings.toleranceCents = inst.toleranceCents;
        state.lockedString = null;
        state.tunedStrings = {};
        NS.Settings.saveSettings(state.settings);
        if (state.micActive) audio.setFftSize(inst.fftSize);
        renderInstruments();
        renderStrings();
      });
      group.appendChild(btn);
    });
    const active = NS.Instruments.getInstrumentById(state.settings.selectedInstrumentId);
    $("instDesc").textContent = active.nameUz + " — " + active.descriptionUz;
    $("instRange").textContent = `Diapazon: ${active.minFreq}–${active.maxFreq} Hz`;
    $("tolSlider").value = String(state.settings.toleranceCents);
    $("tolVal").textContent = `±${state.settings.toleranceCents} sent`;
    $("meterZone").style.left = `${50 - state.settings.toleranceCents}%`;
    $("meterZone").style.width = `${state.settings.toleranceCents * 2}%`;
  }

  function getActivePreset() {
    const inst = NS.Instruments.getInstrumentById(state.settings.selectedInstrumentId);
    if (!inst.presets.length) return null;
    return inst.presets.find((p) => p.id === state.settings.selectedPresetId) || inst.presets[0];
  }

  function renderStrings(activeMatch) {
    const inst = NS.Instruments.getInstrumentById(state.settings.selectedInstrumentId);
    const panel = $("strings-panel");
    const preset = getActivePreset();
    if (!preset) { panel.classList.add("hidden"); return; }
    panel.classList.remove("hidden");
    $("stringsTitle").textContent = inst.nameUz + " — Torlar boʻyicha sozlash";

    const sel = $("presetSelect");
    sel.innerHTML = "";
    inst.presets.forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.id; opt.textContent = p.nameUz; opt.selected = p.id === preset.id;
      sel.appendChild(opt);
    });
    sel.classList.toggle("hidden", inst.presets.length <= 1);

    const grid = $("stringsGrid");
    grid.innerHTML = "";
    preset.strings.forEach((s) => {
      const hz = NS.Theory.midiToFrequency(s.midi, state.settings.a4Hz);
      const isMatch = activeMatch && activeMatch.stringItem.stringNumber === s.stringNumber;
      const isLocked = state.lockedString === s.stringNumber;
      const isTuned = Boolean(state.tunedStrings[s.stringNumber]);
      const card = document.createElement("div");
      card.className = "string-card" + (isMatch ? " " + (activeMatch.status === "in-tune" ? "tuned" : activeMatch.status) : isLocked ? " locked" : isTuned ? " tuned" : "");
      const label = state.settings.notation === "solfege" ? NS.Theory.SOLFEGE_NOTES[s.noteIndex] + s.octave : s.label;

      const top = document.createElement("div");
      top.className = "string-top";
      const leftBtn = document.createElement("button");
      leftBtn.type = "button";
      leftBtn.className = "btn";
      leftBtn.style.cssText = "border:0;padding:0;background:transparent;display:block;text-align:left";
      leftBtn.innerHTML = `<div style="font-size:0.7rem;color:var(--muted)">${s.stringNumber}-tor ${isLocked ? "(Qulf)" : ""}</div><div class="string-note">${label} <span class="string-hz mono">${hz.toFixed(1)} Hz</span></div>`;
      leftBtn.addEventListener("click", () => {
        state.lockedString = state.lockedString === s.stringNumber ? null : s.stringNumber;
        renderStrings();
      });

      const playBtn = document.createElement("button");
      playBtn.type = "button";
      playBtn.className = "btn";
      playBtn.textContent = "♪";
      playBtn.setAttribute("aria-label", s.label + " tovushini chalish");
      playBtn.addEventListener("click", () => {
        toneGen.play(hz, { volume: state.toneVolume, waveform: state.toneWaveform, pulseMode: state.tonePulse });
        $("tonePlayBtn").textContent = "Toʻxtatish";
        $("tonePlayBtn").className = "btn btn-danger";
      });

      top.appendChild(leftBtn); top.appendChild(playBtn);
      const st = document.createElement("div");
      st.className = "string-status mono";
      if (isMatch) {
        st.textContent = activeMatch.status === "in-tune" ? "Sozlangan!" : activeMatch.cents < 0 ? `↑ Torting (${activeMatch.cents.toFixed(0)})` : `↓ Boʻshating (+${activeMatch.cents.toFixed(0)})`;
        st.className += activeMatch.status === "in-tune" ? " c-good" : activeMatch.status === "flat" ? " c-flat" : " c-sharp";
      } else {
        st.textContent = isTuned ? "Sozlangan" : isLocked ? "Qulflangan" : "Kutilmoqda";
      }
      card.appendChild(top); card.appendChild(st); grid.appendChild(card);
    });
  }

  function renderToneButtons() {
    const box = $("toneNotes");
    box.innerHTML = "";
    NS.Theory.INTL_NOTES.forEach((n, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn" + (idx === state.toneNoteIndex ? " btn-active" : "");
      btn.textContent = state.settings.notation === "solfege" ? NS.Theory.SOLFEGE_NOTES[idx] : n;
      btn.addEventListener("click", () => {
        state.toneNoteIndex = idx;
        renderToneButtons(); renderToneHeader();
        if (toneGen.isPlaying) {
          const f = NS.Theory.midiToFrequency(NS.Theory.noteToMidi(state.toneNoteIndex, state.toneOctave), state.settings.a4Hz);
          toneGen.updateFrequency(f);
        }
      });
      box.appendChild(btn);
    });
  }

  function renderToneHeader() {
    const f = NS.Theory.midiToFrequency(NS.Theory.noteToMidi(state.toneNoteIndex, state.toneOctave), state.settings.a4Hz);
    $("toneHz").textContent = f.toFixed(2) + " Hz";
    $("toneLabel").textContent = NS.Theory.INTL_NOTES[state.toneNoteIndex] + state.toneOctave;
  }

  function playTone() {
    const f = NS.Theory.midiToFrequency(NS.Theory.noteToMidi(state.toneNoteIndex, state.toneOctave), state.settings.a4Hz);
    toneGen.play(f, { volume: state.toneVolume, waveform: state.toneWaveform, pulseMode: state.tonePulse });
    $("tonePlayBtn").textContent = "Toʻxtatish";
    $("tonePlayBtn").className = "btn btn-danger";
  }

  function renderBeats(activeBeat) {
    const total = NS.Metronome.TIME_SIGNATURES[state.ts] || 4;
    const row = $("beatsRow");
    row.innerHTML = "";
    for (let i = 0; i < total; i++) {
      const d = document.createElement("div");
      d.className = "beat-dot" + (i === 0 ? " accent" : "") + (activeBeat === i ? " active" : "");
      d.textContent = String(i + 1);
      row.appendChild(d);
    }
  }

  function renderHistory() {
    const box = $("historyBody");
    if (!state.history.length) {
      box.innerHTML = '<div class="empty-box">Hali notalar yozilmadi. Mikrofonni yoqib chaling yoki kuylang.</div>';
      return;
    }
    const rows = state.history.slice(0, 15).map((e) => {
      const note = state.settings.notation === "solfege" ? e.solfegeName : e.intlName;
      const st = e.status === "in-tune" ? '<span class="c-good">Toʻgʻri</span>' : e.status === "flat" ? '<span class="c-flat">Past</span>' : '<span class="c-sharp">Baland</span>';
      const tm = new Date(e.timestamp).toLocaleTimeString("uz-UZ");
      return `<tr><td><strong>${note}</strong></td><td class="mono">${e.octave}</td><td class="mono">${e.frequency.toFixed(1)} Hz</td><td class="mono">${e.cents >= 0 ? "+" : ""}${e.cents.toFixed(0)}</td><td>${st}</td><td class="mono">${tm}</td></tr>`;
    }).join("");
    box.innerHTML = `<table><thead><tr><th>Nota</th><th>Oktava</th><th>Hz</th><th>Sent</th><th>Holat</th><th>Vaqt</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  function frame(t) {
    rafId = requestAnimationFrame(frame);
    if (t - lastFrame < 33) return;
    lastFrame = t;
    NS.TunerUI.drawCanvas($("traceCanvas"), state, state.settings.notation);
    if (!state.micActive) return;

    const buf = audio.readTimeDomainData();
    if (!buf) return;
    state.waveBuffer = buf;
    const inst = NS.Instruments.getInstrumentById(state.settings.selectedInstrumentId);
    const res = NS.PitchDetection.detectPitch(buf, {
      sampleRate: audio.sampleRate,
      minFreq: inst.minFreq,
      maxFreq: inst.maxFreq,
      noiseThresholdDb: state.settings.noiseThresholdDb,
      sensitivity: state.settings.sensitivity,
    });

    const now = performance.now();
    $("dbfsText").textContent = res.peak >= 0.98 ? "CLIP!" : Math.max(-90, res.dbfs).toFixed(0) + " dBFS";
    $("dbfsBar").style.width = clamp(((res.dbfs + 65) / 65) * 100) + "%";
    const lvlScore = clamp(100 - Math.max(0, -26 - res.dbfs) * 3.5 - Math.max(0, res.dbfs + 6) * 8);
    state.sm.level = state.sm.level * 0.85 + lvlScore * 0.15;
    $("qLevelBar").style.width = clamp(((res.dbfs + 60) / 60) * 100) + "%";
    $("qLevelText").textContent = res.dbfs < -48 ? "Past" : res.dbfs < -8 ? "Yaxshi" : "Baland";

    while (state.traceSamples.length && now - state.traceSamples[0].t > 6000) state.traceSamples.shift();

    if (res.voiced && res.frequency) {
      const raw = NS.Theory.frequencyToNoteInfo(res.frequency, state.settings.a4Hz, state.settings.toleranceCents);
      const smMidi = smoother.push(raw.midi);
      const smFreq = NS.Theory.midiToFrequency(smMidi, state.settings.a4Hz);
      const info = NS.Theory.frequencyToNoteInfo(smFreq, state.settings.a4Hz, state.settings.toleranceCents);
      state.traceSamples.push({ t: now, midi: info.midi });
      state.traceCenter += (info.midi - state.traceCenter) * 0.12;
      state.lastVoiced = now;

      let activeMatch = null;
      const preset = getActivePreset();
      if (preset) {
        const locked = state.lockedString ? preset.strings.find((s) => s.stringNumber === state.lockedString) : null;
        activeMatch = locked
          ? NS.GuitarTuner.evaluateStringMatch(smFreq, locked, state.settings.a4Hz, state.settings.toleranceCents)
          : NS.GuitarTuner.findClosestTargetString(smFreq, preset.strings, state.settings.a4Hz, state.settings.toleranceCents);
        if (activeMatch && activeMatch.status === "in-tune") {
          state.tunedStrings[activeMatch.stringItem.stringNumber] = true;
        }
        renderStrings(activeMatch);
      }

      const cents = activeMatch ? activeMatch.cents : info.cents;
      const status = activeMatch ? activeMatch.status : info.status;
      const color = status === "in-tune" ? "var(--good)" : status === "flat" ? "var(--flat)" : "var(--sharp)";
      $("micStatus").textContent = "Ovoz aniqlandi";
      $("noteText").textContent = state.settings.notation === "solfege" ? info.solfegeName : info.intlName;
      $("noteText").style.color = color;
      $("octaveText").textContent = String(info.octave);
      $("telemetryText").textContent = `${info.detectedFreq.toFixed(1)} Hz · ${cents >= 0 ? "+" : ""}${cents.toFixed(0)} sent`;
      $("needle").style.opacity = "1";
      $("needle").style.left = (50 + clamp(cents, -50, 50)) + "%";
      const deg = (clamp(cents, -50, 50) / 50) * 44;
      const rad = ((deg - 90) * Math.PI) / 180;
      $("arcNeedle").setAttribute("x2", (180 + 110 * Math.cos(rad)).toFixed(1));
      $("arcNeedle").setAttribute("y2", (145 + 110 * Math.sin(rad)).toFixed(1));
      $("arcNeedle").setAttribute("stroke", color);
      $("verdictText").textContent = status === "in-tune" ? "Toʻgʻri sozlangan!" : cents < 0 ? "Past — biroz koʻtaring" : "Baland — biroz pasaytiring";
      $("verdictText").style.color = color;
      $("clarityText").textContent = Math.round(res.clarity * 100) + "%";
      $("clarityBar").style.width = Math.round(res.clarity * 100) + "%";
      NS.TunerUI.lightPianoKey($("piano"), info.noteIndex, status);

      state.sm.clarity = state.sm.clarity * 0.85 + clamp(((res.clarity - 0.55) / 0.42) * 100) * 0.15;
      $("qClarBar").style.width = state.sm.clarity + "%";
      $("qClarText").textContent = state.sm.clarity > 80 ? "Toza" : "Yaxshi";
      const recent = state.traceSamples.filter((s) => now - s.t < 1000).map((s) => s.midi);
      if (recent.length >= 6) {
        const mean = recent.reduce((a, b) => a + b, 0) / recent.length;
        const std = Math.sqrt(recent.reduce((a, b) => a + (b - mean) ** 2, 0) / recent.length) * 100;
        state.sm.stability = state.sm.stability * 0.85 + clamp(100 - std * 2.5) * 0.15;
        $("qStabBar").style.width = state.sm.stability + "%";
        $("qStabText").textContent = std < 10 ? "Barqaror" : "Oʻrtacha";
        $("qScore").textContent = String(Math.round(0.4 * state.sm.clarity + 0.4 * state.sm.stability + 0.2 * state.sm.level));
        $("qLabel").textContent = "Baholandi";

        if (res.clarity > 0.78) {
          const { updated, added } = NS.History.addEntry(state.history, {
            intlName: info.intlName, solfegeName: info.solfegeName, octave: info.octave,
            frequency: info.detectedFreq, cents: info.cents, status: info.status, timestamp: Date.now(),
          });
          if (added) { state.history = updated; renderHistory(); }
        }
      }
    } else if (now - state.lastVoiced > 480) {
      smoother.reset();
      $("noteText").textContent = "—";
      $("noteText").style.color = "";
      $("octaveText").textContent = "";
      $("needle").style.opacity = "0";
      $("micStatus").textContent = "Tinglayapman…";
      NS.TunerUI.lightPianoKey($("piano"), null, null);
    }
  }

  async function toggleMic() {
    if (state.micActive) {
      audio.stop();
      state.micActive = false;
      $("micBtn").textContent = "Mikrofonni yoqish";
      $("micBtn").className = "btn btn-primary";
      $("micStatus").textContent = "Mikrofon oʻchiq";
      $("verdictText").textContent = "Mikrofon oʻchiq";
      return;
    }
    try {
      const inst = NS.Instruments.getInstrumentById(state.settings.selectedInstrumentId);
      await audio.start({ deviceId: state.settings.selectedDeviceId || undefined, fftSize: inst.fftSize });
      state.micActive = true;
      state.lastVoiced = performance.now();
      $("micBtn").textContent = "Toʻxtatish";
      $("micBtn").className = "btn btn-danger";
      $("micStatus").textContent = "Tinglayapman…";
      await refreshDevices();
    } catch (e) {
      showError(NS.AudioManager.mapMicrophoneError(e));
    }
  }

  async function refreshDevices() {
    $("permStatus").textContent = await NS.AudioManager.queryMicPermission();
    const list = await NS.AudioManager.listAudioInputDevices();
    const sel = $("micDeviceSelect");
    sel.innerHTML = '<option value="">Tizim standart mikrofoni</option>';
    list.forEach((d) => {
      const o = document.createElement("option");
      o.value = d.deviceId; o.textContent = d.label; o.selected = d.deviceId === state.settings.selectedDeviceId;
      sel.appendChild(o);
    });
  }

  function bindEvents() {
    $("micBtn").addEventListener("click", () => void toggleMic());
    $("closeErrorBtn").addEventListener("click", () => $("errorBanner").classList.add("hidden"));
    $("themeBtn").addEventListener("click", () => {
      state.settings.theme = state.settings.theme === "dark" ? "light" : "dark";
      NS.Settings.saveSettings(state.settings);
      applyTheme();
    });
    $("notationBtn").addEventListener("click", () => {
      state.settings.notation = state.settings.notation === "intl" ? "solfege" : "intl";
      NS.Settings.saveSettings(state.settings);
      updateNotationUI();
    });
    $("fullscreenBtn").addEventListener("click", async () => {
      try {
        if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
        else await document.exitFullscreen();
      } catch { showError("Toʻliq ekran rejimi brauzer tomonidan cheklangan."); }
    });
    $("openSettingsBtn").addEventListener("click", () => { $("settingsModal").classList.remove("hidden"); void refreshDevices(); });
    $("closeSettingsBtn").addEventListener("click", () => $("settingsModal").classList.add("hidden"));
    $("micDeviceSelect").addEventListener("change", (e) => {
      state.settings.selectedDeviceId = e.target.value; NS.Settings.saveSettings(state.settings);
    });
    $("sensSlider").addEventListener("input", (e) => {
      state.settings.sensitivity = Number(e.target.value);
      $("sensVal").textContent = Math.round(state.settings.sensitivity * 100) + "%";
      NS.Settings.saveSettings(state.settings);
    });
    $("noiseSlider").addEventListener("input", (e) => {
      state.settings.noiseThresholdDb = Number(e.target.value);
      $("noiseVal").textContent = state.settings.noiseThresholdDb + " dBFS";
      NS.Settings.saveSettings(state.settings);
    });
    $("a4Slider").addEventListener("input", (e) => {
      state.settings.a4Hz = Number(e.target.value);
      $("a4Val").textContent = state.settings.a4Hz + " Hz";
      $("a4Label").textContent = "A4 = " + state.settings.a4Hz + " Hz";
      NS.Settings.saveSettings(state.settings);
      renderToneHeader(); renderStrings();
    });
    $("tolSlider").addEventListener("input", (e) => {
      state.settings.toleranceCents = Number(e.target.value);
      $("tolVal").textContent = "±" + state.settings.toleranceCents + " sent";
      $("meterZone").style.left = `${50 - state.settings.toleranceCents}%`;
      $("meterZone").style.width = `${state.settings.toleranceCents * 2}%`;
      NS.Settings.saveSettings(state.settings);
    });

    $("presetSelect").addEventListener("change", (e) => {
      state.settings.selectedPresetId = e.target.value;
      state.lockedString = null; state.tunedStrings = {};
      NS.Settings.saveSettings(state.settings);
      renderStrings();
    });
    $("resetStringsBtn").addEventListener("click", () => { state.tunedStrings = {}; renderStrings(); });

    $("toneOctave").addEventListener("change", (e) => {
      state.toneOctave = Number(e.target.value); renderToneHeader();
      if (toneGen.isPlaying) toneGen.updateFrequency(NS.Theory.midiToFrequency(NS.Theory.noteToMidi(state.toneNoteIndex, state.toneOctave), state.settings.a4Hz));
    });
    $("toneWaveform").addEventListener("change", (e) => {
      state.toneWaveform = e.target.value;
      if (toneGen.isPlaying) playTone();
    });
    $("toneVolume").addEventListener("input", (e) => {
      state.toneVolume = Number(e.target.value);
      toneGen.updateVolume(state.toneVolume);
    });
    $("tonePlayBtn").addEventListener("click", () => {
      if (toneGen.isPlaying) {
        toneGen.stop();
        $("tonePlayBtn").textContent = "Chalistirish";
        $("tonePlayBtn").className = "btn btn-primary";
      } else playTone();
    });
    $("tonePulseBtn").addEventListener("click", () => {
      state.tonePulse = !state.tonePulse;
      $("tonePulseBtn").classList.toggle("btn-active", state.tonePulse);
      if (toneGen.isPlaying) playTone();
    });

    const setBpm = (b) => {
      state.bpm = NS.Metronome.clampBpm(b);
      $("bpmInput").value = String(state.bpm);
      $("bpmSlider").value = String(state.bpm);
      metronome.setBpm(state.bpm);
    };
    $("bpmMinus").addEventListener("click", () => setBpm(state.bpm - 1));
    $("bpmPlus").addEventListener("click", () => setBpm(state.bpm + 1));
    $("bpmInput").addEventListener("change", (e) => setBpm(Number(e.target.value)));
    $("bpmSlider").addEventListener("input", (e) => setBpm(Number(e.target.value)));
    $("metroVolume").addEventListener("input", (e) => metronome.setVolume(Number(e.target.value)));
    $("tsGroup").querySelectorAll("button").forEach((b) => {
      b.addEventListener("click", () => {
        state.ts = b.dataset.ts;
        metronome.setTimeSignature(state.ts);
        $("tsGroup").querySelectorAll("button").forEach((x) => x.classList.toggle("btn-active", x === b));
        renderBeats(null);
      });
    });
    $("metroPlayBtn").addEventListener("click", async () => {
      if (metronome.isRunning) {
        metronome.stop();
        $("metroPlayBtn").textContent = "Boshlash";
        $("metroPlayBtn").className = "btn btn-primary";
        renderBeats(null);
      } else {
        await metronome.start();
        $("metroPlayBtn").textContent = "Toʻxtatish";
        $("metroPlayBtn").className = "btn btn-danger";
      }
    });
    $("tapTempoBtn").addEventListener("click", () => {
      const now = performance.now();
      if (state.tapTimes.length && now - state.tapTimes[state.tapTimes.length - 1] > 2200) state.tapTimes = [now];
      else state.tapTimes.push(now);
      const bpm = NS.Metronome.computeTapTempoBpm(state.tapTimes);
      if (bpm) setBpm(bpm);
    });

    $("modeTraceBtn").addEventListener("click", () => {
      state.canvasMode = "trace";
      $("modeTraceBtn").classList.add("btn-active");
      $("modeWaveBtn").classList.remove("btn-active");
    });
    $("modeWaveBtn").addEventListener("click", () => {
      state.canvasMode = "wave";
      $("modeWaveBtn").classList.add("btn-active");
      $("modeTraceBtn").classList.remove("btn-active");
    });
    $("clearHistoryBtn").addEventListener("click", () => {
      state.history = NS.History.clearHistory(); renderHistory();
    });

    window.addEventListener("keydown", (e) => {
      if (["INPUT", "SELECT", "TEXTAREA"].includes(e.target?.tagName)) return;
      if (e.code === "Space") { e.preventDefault(); void toggleMic(); }
      else if (e.key === "m" || e.key === "M") { e.preventDefault(); $("metroPlayBtn").click(); }
      else if (e.key === "t" || e.key === "T") { e.preventDefault(); $("tonePlayBtn").click(); }
      else if (e.key === "d" || e.key === "D") { e.preventDefault(); $("themeBtn").click(); }
      else if (e.key === "f" || e.key === "F") { e.preventDefault(); $("fullscreenBtn").click(); }
    });
  }

  applyTheme();
  renderInstruments();
  updateNotationUI();
  renderBeats(null);
  bindEvents();
  rafId = requestAnimationFrame(frame);
  window.addEventListener("beforeunload", () => { cancelAnimationFrame(rafId); audio.stop(); metronome.stop(); toneGen.stop(); });
})(typeof window !== "undefined" ? window : globalThis);
