/* Interests page: a drum machine on a record, and three toys. */
(() => {
  "use strict";
  const { $, $$, say, vinyl, label, TAU, DEG, clamp, ease, wrap, loop, fit, calm, audio, hiss } = Site;

  /* ---------- drum machine ---------- */
  const ROWS = ["Kick", "Snare", "Hat", "Bass"], STEPS = 16, el = $(".deck"), canvas = $("canvas", el), hand = $("#hand"), status = $("#step"), runs = $$("[data-run]"), tempo = $("#bpm");
  const BEAT = ["x.....x.x..x....", "....x.......x...", "x.x.x.x.x.x.x.xx", "x.....x...x..x.."], grid = BEAT.map((r) => [...r].map((c) => c === "x"));
  const R = (row) => 466 - row * 66, TOP = -TAU / 4, sel = { row: 0, step: 0, on: false }, flash = new Float32Array(64);
  const x = canvas.getContext("2d"); canvas.width = canvas.height = 1440;
  function paint() {
    x.setTransform(1.5, 0, 0, 1.5, 0, 0); x.clearRect(0, 0, 960, 960); vinyl(x, 960);
    for (let r = 0; r < 4; r++) for (let s = 0; s < STEPS; s++) {
      const a0 = TOP + (s / STEPS) * TAU + 0.012, a1 = TOP + ((s + 1) / STEPS) * TAU - 0.012, f = flash[r * 16 + s];
      x.beginPath(); x.arc(480, 480, R(r), a0, a1); x.arc(480, 480, R(r) - 56, a1, a0, true); x.closePath();
      x.fillStyle = grid[r][s] ? [`rgb(255 ${46 + 200 * f} ${154 + 80 * f})`, `rgb(${39 + 216 * f} 232 255)`, `rgb(255 ${190 + 60 * f} 250)`, `rgb(${140 + 110 * f} ${84 + 160 * f} 255)`][r] : s % 4 === 0 ? "#3A2670" : "#24134C"; x.fill();
      if (sel.on && sel.row === r && sel.step === s) { x.strokeStyle = "#fff"; x.lineWidth = 5; x.stroke(); }
    }
    label(x, 960, "V1dar", "9,000+ streams");
  }
  const voice = {
    env(ac, t, peak, len) { const g = ac.createGain(); g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); g.connect(ac.destination); return g; },
    osc(ac, t, type, f0, f1, len, peak) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len * 0.6); o.connect(this.env(ac, t, peak, len)); o.start(t); o.stop(t + len); },
    noise(ac, t, hz, len, peak) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = hiss(ac); f.type = "highpass"; f.frequency.value = hz; s.connect(f).connect(this.env(ac, t, peak, len)); s.start(t, Math.random()); s.stop(t + len); },
  };
  const NOTE = [55, 55, 65.4, 49];
  const hit = (r, s, t) => { const ac = audio(); if (r === 0) voice.osc(ac, t, "sine", 150, 42, 0.32, 0.85); if (r === 1) { voice.noise(ac, t, 1400, 0.2, 0.4); voice.osc(ac, t, "triangle", 220, 150, 0.12, 0.3); } if (r === 2) voice.noise(ac, t, 7500, 0.05, 0.18); if (r === 3) voice.osc(ac, t, "triangle", NOTE[s >> 2], NOTE[s >> 2], 0.3, 0.42); };

  let on = false, next = 0, step = 0, queue = [], angle = 0;
  const len = () => 60 / +tempo.value / 4;
  const wake = loop(document.documentElement, (dt) => {
    let busy = false;
    if (on) {
      const ac = audio(); busy = true;
      while (next < ac.currentTime + 0.12) { for (let r = 0; r < 4; r++) if (grid[r][step]) hit(r, step, next); queue.push([next, step]); next += len(); step = (step + 1) % STEPS; }
      while (queue.length && queue[0][0] <= ac.currentTime) { const [t, s] = queue.shift(); angle = s; hand.dataset.t = t; for (let r = 0; r < 4; r++) if (grid[r][s]) { flash[r * 16 + s] = 1; if (r < 2) Cloud.kick(r ? 0.7 : 1.2); } }
      hand.style.rotate = ((angle + (calm ? 0.5 : clamp((ac.currentTime - +hand.dataset.t) / len(), 0, 1))) / STEPS) * 360 + "deg";
    }
    for (let i = 0; i < 64; i++) if (flash[i] > 0.01) { flash[i] *= Math.exp(-dt * 7); busy = true; } else flash[i] = 0;
    paint(); return busy;
  });
  const run = (v) => { on = v; runs.forEach((b, i) => { $("span", b).textContent = v ? "Stop the beat" : i ? "Play the beat" : "Play a beat"; }); if (v) { const ac = audio(); next = ac.currentTime + 0.05; step = 0; queue = []; } wake(); };
  runs.forEach((b) => b.addEventListener("click", () => run(!on))); document.addEventListener("visibilitychange", () => { if (document.hidden && on) run(false); }); addEventListener("pagehide", () => run(false));
  const cell = (e) => { const b = el.getBoundingClientRect(), X = e.clientX - b.left - b.width / 2, Y = e.clientY - b.top - b.height / 2, r = (Math.hypot(X, Y) * 960) / b.width, row = Math.floor((466 - r) / 66); return row < 0 || row > 3 || r > 466 ? null : [row, Math.floor((wrap(Math.atan2(Y, X) - TOP) / TAU) * STEPS)]; };
  const toggle = (r, s) => { grid[r][s] = !grid[r][s]; if (grid[r][s]) { hit(r, s, audio().currentTime); flash[r * 16 + s] = 1; } status.textContent = `${ROWS[r]}, step ${s + 1}, ${grid[r][s] ? "on" : "off"}`; wake(); };
  el.addEventListener("click", (e) => { const c = cell(e); if (c) toggle(...c); });
  el.addEventListener("pointermove", (e) => { const c = cell(e); say(c ? `${ROWS[c[0]]}, step ${c[1] + 1}` : ""); }); el.addEventListener("pointerleave", () => say(""));
  el.addEventListener("focus", () => { sel.on = el.matches(":focus-visible"); wake(); }); el.addEventListener("blur", () => { sel.on = false; wake(); });
  el.addEventListener("keydown", (e) => {
    const m = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
    if (m) { sel.row = (sel.row + m[0] + 4) % 4; sel.step = (sel.step + m[1] + STEPS) % STEPS; sel.on = true; status.textContent = `${ROWS[sel.row]}, step ${sel.step + 1}, ${grid[sel.row][sel.step] ? "on" : "off"}`; } else if (e.key === " " || e.key === "Enter") toggle(sel.row, sel.step); else return;
    e.preventDefault(); wake();
  });
  $("#clear").addEventListener("click", () => { grid.forEach((r) => r.fill(false)); wake(); }); $("#reset").addEventListener("click", () => { BEAT.forEach((r, i) => [...r].forEach((c, k) => { grid[i][k] = c === "x"; })); wake(); });
  tempo.addEventListener("input", () => { $("#bpmv").textContent = tempo.value; }); Site.type.then(() => wake());

  /* ---------- toys ---------- */
  const pointer = (c, wake) => { const p = { x: 0, y: 0, in: false }; const m = (e) => { const b = c.getBoundingClientRect(); p.x = e.clientX - b.left; p.y = e.clientY - b.top; p.in = true; wake(); }; c.addEventListener("pointermove", m); c.addEventListener("pointerdown", m); c.addEventListener("pointerleave", () => { p.in = false; wake(); }); return p; };
  const font = (c, n = 40) => { c.font = `${n}px Flaviotte, Oranienbaum, serif`; };
  const INK = "#EEE6FF";

  { // Formula 1: the car chases the pointer and laps on its own when left alone
    const c = $("#f1"), s = fit(c), car = { x: 200, y: 240, a: 0, v: 0 }, trail = []; let best = 0, wakeUp = () => {}; const p = pointer(c, () => wakeUp());
    s.wake = wakeUp = loop(c, (dt, t) => {
      const { ctx, w, h } = s, k = dt * 60, X = p.in ? p.x : w / 2 + Math.sin(t / 1.5) * w * 0.36, Y = p.in ? p.y : h / 2 + Math.sin(t / 0.75) * h * 0.26, dx = X - car.x, dy = Y - car.y, d = Math.hypot(dx, dy);
      if (!(calm && !p.in)) {
        let turn = Math.atan2(dy, dx) - car.a; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); car.a += turn * Math.min(0.12 * k, 1);
        const want = d > 10 ? Math.min(d * 0.08, 15) * (1 - Math.min(Math.abs(turn), 1.4) * 0.45) : 0; car.v += (want - car.v) * Math.min(0.1 * k, 1); car.x += Math.cos(car.a) * car.v * k; car.y += Math.sin(car.a) * car.v * k; trail.push([car.x, car.y, car.a, Math.abs(turn)]); if (trail.length > 160) trail.shift();
      }
      ctx.clearRect(0, 0, w, h); ctx.lineCap = "round";
      for (let i = 1; i < trail.length; i++) for (const o of [-13, 13]) { const [x0, y0, a0, sl] = trail[i - 1], [x1, y1, a1] = trail[i], q = i / trail.length; ctx.strokeStyle = `rgb(255 43 208/${q * clamp(0.25 + sl, 0, 0.9)})`; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x0 - Math.sin(a0) * o - Math.cos(a0) * 26, y0 + Math.cos(a0) * o - Math.sin(a0) * 26); ctx.lineTo(x1 - Math.sin(a1) * o - Math.cos(a1) * 26, y1 + Math.cos(a1) * o - Math.sin(a1) * 26); ctx.stroke(); }
      ctx.save(); ctx.translate(car.x, car.y); ctx.rotate(car.a); ctx.scale(2.2, 2.2); ctx.fillStyle = INK; for (const [a, b] of [[-13, -10], [-13, 6], [8, -9.5], [8, 5.5]]) ctx.fillRect(a, b, 9, 4);
      ctx.fillStyle = "#2BE7FF"; ctx.fillRect(-18, -8, 4, 16); ctx.fillRect(16, -9, 3, 18); ctx.fillStyle = "#FF2BD0"; ctx.beginPath(); ctx.moveTo(-15, -4); ctx.lineTo(3, -5.5); ctx.lineTo(20, -1.6); ctx.lineTo(20, 1.6); ctx.lineTo(3, 5.5); ctx.lineTo(-15, 4); ctx.fill(); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(-1, 0, 2.6, 0, TAU); ctx.fill(); ctx.restore();
      const kph = Math.round(car.v * 23); if (p.in) best = Math.max(best, kph); const m = Math.max(24, (w - 1312) / 2); ctx.fillStyle = INK; font(ctx, 72); ctx.fillText(kph, m, h - 40); const tw = ctx.measureText(kph).width; font(ctx, 28); ctx.fillText(`km/h${best ? `, best ${best}` : ""}`, m + tw + 12, h - 40);
      return !calm || p.in;
    });
  }

  { // A small feed-forward net, evaluated live
    const c = $("#nn"), layers = [4, 7, 7, 3], NAMES = ["F1", "Hip hop", "Code"]; let nodes = [], wakeUp = () => {}, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const W = layers.slice(1).map((n, l) => Array.from({ length: layers[l] }, () => Array.from({ length: n }, () => rnd() * 2 - 1)));
    const s = fit(c, ({ w, h }) => { const m = Math.max(48, (w - 1200) / 2), big = w > 700; nodes = layers.map((n, l) => Array.from({ length: n }, (_, i) => ({ x: m + (l * (w - m * 2 - (big ? 160 : 112))) / 3, y: h / 2 + (i - (n - 1) / 2) * Math.min(56, (h - 72) / n), a: 0 }))); }), p = pointer(c, () => wakeUp());
    s.wake = wakeUp = loop(c, (dt, t) => {
      const { ctx, w, h } = s, X = p.in ? p.x : w * (0.3 + Math.cos(t / 1.6) * 0.2), Y = p.in ? p.y : h / 2 + Math.sin(t / 1.1) * h * 0.3, big = w > 700; let moving = false; ctx.clearRect(0, 0, w, h);
      nodes.forEach((L, l) => L.forEach((n, i) => { let v = Math.exp(-((Math.hypot(n.x - X, n.y - Y) / (big ? 130 : 80)) ** 2)); if (l) { let z = -0.6; nodes[l - 1].forEach((q, k) => { z += q.a * W[l - 1][k][i] * 2.4; }); v = Math.max(v, 0.95 / (1 + Math.exp(-z * 1.6)) - 0.1); } const d = clamp(v, 0, 1) - n.a; n.a += d * ease(dt, 8); if (Math.abs(d) > 0.004) moving = true; }));
      nodes.slice(0, -1).forEach((L, l) => L.forEach((a, i) => nodes[l + 1].forEach((b, j) => { const v = W[l][i][j], k = a.a * Math.abs(v); ctx.strokeStyle = v > 0 ? `rgb(43 231 255/${0.1 + k * 0.8})` : `rgb(255 43 208/${0.14 + k * 0.6})`; ctx.lineWidth = 1 + k * 5; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); })));
      nodes.forEach((L, l) => L.forEach((n, i) => { const r = (big ? 13 : 9) + n.a * 9; ctx.fillStyle = "#0D0520"; ctx.beginPath(); ctx.arc(n.x, n.y, r + 3, 0, TAU); ctx.fill(); ctx.fillStyle = `rgb(${122 + 133 * n.a} ${62 + 130 * n.a} ${250})`; ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, TAU); ctx.fill(); if (l === 3) { ctx.fillStyle = "#fff"; font(ctx, big ? 32 : 20); ctx.fillText(`${NAMES[i]} ${Math.round(n.a * 100)}%`, n.x + r + 12, n.y + 9); } }));
      return moving || (!calm && !p.in);
    });
  }

  { // Sorting: left and right scrubs through every step
    const c = $("#sort"), N = 28, name = $("#algo"), swap = (a, i, j) => { [a[i], a[j]] = [a[j], a[i]]; };
    const ALGOS = {
      "Bubble sort": (a, f) => { for (let i = 0; i < N; i++) for (let j = 0; j < N - i - 1; j++) { if (a[j] > a[j + 1]) swap(a, j, j + 1); f(j, j + 1); } },
      "Insertion sort": (a, f) => { for (let i = 1; i < N; i++) { f(i); for (let j = i; j > 0 && a[j - 1] > a[j]; j--) { swap(a, j, j - 1); f(j - 1, j); } } },
      "Selection sort": (a, f) => { for (let i = 0; i < N; i++) { let m = i; for (let j = i + 1; j < N; j++) { if (a[j] < a[m]) m = j; f(j, m); } swap(a, i, m); f(i); } },
    }, names = Object.keys(ALGOS); let which = 0, frames = [], at = 0, auto = 0, wakeUp = () => {};
    const deal = () => { const a = Array.from({ length: N }, (_, i) => i + 1); for (let i = N - 1; i > 0; i--) swap(a, i, (Math.random() * (i + 1)) | 0); frames = [[a.slice(), []]]; ALGOS[names[which]](a, (...m) => frames.push([a.slice(), m])); frames.push([a.slice(), []]); at = auto = 0; name.textContent = names[which]; wakeUp(); };
    const s = fit(c), p = pointer(c, () => wakeUp()); $("#another").addEventListener("click", () => { which = (which + 1) % 3; deal(); }); deal();
    s.wake = wakeUp = loop(c, (dt) => {
      const { ctx, w, h } = s, m = Math.max(24, (w - 1312) / 2), last = frames.length - 1; if (p.in) auto = at = clamp((p.x - m) / (w - m * 2), 0, 1) * last; else if (!calm) { auto = (auto + dt * 42) % (last + 90); at = Math.min(auto, last); } else at = last * 0.4;
      const [a, mark] = frames[Math.round(at)], bw = (w - m * 2 + 6) / N, done = Math.round(at) === last; ctx.clearRect(0, 0, w, h);
      a.forEach((v, i) => { const bh = (v / N) * (h - 112); ctx.fillStyle = mark.includes(i) ? "#fff" : done ? "#2BE7FF" : `rgb(${120 + v * 4.6} ${70 - v * 0.6} ${255 - v * 3})`; ctx.fillRect(m + i * bw, h - 64 - bh, bw - 6, bh); });
      ctx.fillStyle = INK; font(ctx, 28); ctx.fillText(done ? "Sorted" : `Step ${Math.round(at)} of ${last}`, m, h - 20); return !calm && !p.in;
    });
  }
})();
