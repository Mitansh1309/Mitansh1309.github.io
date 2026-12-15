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
