(function (root) {
  "use strict";
  const NS = (root.TunerPro = root.TunerPro || {});
  const { INTL_NOTES, SOLFEGE_NOTES } = NS.Theory;

  function renderPiano(container, notation, onKeyClick) {
    container.innerHTML = "";
    const WHITE = [0, 2, 4, 5, 7, 9, 11, 0];
    const BLACK = [[0, 1], [1, 3], [3, 6], [4, 8], [5, 10]];
    WHITE.forEach((pc, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "key white";
      btn.dataset.pc = String(pc);
      btn.textContent = notation === "solfege" ? SOLFEGE_NOTES[pc] : INTL_NOTES[pc];
      btn.addEventListener("click", () => onKeyClick(pc, idx === 7 ? 5 : 4));
      container.appendChild(btn);
    });
    BLACK.forEach(([wIdx, pc]) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "key black";
      btn.dataset.pc = String(pc);
      btn.style.left = `calc(${(wIdx + 1) * 12.5}% - 3.6%)`;
      btn.setAttribute("aria-label", INTL_NOTES[pc] + "4");
      btn.addEventListener("click", () => onKeyClick(pc, 4));
      container.appendChild(btn);
    });
  }

  function lightPianoKey(container, pc, status) {
    const color = status === "in-tune" ? "var(--good)" : status === "flat" ? "var(--flat)" : "var(--sharp)";
    container.style.setProperty("--lit-color", color);
    container.querySelectorAll(".key").forEach((k) => {
      k.classList.toggle("lit", pc !== null && Number(k.dataset.pc) === pc);
    });
  }

  function drawCanvas(canvas, state, notation) {
    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const styles = getComputedStyle(document.documentElement);
    const lineCol = styles.getPropertyValue("--line").trim() || "#334155";
    const mutedCol = styles.getPropertyValue("--muted").trim() || "#94a3b8";
    const accentCol = styles.getPropertyValue("--accent").trim() || "#14b8a6";

    ctx.clearRect(0, 0, w, h);

    if (state.canvasMode === "wave") {
      ctx.strokeStyle = lineCol;
      ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
      const buf = state.waveBuffer;
      if (!state.micActive || !buf) return;
      ctx.strokeStyle = accentCol;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const step = Math.max(1, Math.floor(buf.length / w));
      let x = 0;
      for (let i = 0; i < buf.length && x <= w; i += step) {
        const y = h / 2 - buf[i] * (h * 0.42);
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        x++;
      }
      ctx.stroke();
      return;
    }

    const now = performance.now();
    const span = 14, left = 42, center = state.traceCenter;
    const toY = (m) => h / 2 - (m - center) * (h / span);
    const names = notation === "solfege" ? SOLFEGE_NOTES : INTL_NOTES;
    ctx.font = "11px JetBrains Mono, monospace";
    ctx.textBaseline = "middle";
    for (let n = Math.ceil(center - span / 2); n <= Math.floor(center + span / 2); n++) {
      const yy = toY(n), pc = ((n % 12) + 12) % 12;
      ctx.strokeStyle = lineCol;
      ctx.beginPath(); ctx.moveTo(left, yy); ctx.lineTo(w, yy); ctx.stroke();
      ctx.fillStyle = mutedCol;
      ctx.fillText(names[pc], 6, yy);
    }
    ctx.strokeStyle = accentCol;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    let prev = null;
    for (const s of state.traceSamples) {
      const x = left + (w - left) * (1 - (now - s.t) / 6000);
      if (x < left) continue;
      const yy = toY(s.midi);
      if (prev && s.t - prev.t < 320) ctx.lineTo(x, yy); else ctx.moveTo(x, yy);
      prev = s;
    }
    ctx.stroke();
  }

  NS.TunerUI = { renderPiano, lightPianoKey, drawCanvas };
})(typeof window !== "undefined" ? window : globalThis);
