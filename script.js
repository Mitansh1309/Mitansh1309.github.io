(() => {
  "use strict";

  document.documentElement.classList.add("js");
  const loadedAt = performance.now();
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ACCENT = "139, 92, 246";      // violet-500
  const SOFT = "167, 139, 250";       // violet-400
  const TEXT = "244, 243, 250";
  const mouse = { x: innerWidth / 2, y: innerHeight / 2, moved: false };

  addEventListener("pointermove", (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.moved = true;
  }, { passive: true });

  /* ------------------------------------------------------------
     helpers (also used by projects.js through window.Site)
  ------------------------------------------------------------ */
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // sets up a HiDPI canvas that tracks its CSS size
  function setupCanvas(canvas, onResize) {
    const ctx = canvas.getContext("2d");
    const state = { ctx, w: 0, h: 0 };
    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      state.w = canvas.clientWidth;
      state.h = canvas.clientHeight;
      canvas.width = Math.round(state.w * dpr);
      canvas.height = Math.round(state.h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      onResize && onResize(state);
    };
    new ResizeObserver(resize).observe(canvas);
    resize();
    return state;
  }

  // runs `frame(t)` on every animation frame, but only while `el` is on screen
  function loopWhileVisible(el, frame) {
    let visible = false, raf = 0;
    const tick = (t) => { frame(t); raf = requestAnimationFrame(tick); };
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !visible) { visible = true; raf = requestAnimationFrame(tick); }
      else if (!entry.isIntersecting && visible) { visible = false; cancelAnimationFrame(raf); }
    }).observe(el);
  }

  // pointer position relative to an element, plus whether it's inside
  function trackLocalPointer(el) {
    const p = { x: 0, y: 0, inside: false };
    el.addEventListener("pointerenter", () => (p.inside = true));
    el.addEventListener("pointerleave", () => (p.inside = false));
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      p.x = e.clientX - r.left;
      p.y = e.clientY - r.top;
      p.inside = true;
    });
    return p;
  }

  /* ------------------------------------------------------------
     1. custom cursor (dot + lagging ring with labels)
  ------------------------------------------------------------ */
  if (finePointer) {
    document.documentElement.classList.add("has-cursor");
    const dot = document.querySelector(".cursor-dot");
    const ring = document.querySelector(".cursor-ring");
    const label = ring.querySelector(".cursor-label");
    const glow = document.querySelector(".page-glow");
    const ringPos = { x: mouse.x, y: mouse.y };

    const render = () => {
      ringPos.x = lerp(ringPos.x, mouse.x, 0.18);
      ringPos.y = lerp(ringPos.y, mouse.y, 0.18);
      dot.style.transform = `translate3d(${mouse.x}px, ${mouse.y}px, 0)`;
      ring.style.translate = `${ringPos.x}px ${ringPos.y}px`;
      glow.style.setProperty("--gx", mouse.x + "px");
      glow.style.setProperty("--gy", mouse.y + "px");
      requestAnimationFrame(render);
    };
    requestAnimationFrame(render);

    const interactive = "a, button, .tilt, .avatar, .badge, .skill, [data-cursor]";
    // pointerover fires for every element entered, so derive the ring state from it
    document.addEventListener("pointerover", (e) => {
      const hovering = !!e.target.closest(interactive);
      const text = e.target.closest("[data-cursor]")?.dataset.cursor;
      ring.classList.toggle("is-hover", hovering);
      ring.classList.toggle("has-label", !!text);
      if (text) label.textContent = text;
    });
    document.addEventListener("pointerout", (e) => {
      if (!e.relatedTarget) ring.classList.remove("is-hover", "has-label");
    });
    addEventListener("pointerdown", () => ring.classList.add("is-down"));
    addEventListener("pointerup", () => ring.classList.remove("is-down"));
    document.addEventListener("pointerleave", () => { dot.style.opacity = ring.style.opacity = 0; });
    document.addEventListener("pointerenter", () => { dot.style.opacity = ring.style.opacity = ""; });
  }

  /* ------------------------------------------------------------
     2. Magic UI flickering grid (top strip + contact card)
  ------------------------------------------------------------ */
  document.querySelectorAll("canvas.flicker").forEach((canvas) => {
    const size = +canvas.dataset.square || 3, gap = +canvas.dataset.gap || 5;
    const maxOpacity = +canvas.dataset.opacity || 0.3;
    let cols = 0, rows = 0, cells = new Float32Array(0);
    const s = setupCanvas(canvas, ({ w, h }) => {
      cols = Math.ceil(w / (size + gap));
      rows = Math.ceil(h / (size + gap));
      cells = new Float32Array(cols * rows).map(() => Math.random() * maxOpacity);
    });
    const local = trackLocalPointer(canvas.parentElement);
    let last = 0;
    const draw = () => {
      const { ctx, w, h } = s;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const x = i * (size + gap), y = j * (size + gap);
          let o = cells[i * rows + j];
          // cells near the cursor light up
          if (local.inside) {
            const d = Math.hypot(x - local.x, y - local.y);
            if (d < 90) o = Math.max(o, (1 - d / 90) * 0.9);
          }
          ctx.fillStyle = `rgba(${SOFT},${o})`;
          ctx.fillRect(x, y, size, size);
        }
      }
    };
    if (reducedMotion) { draw(); return; }
    loopWhileVisible(canvas, (t) => {
      const dt = Math.min(t - last, 100) / 1000; last = t;
      for (let k = 0; k < cells.length; k++) if (Math.random() < 0.6 * dt) cells[k] = Math.random() * maxOpacity;
      draw();
    });
  });

  /* ------------------------------------------------------------
     3. top tabs with a sliding indicator
  ------------------------------------------------------------ */
  document.querySelectorAll(".tabs").forEach((tabs) => {
    tabs.classList.add("js");
    const ind = document.createElement("span");
    ind.className = "tab-indicator";
    ind.setAttribute("aria-hidden", "true");
    tabs.prepend(ind);
    const current = tabs.querySelector('[aria-current="page"]') || tabs.querySelector(".tab");
    const moveTo = (el, animate = true) => {
      if (!animate) ind.style.transition = "none";
      ind.style.width = el.offsetWidth + "px";
      ind.style.translate = el.offsetLeft + "px 0";
      if (!animate) { ind.offsetWidth; ind.style.transition = ""; }
    };
    moveTo(current, false);
    tabs.querySelectorAll(".tab").forEach((t) => t.addEventListener("pointerenter", () => moveTo(t)));
    tabs.addEventListener("pointerleave", () => moveTo(current));
    addEventListener("resize", () => moveTo(current, false));
    document.fonts && document.fonts.ready.then(() => moveTo(current, false));
  });

  /* ------------------------------------------------------------
     4. Magic UI dock: icons magnify near the cursor
  ------------------------------------------------------------ */
  document.querySelectorAll(".dock").forEach((dock) => {
    if (!finePointer || reducedMotion) return;
    const BASE = 40, MAG = 60, DIST = 110;
    const items = [...dock.querySelectorAll(".dock-item")].map((el) => ({ el, size: BASE, svg: el.querySelector("svg") }));
    let px = Infinity, running = false;
    dock.addEventListener("pointermove", (e) => { px = e.clientX; kick(); });
    dock.addEventListener("pointerleave", () => { px = Infinity; kick(); });
    function frame() {
      let moving = false;
      for (const it of items) {
        const r = it.el.getBoundingClientRect();
        const d = Math.abs(px - (r.left + r.width / 2));
        const target = d < DIST ? lerp(MAG, BASE, d / DIST) : BASE;
        it.size = lerp(it.size, target, 0.25);
        if (Math.abs(it.size - target) > 0.2) moving = true; else it.size = target;
        it.el.style.width = it.el.style.height = it.size + "px";
        const icon = it.size * 0.5;
        it.svg.style.width = it.svg.style.height = icon + "px";
      }
      if (moving) requestAnimationFrame(frame); else running = false;
    }
    function kick() { if (!running) { running = true; requestAnimationFrame(frame); } }
  });

  /* ------------------------------------------------------------
     5. hero: particle network that reacts to the cursor
  ------------------------------------------------------------ */
  (function heroParticles() {
    const canvas = document.getElementById("hero-canvas");
    if (!canvas) return;
    const local = trackLocalPointer(canvas.parentElement);
    let particles = [];
    const s = setupCanvas(canvas, ({ w, h }) => {
      const count = Math.round(clamp((w * h) / 12000, 24, 90));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35,
        r: Math.random() * 1.6 + 0.6,
      }));
    });
    const LINK = 120, REACH = 170;
    // the canvas is offset from its parent, so convert parent coords to canvas coords
    const offset = () => canvas.offsetTop;

    loopWhileVisible(canvas, () => {
      const { ctx, w, h } = s;
      const lx = local.x, ly = local.y - offset();
      ctx.clearRect(0, 0, w, h);
      for (const p of particles) {
        if (local.inside) {
          const dx = p.x - lx, dy = p.y - ly;
          const d = Math.hypot(dx, dy);
          if (d < REACH && d > 0.1) {
            const f = (1 - d / REACH) * 0.9;
            p.vx += (dx / d) * f;
            p.vy += (dy / d) * f;
          }
        }
        p.vx *= 0.94; p.vy *= 0.94;
        if (!reducedMotion) { p.vx += (Math.random() - 0.5) * 0.04; p.vy += (Math.random() - 0.5) * 0.04; }
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0) p.x += w; if (p.x > w) p.x -= w;
        if (p.y < 0) p.y += h; if (p.y > h) p.y -= h;
      }
      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        for (let j = i + 1; j < particles.length; j++) {
          const b = particles[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < LINK) {
            ctx.strokeStyle = `rgba(${SOFT},${(1 - d / LINK) * 0.14})`;
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
        if (local.inside) {
          const d = Math.hypot(a.x - lx, a.y - ly);
          if (d < REACH + 60) {
            ctx.strokeStyle = `rgba(${ACCENT},${(1 - d / (REACH + 60)) * 0.6})`;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(lx, ly); ctx.stroke();
          }
        }
        ctx.fillStyle = `rgba(${TEXT},.5)`;
        ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2); ctx.fill();
      }
    });
  })();

  /* ------------------------------------------------------------
     6. hero name: letters get pushed away from the cursor
  ------------------------------------------------------------ */
  (function nameLetters() {
    const lines = document.querySelectorAll("[data-split]");
    if (!lines.length) return;
    const chars = [];
    lines.forEach((line) => {
      const text = line.textContent;
      line.textContent = "";
      line.setAttribute("aria-hidden", "true");
      // keep words together so the line only wraps between words
      text.split(/(\s+)/).forEach((word) => {
        if (/^\s+$/.test(word)) { line.appendChild(document.createTextNode(" ")); return; }
        const w = document.createElement("span");
        w.style.whiteSpace = "nowrap";
        for (const ch of word) {
          const span = document.createElement("span");
          span.className = "char";
          span.textContent = ch;
          w.appendChild(span);
          chars.push({ el: span, x: 0, y: 0, rot: 0 });
        }
        line.appendChild(w);
      });
    });
    if (!finePointer || reducedMotion) return;
    const R = 130, PUSH = 22;
    const tick = () => {
      for (const c of chars) {
        const r = c.el.getBoundingClientRect();
        // use the resting centre (subtract current offset) so letters don't oscillate
        const cx = r.left + r.width / 2 - c.x;
        const cy = r.top + r.height / 2 - c.y;
        const dx = cx - mouse.x, dy = cy - mouse.y;
        const d = Math.hypot(dx, dy);
        let tx = 0, ty = 0, trot = 0;
        if (mouse.moved && d < R) {
          const f = Math.pow(1 - d / R, 2);
          tx = (dx / (d || 1)) * f * PUSH;
          ty = (dy / (d || 1)) * f * PUSH;
          trot = (dx / (d || 1)) * f * 16;
        }
        c.x = lerp(c.x, tx, 0.15);
        c.y = lerp(c.y, ty, 0.15);
        c.rot = lerp(c.rot, trot, 0.15);
        c.el.style.transform = `translate(${c.x.toFixed(2)}px, ${c.y.toFixed(2)}px) rotate(${c.rot.toFixed(2)}deg)`;
        c.el.classList.toggle("hot", mouse.moved && d < R * 0.55);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  })();

  /* ------------------------------------------------------------
     7. avatar: bursts into pixels around the cursor, then reassembles
  ------------------------------------------------------------ */
  (function pixelPortrait() {
    const figure = document.querySelector(".avatar");
    const wrap = figure && figure.querySelector(".photo-wrap");
    if (!wrap || reducedMotion) return;
    const img = wrap.querySelector("img");
    const canvas = document.createElement("canvas");
    canvas.className = "photo-pixels";
    canvas.setAttribute("aria-hidden", "true");
    wrap.appendChild(canvas);
    const ctx = canvas.getContext("2d");

    const PAD = 80;          // room around the photo for flying pixels
    const R = 64;            // cursor repel radius
    let w = 0, h = 0, dpr = 1, parts = [], src = null, running = false;
    const ptr = { x: -1e4, y: -1e4, inside: false };

    function build() {
      w = wrap.clientWidth; h = wrap.clientHeight;
      if (!w || !h) return;
      dpr = Math.min(devicePixelRatio || 1, 2);
      Object.assign(canvas.style, {
        left: -PAD + "px", top: -PAD + "px",
        width: w + PAD * 2 + "px", height: h + PAD * 2 + "px",
      });
      canvas.width = Math.round((w + PAD * 2) * dpr);
      canvas.height = Math.round((h + PAD * 2) * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // a pre-scaled, centre-cropped copy of the photo; each pixel block is copied from it
      // (drawImage only, never getImageData, so it also works from file://)
      src = document.createElement("canvas");
      src.width = Math.round(w * dpr); src.height = Math.round(h * dpr);
      // data-crop is the square (in photo pixels) the CSS shows inside the circle
      const [sx, sy, sw, sh] = (img.dataset.crop || `0 0 ${img.naturalWidth} ${img.naturalHeight}`).split(/\s+/).map(Number);
      src.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, src.width, src.height);

      const cell = Math.max(4, Math.round(w / 34));
      parts = [];
      const cx = w / 2, cy = h / 2, rad = w / 2;
      for (let y = 0; y < h; y += cell)
        for (let x = 0; x < w; x += cell) {
          // skip blocks entirely outside the circle
          const nx = clamp(cx, x, x + cell), ny = clamp(cy, y, y + cell);
          if (Math.hypot(nx - cx, ny - cy) > rad) continue;
          parts.push({
            hx: x + PAD, hy: y + PAD, x: x + PAD, y: y + PAD, vx: 0, vy: 0,
            k: 0.5 + Math.random() * 1.1,   // how loose this pixel is, so they scatter unevenly
            cw: Math.min(cell, w - x), ch: Math.min(cell, h - y),
          });
        }
      wrap.classList.add("pixel-ready");
      draw();
    }

    const atHome = (p) => Math.abs(p.x - p.hx) < 0.4 && Math.abs(p.y - p.hy) < 0.4;
    const blit = (p, x, y, gap) => ctx.drawImage(
      src, (p.hx - PAD) * dpr, (p.hy - PAD) * dpr, p.cw * dpr, p.ch * dpr,
      x + gap / 2, y + gap / 2, p.cw - gap, p.ch - gap);

    function draw() {
      ctx.clearRect(0, 0, w + PAD * 2, h + PAD * 2);
      // settled pixels: clipped to the round avatar, drawn seamlessly
      ctx.save();
      ctx.beginPath(); ctx.arc(PAD + w / 2, PAD + h / 2, w / 2, 0, Math.PI * 2); ctx.clip();
      for (const p of parts) if (atHome(p)) blit(p, p.hx, p.hy, 0);
      ctx.restore();
      for (const p of parts) if (!atHome(p)) blit(p, p.x, p.y, 1);
    }

    function step() {
      let energy = 0;
      for (const p of parts) {
        if (ptr.inside) {
          const dx = p.x + p.cw / 2 - ptr.x, dy = p.y + p.ch / 2 - ptr.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < R * R) {
            const d = Math.sqrt(d2) || 1, f = (1 - d / R) * 3.4 * p.k;
            p.vx += (dx / d) * f; p.vy += (dy / d) * f;
          }
        }
        p.vx += (p.hx - p.x) * 0.035;          // spring back home
        p.vy += (p.hy - p.y) * 0.035;
        p.vx *= 0.85; p.vy *= 0.85;
        p.x += p.vx; p.y += p.vy;
        energy += Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.hx - p.x) + Math.abs(p.hy - p.y);
      }
      return energy;
    }

    function loop() {
      const energy = step();
      draw();
      if (ptr.inside || energy > parts.length * 0.03) requestAnimationFrame(loop);
      else {
        for (const p of parts) { p.x = p.hx; p.y = p.hy; p.vx = p.vy = 0; }
        draw();
        running = false;
      }
    }
    const kick = () => { if (!running && parts.length) { running = true; requestAnimationFrame(loop); } };

    function burst(cx, cy, radius, power) {
      for (const p of parts) {
        const dx = p.x + p.cw / 2 - cx, dy = p.y + p.ch / 2 - cy;
        const d = Math.hypot(dx, dy) || 1;
        if (d > radius) continue;
        const f = (1 - d / radius) * power * (0.6 + Math.random() * 0.8);
        p.vx += (dx / d) * f + (Math.random() - 0.5) * 3;
        p.vy += (dy / d) * f + (Math.random() - 0.5) * 3;
      }
      kick();
    }

    const toLocal = (e) => {
      const r = wrap.getBoundingClientRect();
      ptr.x = e.clientX - r.left + PAD;
      ptr.y = e.clientY - r.top + PAD;
    };
    figure.addEventListener("pointerenter", (e) => {
      toLocal(e); ptr.inside = true;
      burst(ptr.x, ptr.y, R * 1.9, 12);         // pop on entry
    });
    figure.addEventListener("pointermove", (e) => { toLocal(e); ptr.inside = true; kick(); });
    figure.addEventListener("pointerleave", () => { ptr.inside = false; ptr.x = ptr.y = -1e4; kick(); });
    figure.addEventListener("click", (e) => { toLocal(e); burst(ptr.x, ptr.y, Math.max(w, h) * 1.4, 26); });

    if (img.complete && img.naturalWidth) build();
    else img.addEventListener("load", build, { once: true });
    new ResizeObserver(() => { if (img.complete && img.naturalWidth) build(); }).observe(wrap);
  })();

  /* ------------------------------------------------------------
     8. 3D tilt + spotlight on cards
  ------------------------------------------------------------ */
  function bindTilt(el) {
    if (!finePointer || el._tilt) return;
    el._tilt = true;
    const max = +(el.dataset.tilt || 7);
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      el.classList.add("is-tilting");
      el.style.transform = `perspective(900px) rotateX(${(0.5 - py) * max}deg) rotateY(${(px - 0.5) * max}deg) translateZ(0)`;
      el.style.setProperty("--mx", px * 100 + "%");
      el.style.setProperty("--my", py * 100 + "%");
    });
    el.addEventListener("pointerleave", () => {
      el.classList.remove("is-tilting");
      el.style.transform = "";
    });
  }
  document.querySelectorAll(".tilt").forEach(bindTilt);

  /* ------------------------------------------------------------
     9. magnetic buttons & links
  ------------------------------------------------------------ */
  function bindMagnetic(el) {
    if (!finePointer || el._magnetic) return;
    el._magnetic = true;
    const strength = +(el.dataset.pull || 0.3);
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      el.classList.add("is-pulling");
      el.style.transform = `translate(${dx * strength}px, ${dy * strength}px)`;
    });
    el.addEventListener("pointerleave", () => {
      el.classList.remove("is-pulling");
      el.style.transform = "";
    });
  }
  document.querySelectorAll(".magnetic").forEach(bindMagnetic);

  /* ------------------------------------------------------------
     10. heading text scramble on hover (and once on reveal)
  ------------------------------------------------------------ */
  const glyphs = "!<>-_\\/[]{}=+*^?#01";
  function scramble(el) {
    if (el._scrambling) return;
    el._scrambling = true;
    const final = el.dataset.text || el.textContent;
    el.dataset.text = final;
    const start = performance.now(), dur = 600;
    const step = (now) => {
      const p = clamp((now - start) / dur, 0, 1);
      const settled = Math.floor(p * final.length);
      let out = "";
      for (let i = 0; i < final.length; i++) {
        if (i < settled || final[i] === " ") out += final[i];
        else out += glyphs[(Math.random() * glyphs.length) | 0];
      }
      el.textContent = out;
      if (p < 1) requestAnimationFrame(step);
      else { el.textContent = final; el._scrambling = false; }
    };
    requestAnimationFrame(step);
  }
  document.querySelectorAll(".scramble").forEach((el) => {
    el.addEventListener("pointerenter", () => scramble(el));
    if (!reducedMotion) {
      const io = new IntersectionObserver(([e]) => {
        if (e.isIntersecting) { scramble(el); io.disconnect(); }
      }, { threshold: 0.6 });
      io.observe(el);
    }
  });

  /* ------------------------------------------------------------
     11. blur-fade in on scroll + count-up numbers
  ------------------------------------------------------------ */
  function countUp(el) {
    if (el._counted) return;
    el._counted = true;
    const target = parseFloat(el.dataset.count);
    const dec = parseInt(el.dataset.decimals || "0", 10);
    const pre = el.dataset.prefix || "", suf = el.dataset.suffix || "";
    const fmt = (v) => pre + v.toLocaleString("en-IN", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;
    if (reducedMotion) { el.textContent = fmt(target); return; }
    const start = performance.now(), dur = 1400;
    const step = (now) => {
      const p = clamp((now - start) / dur, 0, 1);
      el.textContent = fmt(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  const fadeIO = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      // the staggered delays are for the first screen; things scrolled to later appear at once
      if (performance.now() - loadedAt > 1200) e.target.style.setProperty("--d", "0s");
      e.target.classList.add("in");
      e.target.querySelectorAll("[data-count]").forEach(countUp);
      if (e.target.matches("[data-count]")) countUp(e.target);
      fadeIO.unobserve(e.target);
    }
  }, { threshold: 0.1 });
  function observeFade(root) { root.querySelectorAll(".blur-fade:not(.in)").forEach((el) => fadeIO.observe(el)); }
  observeFade(document);

  /* ------------------------------------------------------------
     12. accordion rows (work experience)
  ------------------------------------------------------------ */
  document.querySelectorAll(".resume-row[data-accordion]").forEach((row) => {
    const btn = row.querySelector(".resume-trigger");
    btn.addEventListener("click", () => {
      const open = !row.classList.contains("open");
      row.classList.toggle("open", open);
      btn.setAttribute("aria-expanded", open);
    });
  });

  /* ------------------------------------------------------------
     13. interest card visualisations
  ------------------------------------------------------------ */
  const vizzes = { f1: vizF1, beat: vizBeat, nn: vizNeuralNet, sort: vizSort };
  document.querySelectorAll(".interest-card").forEach((card) => {
    const canvas = card.querySelector("canvas");
    vizzes[card.dataset.viz](canvas, trackLocalPointer(canvas), card);
  });

  // --- Formula 1: a car that chases the cursor, leaving a racing line
  function vizF1(canvas, p) {
    const car = { x: 0, y: 0, a: 0, speed: 0 };
    const s = setupCanvas(canvas, ({ w, h }) => { car.x = w / 2; car.y = h / 2; });
    const trail = [];
    let best = 0;

    loopWhileVisible(canvas, (t) => {
      const { ctx, w, h } = s;
      // when idle, the car laps a figure-of-eight
      const tx = p.inside ? p.x : w / 2 + Math.sin(t / 1300) * w * 0.34;
      const ty = p.inside ? p.y : h / 2 + Math.sin(t / 650) * h * 0.26;
      const dx = tx - car.x, dy = ty - car.y;
      const dist = Math.hypot(dx, dy);
      const want = Math.atan2(dy, dx);
      let diff = want - car.a;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      car.a += diff * 0.14;
      const targetSpeed = dist > 6 ? Math.min(dist * 0.09, 9) * (1 - Math.min(Math.abs(diff), 1.4) * 0.45) : 0;
      car.speed = lerp(car.speed, targetSpeed, 0.12);
      car.x += Math.cos(car.a) * car.speed;
      car.y += Math.sin(car.a) * car.speed;

      trail.push({ x: car.x, y: car.y, s: car.speed });
      if (trail.length > 70) trail.shift();

      ctx.clearRect(0, 0, w, h);
      for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1], b = trail[i];
        const k = i / trail.length;
        ctx.strokeStyle = `rgba(${ACCENT},${k * 0.9 * clamp(b.s / 5, 0.25, 1)})`;
        ctx.lineWidth = 1 + k * 4;
        ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }

      // the car (top-down, nose pointing +x)
      ctx.save();
      ctx.translate(car.x, car.y);
      ctx.rotate(car.a);
      ctx.fillStyle = "#111";
      [[-12, -9], [-12, 6], [8, -8.5], [8, 5.5]].forEach(([x, y]) => {
        ctx.beginPath(); ctx.roundRect(x, y, 8, 3, 1); ctx.fill();
      });
      ctx.fillStyle = "#e9e7f2";
      ctx.fillRect(-16, -7, 3, 14);                // rear wing
      ctx.fillRect(14, -8, 3, 16);                 // front wing
      ctx.fillStyle = `rgb(${ACCENT})`;
      ctx.beginPath();                             // body
      ctx.moveTo(-14, -4); ctx.lineTo(4, -5); ctx.lineTo(18, -1.5);
      ctx.lineTo(18, 1.5); ctx.lineTo(4, 5); ctx.lineTo(-14, 4); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#0b0a10";
      ctx.beginPath(); ctx.ellipse(-1, 0, 3.5, 2.2, 0, 0, Math.PI * 2); ctx.fill(); // cockpit
      ctx.restore();

      const kph = Math.round(car.speed * 38);
      ctx.font = "500 12px Geist Mono, monospace";
      ctx.fillStyle = `rgba(${TEXT},.7)`;
      ctx.fillText(`${String(kph).padStart(3, " ")} km/h`, 14, h - 16);
      if (p.inside) best = Math.max(best, kph);
      ctx.textAlign = "right";
      ctx.fillStyle = `rgba(${SOFT},.9)`;
      ctx.fillText(`top ${best} km/h`, w - 14, h - 16);
      ctx.textAlign = "left";
    });
  }

  // --- Hip hop: equalizer driven by a 90 bpm kick and your cursor
  function vizBeat(canvas, p) {
    const s = setupCanvas(canvas);
    const N = 36;
    const bars = Array.from({ length: N }, () => ({ h: 0, phase: Math.random() * 6.28, speed: 0.6 + Math.random() * 1.6, peak: 0 }));
    const BPM = 90;
    let volume = 0.35;

    loopWhileVisible(canvas, (t) => {
      const { ctx, w, h } = s;
      ctx.clearRect(0, 0, w, h);
      const beatPhase = (t / 1000) * (BPM / 60);
      const kick = Math.pow(1 - (beatPhase % 1), 4);                 // every beat
      const snare = Math.pow(1 - ((beatPhase + 0.5) % 2) / 2, 10);   // beats 2 & 4
      volume = lerp(volume, p.inside ? clamp(1.15 - p.y / h, 0.25, 1.1) : 0.4, 0.08);

      const gap = 4;
      const bw = (w - 32 - gap * (N - 1)) / N;
      const base = h - 34;
      for (let i = 0; i < N; i++) {
        const b = bars[i];
        const xn = i / (N - 1);
        let level = 0.15 + 0.25 * Math.abs(Math.sin(t / 1000 * b.speed * 3 + b.phase));
        level += kick * Math.exp(-xn * 4) * 0.9;
        level += snare * Math.exp(-Math.pow((xn - 0.55) * 4, 2)) * 0.7;
        if (p.inside) {
          const x = 16 + i * (bw + gap) + bw / 2;
          level += Math.exp(-Math.pow((x - p.x) / 46, 2)) * 0.6;
        }
        level = clamp(level * volume, 0.02, 1);
        b.h = lerp(b.h, level * (base - 16), 0.35);
        b.peak = Math.max(b.peak - 1.2, b.h);

        const x = 16 + i * (bw + gap);
        const grad = ctx.createLinearGradient(0, base, 0, base - b.h);
        grad.addColorStop(0, `rgba(${ACCENT},.95)`);
        grad.addColorStop(1, "rgba(232,121,249,.9)");
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.roundRect(x, base - b.h, bw, b.h, 2); ctx.fill();
        ctx.fillStyle = `rgba(${TEXT},.75)`;
        ctx.fillRect(x, base - b.peak - 5, bw, 2);
      }

      ctx.font = "500 12px Geist Mono, monospace";
      ctx.fillStyle = `rgba(${TEXT},.7)`;
      ctx.fillText(`${BPM} bpm`, 16, h - 12);
      ctx.textAlign = "right";
      ctx.fillStyle = `rgba(${SOFT},.9)`;
      ctx.fillText(`vol ${"▮".repeat(Math.round(volume * 8)).padEnd(9, "▯")}`, w - 16, h - 12);
      ctx.textAlign = "left";
    });
  }

  // --- AI/ML: a small feed-forward net; cursor proximity drives the input layer
  function vizNeuralNet(canvas, p) {
    const layers = [4, 6, 6, 3];
    let nodes = [];
    const weights = [];
    for (let l = 0; l < layers.length - 1; l++) {
      weights.push(Array.from({ length: layers[l] }, () =>
        Array.from({ length: layers[l + 1] }, () => Math.random() * 2 - 1)));
    }
    const s = setupCanvas(canvas, ({ w, h }) => {
      nodes = layers.map((n, l) => Array.from({ length: n }, (_, i) => ({
        x: 40 + (l * (w - 80)) / (layers.length - 1),
        y: (h - 30) / 2 + (i - (n - 1) / 2) * Math.min(34, (h - 60) / n),
        a: 0,
      })));
    });
    const sigmoid = (z) => 1 / (1 + Math.exp(-z));
    const labels = ["F1", "Hip hop", "Code"];

    loopWhileVisible(canvas, (t) => {
      const { ctx, w, h } = s;
      ctx.clearRect(0, 0, w, h);
      const px = p.inside ? p.x : w / 2 + Math.cos(t / 1500) * w * 0.3;
      const py = p.inside ? p.y : (h - 30) / 2 + Math.sin(t / 1100) * (h - 30) * 0.3;

      nodes.forEach((layer, l) => layer.forEach((n, i) => {
        const prox = Math.exp(-Math.pow(Math.hypot(n.x - px, n.y - py) / 70, 2));
        let target = prox;
        if (l > 0) {
          let z = -0.6;
          nodes[l - 1].forEach((m, k) => (z += m.a * weights[l - 1][k][i] * 2.4));
          target = Math.max(prox, sigmoid(z * 1.6) * 0.95 - 0.1);
        }
        n.a = lerp(n.a, clamp(target, 0, 1), 0.12);
      }));

      for (let l = 0; l < nodes.length - 1; l++) {
        nodes[l].forEach((a, i) => nodes[l + 1].forEach((b, j) => {
          const wgt = weights[l][i][j];
          const strength = a.a * Math.abs(wgt);
          ctx.strokeStyle = wgt > 0
            ? `rgba(${ACCENT},${0.06 + strength * 0.7})`
            : `rgba(${TEXT},${0.05 + strength * 0.35})`;
          ctx.lineWidth = 0.6 + strength * 2;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          if (strength > 0.25) {
            const k = ((t / 900) + i * 0.13 + j * 0.29) % 1;
            ctx.fillStyle = `rgba(216,180,254,${strength})`;
            ctx.beginPath(); ctx.arc(lerp(a.x, b.x, k), lerp(a.y, b.y, k), 1.8, 0, 6.28); ctx.fill();
          }
        }));
      }
      nodes.forEach((layer, l) => layer.forEach((n, i) => {
        ctx.fillStyle = "#17151f";
        ctx.strokeStyle = `rgba(${ACCENT},${0.35 + n.a * 0.65})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(n.x, n.y, 7, 0, 6.28); ctx.fill(); ctx.stroke();
        ctx.fillStyle = `rgba(${SOFT},${n.a})`;
        ctx.beginPath(); ctx.arc(n.x, n.y, 5, 0, 6.28); ctx.fill();
        if (l === layers.length - 1) {
          ctx.font = "500 11px Geist Mono, monospace";
          ctx.fillStyle = `rgba(${TEXT},${0.4 + n.a * 0.6})`;
          ctx.textAlign = "right";
          ctx.fillText(`${labels[i]} ${(n.a * 100).toFixed(0).padStart(2, " ")}%`, n.x - 14, n.y + 4);
          ctx.textAlign = "left";
        }
      }));
      ctx.font = "500 12px Geist Mono, monospace";
      ctx.fillStyle = `rgba(${TEXT},.7)`;
      ctx.fillText("input ← cursor", 16, h - 12);
    });
  }

  // --- Algorithms: cursor x scrubs through the steps of a sort; click switches algorithm
  function vizSort(canvas, p, card) {
    const s = setupCanvas(canvas);
    const N = 22;
    const algos = {
      "bubble sort": (arr) => {
        const a = arr.slice(), f = [{ a: a.slice(), c: [] }];
        for (let i = 0; i < a.length; i++)
          for (let j = 0; j < a.length - i - 1; j++) {
            if (a[j] > a[j + 1]) [a[j], a[j + 1]] = [a[j + 1], a[j]];
            f.push({ a: a.slice(), c: [j, j + 1] });
          }
        return f;
      },
      "insertion sort": (arr) => {
        const a = arr.slice(), f = [{ a: a.slice(), c: [] }];
        for (let i = 1; i < a.length; i++) {
          let j = i;
          f.push({ a: a.slice(), c: [j] });
          while (j > 0 && a[j - 1] > a[j]) {
            [a[j - 1], a[j]] = [a[j], a[j - 1]];
            j--;
            f.push({ a: a.slice(), c: [j, j + 1] });
          }
        }
        return f;
      },
      "selection sort": (arr) => {
        const a = arr.slice(), f = [{ a: a.slice(), c: [] }];
        for (let i = 0; i < a.length; i++) {
          let m = i;
          for (let j = i + 1; j < a.length; j++) {
            if (a[j] < a[m]) m = j;
            f.push({ a: a.slice(), c: [j, m] });
          }
          [a[i], a[m]] = [a[m], a[i]];
          f.push({ a: a.slice(), c: [i] });
        }
        return f;
      },
    };
    const names = Object.keys(algos);
    let algoIndex = 0, frames = [], shown = 0;
    const shuffle = () => {
      const base = Array.from({ length: N }, (_, i) => i + 1);
      for (let i = base.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        [base[i], base[j]] = [base[j], base[i]];
      }
      frames = algos[names[algoIndex]](base);
      shown = 0;
    };
    shuffle();
    card.addEventListener("click", () => { algoIndex = (algoIndex + 1) % names.length; shuffle(); });

    let auto = 0;
    loopWhileVisible(canvas, () => {
      const { ctx, w, h } = s;
      ctx.clearRect(0, 0, w, h);
      let target;
      if (p.inside) {
        target = clamp((p.x - 16) / (w - 32), 0, 1) * (frames.length - 1);
      } else {
        auto = (auto + 0.6) % (frames.length + 90);     // play, then hold on the sorted result
        target = Math.min(auto, frames.length - 1);
      }
      shown = lerp(shown, target, p.inside ? 0.35 : 1);
      const idx = Math.round(clamp(shown, 0, frames.length - 1));
      const fr = frames[idx];

      const gap = 4, base = h - 36;
      const bw = (w - 32 - gap * (N - 1)) / N;
      const finished = idx === frames.length - 1;
      fr.a.forEach((v, i) => {
        const bh = (v / N) * (base - 20);
        const x = 16 + i * (bw + gap);
        const active = fr.c.includes(i);
        ctx.fillStyle = active ? `rgb(${SOFT})`
          : finished ? `rgba(${ACCENT},${0.25 + (v / N) * 0.6})`
          : `rgba(${TEXT},.25)`;
        ctx.beginPath(); ctx.roundRect(x, base - bh, bw, bh, 2); ctx.fill();
      });

      ctx.fillStyle = `rgba(${TEXT},.12)`;
      ctx.fillRect(16, base + 8, w - 32, 2);
      ctx.fillStyle = `rgb(${ACCENT})`;
      ctx.fillRect(16, base + 8, (w - 32) * (idx / (frames.length - 1)), 2);

      ctx.font = "500 12px Geist Mono, monospace";
      ctx.fillStyle = `rgba(${TEXT},.7)`;
      ctx.fillText(names[algoIndex], 16, h - 10);
      ctx.textAlign = "right";
      ctx.fillStyle = `rgba(${SOFT},.9)`;
      ctx.fillText(finished ? "sorted ✓" : `step ${idx} / ${frames.length - 1}`, w - 16, h - 10);
      ctx.textAlign = "left";
    });
  }

  window.Site = {
    finePointer, reducedMotion, ACCENT, SOFT, TEXT, mouse, lerp, clamp,
    setupCanvas, loopWhileVisible, trackLocalPointer, bindTilt, bindMagnetic, observeFade, scramble,
  };
})();
