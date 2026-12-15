(() => {
  "use strict";

  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ACCENT = "255, 75, 43";
  const mouse = { x: innerWidth / 2, y: innerHeight / 2, moved: false };

  addEventListener("pointermove", (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.moved = true;
  }, { passive: true });

  /* ------------------------------------------------------------
     helpers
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

    const interactive = "a, button, .tilt, .hero-photo, .chips span, .facts li, [data-cursor]";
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
     2. hero: particle network that reacts to the cursor
  ------------------------------------------------------------ */
  (function heroParticles() {
    const canvas = document.getElementById("hero-canvas");
    const hero = canvas.parentElement;
    const local = trackLocalPointer(hero);
    let particles = [];
    const s = setupCanvas(canvas, ({ w, h }) => {
      const count = Math.round(clamp((w * h) / 14000, 30, 110));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35,
        r: Math.random() * 1.6 + 0.6,
      }));
    });
    const LINK = 130, REACH = 190;

    loopWhileVisible(canvas, () => {
      const { ctx, w, h } = s;
      ctx.clearRect(0, 0, w, h);
      for (const p of particles) {
        if (local.inside) {
          const dx = p.x - local.x, dy = p.y - local.y;
          const d = Math.hypot(dx, dy);
          if (d < REACH && d > 0.1) {
            const f = (1 - d / REACH) * 0.9;
            p.vx += (dx / d) * f;
            p.vy += (dy / d) * f;
          }
        }
        p.vx *= 0.94; p.vy *= 0.94;
        // keep a little ambient drift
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
            ctx.strokeStyle = `rgba(255,255,255,${(1 - d / LINK) * 0.12})`;
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
        if (local.inside) {
          const d = Math.hypot(a.x - local.x, a.y - local.y);
          if (d < REACH + 60) {
            ctx.strokeStyle = `rgba(${ACCENT},${(1 - d / (REACH + 60)) * 0.5})`;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(local.x, local.y); ctx.stroke();
          }
        }
        ctx.fillStyle = "rgba(255,255,255,.55)";
        ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2); ctx.fill();
      }
    });
  })();

  /* ------------------------------------------------------------
     3. hero name: letters get pushed away from the cursor
  ------------------------------------------------------------ */
  (function nameLetters() {
    const lines = document.querySelectorAll("[data-split]");
    const chars = [];
    lines.forEach((line) => {
      const text = line.textContent;
      line.textContent = "";
      line.setAttribute("aria-hidden", "true");
      for (const ch of text) {
        const span = document.createElement("span");
        span.className = "char";
        span.textContent = ch;
        line.appendChild(span);
        chars.push({ el: span, x: 0, y: 0, rot: 0 });
      }
    });
    if (!finePointer || reducedMotion) return;
    const R = 200;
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
          tx = (dx / (d || 1)) * f * 46;
          ty = (dy / (d || 1)) * f * 46;
          trot = (dx / (d || 1)) * f * 18;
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
     3b. portrait: bursts into pixels around the cursor, then reassembles
  ------------------------------------------------------------ */
  (function pixelPortrait() {
    const figure = document.querySelector(".hero-photo");
    const wrap = figure && figure.querySelector(".photo-wrap");
    if (!wrap || reducedMotion) return;
    const img = wrap.querySelector("img");
    const canvas = document.createElement("canvas");
    canvas.className = "photo-pixels";
    canvas.setAttribute("aria-hidden", "true");
    wrap.appendChild(canvas);
    const ctx = canvas.getContext("2d");

    const PAD = 90;          // room around the photo for flying pixels
    const R = 110;           // cursor repel radius
    const RADIUS = 16;       // photo corner radius
    let w = 0, h = 0, dpr = 1, parts = [], src = null, running = false;
    const ptr = { x: -1e4, y: -1e4, inside: false };

    function build() {
      w = img.clientWidth; h = img.clientHeight;
      if (!w || !h) return;
      dpr = Math.min(devicePixelRatio || 1, 2);
      Object.assign(canvas.style, {
        left: -PAD + "px", top: -PAD + "px",
        width: w + PAD * 2 + "px", height: h + PAD * 2 + "px",
      });
      canvas.width = Math.round((w + PAD * 2) * dpr);
      canvas.height = Math.round((h + PAD * 2) * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // a pre-scaled copy of the photo; each pixel block is copied from it
      // (drawImage only, never getImageData, so it also works from file://)
      src = document.createElement("canvas");
      src.width = Math.round(w * dpr); src.height = Math.round(h * dpr);
      src.getContext("2d").drawImage(img, 0, 0, src.width, src.height);

      const cell = Math.max(5, Math.round(w / 58));
      parts = [];
      for (let y = 0; y < h; y += cell)
        for (let x = 0; x < w; x += cell)
          parts.push({
            hx: x + PAD, hy: y + PAD, x: x + PAD, y: y + PAD, vx: 0, vy: 0,
            k: 0.5 + Math.random() * 1.1,   // how loose this pixel is, so they scatter unevenly
            cw: Math.min(cell, w - x), ch: Math.min(cell, h - y),
          });
      wrap.classList.add("pixel-ready");
      draw();
    }

    const atHome = (p) => Math.abs(p.x - p.hx) < 0.4 && Math.abs(p.y - p.hy) < 0.4;
    const blit = (p, x, y, gap) => ctx.drawImage(
      src, (p.hx - PAD) * dpr, (p.hy - PAD) * dpr, p.cw * dpr, p.ch * dpr,
      x + gap / 2, y + gap / 2, p.cw - gap, p.ch - gap);

    function draw() {
      ctx.clearRect(0, 0, w + PAD * 2, h + PAD * 2);
      // settled pixels: clipped to the rounded photo, drawn seamlessly
      ctx.save();
      ctx.beginPath(); ctx.roundRect(PAD, PAD, w, h, RADIUS); ctx.clip();
      for (const p of parts) if (atHome(p)) blit(p, p.hx, p.hy, 0);
      ctx.restore();
      // loose pixels: drawn as separate little tiles
      for (const p of parts) if (!atHome(p)) blit(p, p.x, p.y, 1.2);
    }

    function step() {
      let energy = 0;
      for (const p of parts) {
        if (ptr.inside) {
          const dx = p.x + p.cw / 2 - ptr.x, dy = p.y + p.ch / 2 - ptr.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < R * R) {
            const d = Math.sqrt(d2) || 1, f = (1 - d / R) * 4.2 * p.k;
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
      burst(ptr.x, ptr.y, R * 1.9, 16);         // pop on entry
    });
    figure.addEventListener("pointermove", (e) => { toLocal(e); ptr.inside = true; kick(); });
    figure.addEventListener("pointerleave", () => { ptr.inside = false; ptr.x = ptr.y = -1e4; kick(); });
    figure.addEventListener("click", (e) => { toLocal(e); burst(ptr.x, ptr.y, Math.max(w, h) * 1.2, 34); });

    if (img.complete && img.naturalWidth) build();
    else img.addEventListener("load", build, { once: true });
    new ResizeObserver(() => { if (img.complete && img.naturalWidth) build(); }).observe(img);
  })();

  /* ------------------------------------------------------------
     4. 3D tilt + spotlight on cards
  ------------------------------------------------------------ */
  if (finePointer) {
    document.querySelectorAll(".tilt").forEach((el) => {
      const max = el.classList.contains("job") ? 3 : 8;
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
    });
  }

  /* ------------------------------------------------------------
     5. magnetic buttons & links
  ------------------------------------------------------------ */
  if (finePointer) {
    document.querySelectorAll(".magnetic").forEach((el) => {
      const strength = el.classList.contains("contact-mail") ? 0.18 : 0.35;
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
    });
  }

  /* ------------------------------------------------------------
     6. heading text scramble on hover (and once on reveal)
  ------------------------------------------------------------ */
  (function scramble() {
    const glyphs = "!<>-_\\/[]{}=+*^?#01";
    const run = (el) => {
      if (el._scrambling) return;
      el._scrambling = true;
      const final = el.dataset.text;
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
    };
    document.querySelectorAll(".scramble").forEach((el) => {
      el.addEventListener("pointerenter", () => run(el));
      if (!reducedMotion) {
        const io = new IntersectionObserver(([e]) => {
          if (e.isIntersecting) { run(el); io.disconnect(); }
        }, { threshold: 0.6 });
        io.observe(el);
      }
    });
  })();

  /* ------------------------------------------------------------
     7. reveal on scroll + count-up numbers
  ------------------------------------------------------------ */
  (function revealAndCount() {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add("in");
        e.target.querySelectorAll("[data-count]").forEach(countUp);
        if (e.target.matches("[data-count]")) countUp(e.target);
        io.unobserve(e.target);
      }
    }, { threshold: 0.15 });
    document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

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
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = fmt(target * eased);
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
  })();

})();
