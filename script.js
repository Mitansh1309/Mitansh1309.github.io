/* Shared by every page: the file record, the cursor, sound and page changes. */
window.Site = (() => {
  "use strict";
  const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TAU = Math.PI * 2, DEG = 180 / Math.PI;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (dt, k) => 1 - Math.exp(-dt * k);
  const wrap = (a) => ((a % TAU) + TAU) % TAU;

  /* Runs step(dt, t) while the element is on screen and step keeps returning true. */
  function loop(el, step) {
    let raf = 0, last = 0, seen = true;
    const frame = (now) => { raf = 0; const dt = clamp((now - last) / 1000, 0.001, 0.05); last = now; if (step(dt, now / 1000) !== false) wake(); };
    function wake() { if (raf || !seen) return; if (performance.now() - last > 100) last = performance.now() - 16; raf = requestAnimationFrame(frame); }
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(el);
    wake(); return wake;
  }

  // resolves once canvas text can be drawn: true with Flaviotte, false with the free stand-in
  const type = document.fonts.load("48px Flaviotte").then((f) => f.length > 0, () => document.fonts.load("48px Oranienbaum").then(() => false, () => false));

  /* Sizes a canvas to its box at device resolution. */
  function fit(canvas, onSize) {
    const s = { ctx: canvas.getContext("2d"), w: 0, h: 0, wake() {} };
    const size = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
      if (!w || (w === s.w && h === s.h)) return;
      s.w = w; s.h = h; canvas.width = w * d; canvas.height = h * d; s.ctx.setTransform(d, 0, 0, d, 0, 0); if (onSize) onSize(s); s.wake(); // resizing wipes the canvas
    };
    new ResizeObserver(size).observe(canvas); size(); return s;
  }

  /* ---------- the record: one groove segment per file ---------- */
  const NAMES = { "yvi-mcp": "YVI-MCP", traffic: "Traffic", banking: "Banking" };
  const TONES = { test: "#2BE7FF", code: "#FF2BD0", rest: "#8A4DFF" };
  const kind = (p) => /(^|\/)tests?\/|(^|\/)test_/.test(p) ? "test" : /\.(py|java|ipynb|ps1|sh)$/.test(p) ? "code" : "rest";
  const filesOf = (key) => window.PROJECT_DATA[key].tree.filter((e) => e[1] !== "t").map(([path, , size]) => ({ path, size, key }));

  // Fills the grooves from the outside in, with a silent gap between tracks when there is room for one.
  function layGrooves(tracks, inner, outer, pitch) {
    const radii = []; for (let r = outer; r >= inner; r -= pitch) radii.push(r);
    if (tracks.length > radii.length) tracks = [tracks.flat()];
    const total = tracks.reduce((n, t) => n + t.length, 0), gap = tracks.length * 2 - 1 <= radii.length ? 1 : 0;
    for (let share = (radii.reduce((s, r) => s + TAU * r, 0) / total) * 1.2; ; share *= 0.98) {
      const rings = []; let k = 0;
      for (const t of tracks) {
        let i = 0;
        while (i < t.length && k < radii.length) {
          const n = Math.min(t.length - i, Math.max(1, Math.round((TAU * radii[k]) / share)));
          rings.push({ r: radii[k], start: (k * 2.4) % TAU, n, files: t.slice(i, i + n) }); i += n; k++;
        }
        if (i < t.length) { k = Infinity; break; }
        k += gap;
      }
      if (k <= radii.length + gap) return rings;
    }
  }

  function vinyl(ctx, size) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, "#22104A"); g.addColorStop(0.46, "#130826"); g.addColorStop(1, "#0B0418");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2, 0, TAU); ctx.fill();
  }
  function label(ctx, size, top, bottom, r = 0.192) {
    const c = size / 2, R = size * r, g = ctx.createRadialGradient(c - R * 0.36, c - R * 0.5, 0, c, c, R * 1.1);
    g.addColorStop(0, "#FF5CB0"); g.addColorStop(0.5, "#8A1FE0"); g.addColorStop(1, "#3A0CA3");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c, c, R, 0, TAU); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = `${size * 0.068}px Flaviotte, Oranienbaum, serif`; ctx.fillText(top, c, c - R * 0.44);
    if (bottom) { ctx.font = `${size * 0.034}px Flaviotte, Oranienbaum, serif`; ctx.fillText(bottom, c, c + R * 0.46); }
    ctx.fillStyle = "#07030F"; ctx.beginPath(); ctx.arc(c, c, size * 0.0165, 0, TAU); ctx.fill();
  }

  function record({ keys, tracks, size = 960, scale = 2, inner = 208, outer = 466, pitch = 12, title = "V1dar", note = "9,000+ streams", canvas = document.createElement("canvas") }) {
    const k = size / 960, rings = layGrooves(tracks || keys.map(filesOf), inner, outer, pitch).map((g) => ({ ...g, r: g.r * k })), c = size / 2;
    canvas.width = canvas.height = Math.round(size * scale); const x = canvas.getContext("2d");
    const paint = (lit) => {
      x.setTransform(scale, 0, 0, scale, 0, 0); x.clearRect(0, 0, size, size); vinyl(x, size); x.lineWidth = pitch * k * 0.42;
      for (const g of rings) {
        const step = TAU / g.n, gap = Math.min(step * 0.18, ((pitch * k * 0.5) / g.r) * 1.4);
        g.files.forEach((f, i) => { const on = !lit || lit(f); x.globalAlpha = on ? 1 : 0.28; x.strokeStyle = lit && on ? "#fff" : TONES[kind(f.path)]; x.beginPath(); x.arc(c, c, g.r, g.start + i * step + gap, g.start + (i + 1) * step - gap); x.stroke(); });
      }
      x.globalAlpha = 1; label(x, size, title, note);
    };
    paint();
    // outline of one groove, in the 960 grid the decks use
    const arc = (g) => { const st = TAU / g.n, a = g.start + g.i * st + 0.01, b = a + st - 0.02, p = (t) => `${(480 + Math.cos(t) * g.r / k).toFixed(2)} ${(480 + Math.sin(t) * g.r / k).toFixed(2)}`; return `M${p(a)}A${g.r / k} ${g.r / k} 0 ${st > Math.PI ? 1 : 0} 1 ${p(b)}`; };
    const find = (path) => { for (const g of rings) { const i = g.files.findIndex((f) => f.path === path); if (i >= 0) return { ...g, i, file: g.files[i] }; } return null; };
    return { canvas, rings, size, paint, arc, find, at(r, a) {
      const g = rings.find((g) => Math.abs(g.r - r) <= (pitch * k) / 2); if (!g) return null;
      const i = Math.floor(wrap(a - g.start) / (TAU / g.n)) % g.n; return { ...g, i, file: g.files[i] };
    } };
  }

  /* ---------- a flat deck: spin, drag to scratch, needle follows the pointer ---------- */
  function deck(el, { rest = 440, speed = 0.35, onMove, onLeave, onTap, min = 208, max = 468 } = {}) {
    const turn = $(".turn", el), arm = $(".arm g", el);
    const s = { ang: 0, vel: 0, playing: !calm, over: false, dragging: false, needle: rest, goal: rest, rest, held: false, to: null, el };
    const A = { x: 584, y: -56, len: 560 }; A.d = Math.hypot(480 - A.x, 480 - A.y); A.base = Math.atan2(480 - A.y, 480 - A.x) * DEG;
    const polar = (e) => { const b = el.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2; return { a: Math.atan2(y, x), r: (Math.hypot(x, y) * 960) / b.width }; };
    let last = null, from = null;
    el.addEventListener("pointermove", (e) => {
      const p = polar(e); s.over = p.r <= 480; if (s.over && !s.held) s.goal = clamp(p.r, min, max);
      if (s.dragging) {
        let d = p.a - last.a; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
        s.ang += d; s.vel = clamp(d / Math.max((e.timeStamp - last.t) / 1000, 0.004), -24, 24); last = { a: p.a, t: e.timeStamp }; say("");
      } else if (s.over && onMove) onMove(p.r, p.a - s.ang, e);
      s.wake();
    });
    el.addEventListener("pointerdown", (e) => { const p = polar(e); if (p.r > 480) return; s.dragging = true; from = { x: e.clientX, y: e.clientY }; last = { a: p.a, t: e.timeStamp }; el.setPointerCapture(e.pointerId); el.classList.add("drag"); s.wake(); });
    const up = (e) => { if (!s.dragging) return; s.dragging = false; scratch(0); el.classList.remove("drag"); const p = polar(e); if (onTap && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 5) onTap(p.r, p.a - s.ang, e); s.wake(); };
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", () => { s.over = false; if (!s.held) s.goal = s.rest; say(""); if (onLeave) onLeave(); s.wake(); });
    s.wake = loop(el, (dt) => {
      let busy = false;
      if (s.dragging) { busy = true; s.vel *= Math.exp(-dt * 6); }
      else if (s.to !== null) { const d = s.to - s.ang; s.ang += d * ease(dt, 5); s.vel = 0; if (Math.abs(d) > 0.001) busy = true; }
      else { const g = s.playing && !s.over ? speed : 0; s.vel += (g - s.vel) * ease(dt, s.over ? 4 : 1.8); s.ang += s.vel * dt; if (g || Math.abs(s.vel) > 0.003) busy = true; }
      turn.style.rotate = s.ang.toFixed(4) + "rad"; if (s.dragging) scratch(Math.abs(s.vel) * DEG);
      if (arm) {
        s.needle += (s.goal - s.needle) * ease(dt, 9); if (Math.abs(s.goal - s.needle) > 0.3) busy = true;
        const c = (A.len ** 2 + A.d ** 2 - s.needle ** 2) / (2 * A.len * A.d);
        arm.setAttribute("transform", `translate(${A.x} ${A.y}) rotate(${(A.base + Math.acos(clamp(c, -1, 1)) * DEG).toFixed(2)})`);
      }
      return busy;
    });
    // puts the needle on radius r and turns angle a under it
    s.seek = (r, a) => {
      s.held = true; s.goal = clamp(r, min, max); const c = (A.len ** 2 + A.d ** 2 - s.goal ** 2) / (2 * A.len * A.d), t = A.base / DEG + Math.acos(clamp(c, -1, 1));
      if (a !== undefined) { const at = Math.atan2(A.y + Math.sin(t) * A.len - 480, A.x + Math.cos(t) * A.len - 480); let d = wrap(at - a - s.ang); if (d > Math.PI) d -= TAU; s.to = calm ? (s.ang += d) : s.ang + d; }
      s.wake();
    };
    s.free = () => { s.held = false; s.to = null; s.goal = s.rest; s.wake(); };
    return s;
  }
  // every "Pause motion" button on a page stops and starts everything that moves on its own
  const pausers = []; let moving = !calm;
  const pauses = () => $$("[data-pause]").forEach((b) => { b.hidden = !pausers.length; b.innerHTML = `${moving ? "Pause" : "Play"}<span> motion</span>`; });
  document.addEventListener("click", (e) => { if (!e.target.closest("[data-pause]")) return; moving = !moving; pausers.forEach((f) => f(moving)); pauses(); }); addEventListener("DOMContentLoaded", pauses);

  /* ---------- the cursor: it replaces the system one, points exactly where the mouse is,
     and locks its brackets onto anything that can be clicked ---------- */
  let say = () => {}, cursorHost = () => {};
  if (fine) {
    const cur = document.createElement("div"), lock = document.createElement("div"); cur.className = "cur"; lock.className = "lock"; for (const el of [cur, lock]) el.setAttribute("aria-hidden", "true");
    cur.innerHTML = '<svg viewBox="0 0 32 32"><path d="M3 3 27 13 16 17 12 28Z"/></svg><b></b>'; lock.innerHTML = "<i></i><i></i><i></i><i></i>"; document.body.append(lock, cur);
    const tag = $("b", cur), box = { x: 0, y: 0, w: 0, h: 0 }; let on = null, x = 0, y = 0;
    say = (t) => { tag.textContent = t; cur.classList.toggle("flip", x + 48 + tag.offsetWidth > innerWidth); };
    cursorHost = (el) => el.append(lock, cur);
    const aim = () => { if (!on || !on.isConnected) return { x: x - 12, y: y - 12, w: 24, h: 24 }; const r = on.getBoundingClientRect(); return { x: r.left - 8, y: r.top - 8, w: r.width + 16, h: r.height + 16 }; };
    const wake = loop(document.documentElement, (dt) => {
      const g = aim(); let far = 0; for (const k in box) { box[k] += (g[k] - box[k]) * (calm ? 1 : ease(dt, 22)); far = Math.max(far, Math.abs(g[k] - box[k])); }
      lock.style.transform = `translate(${box.x.toFixed(1)}px,${box.y.toFixed(1)}px)`; lock.style.width = box.w.toFixed(1) + "px"; lock.style.height = box.h.toFixed(1) + "px"; return far > 0.2;
    });
    const over = (e) => {
      const el = e.target.closest ? e.target.closest("a, button, input, summary, [data-lock]") : null, tip = e.target.closest && e.target.closest("[data-tip]");
      on = el && el.type !== "search" ? el : null; lock.classList.toggle("on", !!on); cur.classList.toggle("text", !!el && el.type === "search"); if (!e.target.closest("canvas, .deck")) say(tip ? tip.dataset.tip : ""); wake();
    };
    addEventListener("pointermove", (e) => {
      const mouse = e.pointerType !== "touch"; document.documentElement.classList.toggle("own-cursor", mouse); if (!mouse) return;
      if (!cur.classList.contains("seen")) { Object.assign(box, { x: e.clientX - 12, y: e.clientY - 12, w: 24, h: 24 }); cur.classList.add("seen"); lock.classList.add("seen"); }
      x = e.clientX; y = e.clientY; cur.style.transform = `translate(${x}px,${y}px)`; if (!on) wake();
    }, { passive: true });
    document.addEventListener("pointerover", over); addEventListener("scroll", () => { say(""); wake(); }, { passive: true, capture: true });
    addEventListener("pointerdown", () => cur.classList.add("down")); addEventListener("pointerup", () => cur.classList.remove("down"));
    document.documentElement.addEventListener("pointerleave", () => { cur.classList.remove("seen"); lock.classList.remove("seen"); });
  }

  /* ---------- audio, made only when someone presses play ---------- */
  let ac = null, noise = null;
  function audio() { ac = ac || new AudioContext(); if (ac.state === "suspended") ac.resume(); return ac; }
  function hiss(ac) { if (!noise) { noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return noise; }

  // the sound of a record being dragged, off until someone turns it on
  let on = false, gain = null, band = null;
  $$("[data-sound]").forEach((b) => b.addEventListener("click", () => {
    on = !on; b.setAttribute("aria-pressed", on); b.textContent = on ? "Sound: on" : "Sound: off"; if (!on) return scratch(0); const ac = audio(); if (gain) return;
    const src = ac.createBufferSource(); src.buffer = hiss(ac); src.loop = true; band = ac.createBiquadFilter(); band.type = "bandpass"; band.Q.value = 1.4; gain = ac.createGain(); gain.gain.value = 0; src.connect(band).connect(gain).connect(ac.destination); src.start();
  }));
  function scratch(v) { if (!gain) return; gain.gain.setTargetAtTime(on ? Math.min(v / 700, 1) * 0.22 : 0, ac.currentTime, 0.02); band.frequency.setTargetAtTime(320 + v * 2, ac.currentTime, 0.02); }

  /* ---------- changing pages: let the page finish its move, then go ---------- */
  async function go(href) { if (Site.beforeLeave) await Site.beforeLeave(); location.href = href; }
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]");
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.hasAttribute("download")) return;
    const u = new URL(a.href, location.href); if (u.origin !== location.origin || !/(\/|\.html)$/.test(u.pathname) || u.pathname === location.pathname) return;
    e.preventDefault(); go(u.href);
  });

  /* ---------- the rail: where you are in a story ---------- */
  document.addEventListener("scene", (e) => {
    const nav = e.detail.closest(".film") && $(".rail", e.detail.closest(".film")); if (!nav) return;
    $$("a", nav).forEach((a) => { if (a.hash === "#" + e.detail.id) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
  });
  // one choice out of a group: marks the button and hands over its value
  const pick = (box, attr, fn, first) => { const all = $$(`[data-${attr}]`, box), go = (b) => { all.forEach((o) => o.setAttribute("aria-pressed", o === b)); fn(b.dataset[attr], b); }; box.addEventListener("click", (e) => { const b = e.target.closest(`[data-${attr}]`); if (b) go(b); }); if (first !== undefined) go(all[first]); return go; };

  /* ---------- copy email ---------- */
  $$("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
    let ok = true; try { await navigator.clipboard.writeText(b.dataset.copy); } catch { ok = false; }
    const t = $("span", b); t.textContent = ok ? "Copied" : "Press Ctrl+C"; const st = $("[role=status]", b.parentNode); if (st) st.textContent = ok ? "Email address copied" : "Copying failed. The address is selected.";
    if (!ok) getSelection().selectAllChildren($("a", b.parentNode)); setTimeout(() => { t.textContent = "Copy email"; }, 2400);
  }));

  return { $, $$, type, calm, TAU, DEG, clamp, ease, wrap, loop, fit, NAMES, kind, filesOf, record, vinyl, label, deck, pausers, pick, say: (t) => say(t), cursorHost: (el) => cursorHost(el), audio, hiss, scratch, go };
})();
