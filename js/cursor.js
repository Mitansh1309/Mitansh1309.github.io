/* The cursor: a point with a ring of dots around it.
   The ring wraps around anything you can use, and a click sends dots flying.
   In text boxes the point becomes a thin bar, to show where typing goes.
   Touch screens and visitors who prefer less motion keep their normal cursor. */
(() => {
  const suits = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  const REACTS = 'a, button, label, summary, input, select, textarea', TYPING = 'input[type="search"], input[type="number"], input[type="text"], textarea';
  const COUNT = 26, RING = 17, GAP = 7, TAU = Math.PI * 2;

  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  canvas.className = 'cursor';
  canvas.setAttribute('aria-hidden', 'true');
  const dots = Array.from({ length: COUNT }, () => ({ x: 0, y: 0, vx: 0, vy: 0 }));
  let sparks = [], x = 0, y = 0, target = null, typing = false, corner = 0, shown = false, down = false, frame = 0, last = 0, spin = 0, drawn = null;

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    /* Real screen pixels, scrollbar included, so the dots sit exactly under the pointer. */
    canvas.style.width = innerWidth + 'px';
    canvas.style.height = innerHeight + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /* A spot on the outline of a rounded box, `along` pixels from its top left corner. */
  function onOutline(box, r, along) {
    const w = box.w - 2 * r, h = box.h - 2 * r, bend = r * Math.PI / 2;
    const sides = [[w, box.x + r, box.y, 1, 0], [h, box.x + box.w, box.y + r, 0, 1], [w, box.x + box.w - r, box.y + box.h, -1, 0], [h, box.x, box.y + box.h - r, 0, -1]];
    const bends = [[box.x + box.w - r, box.y + r, -0.25], [box.x + box.w - r, box.y + box.h - r, 0], [box.x + r, box.y + box.h - r, 0.25], [box.x + r, box.y + r, 0.5]];
    let d = along % (2 * (w + h) + 4 * bend);
    for (let i = 0; i < 4; i++) {
      const [length, sx, sy, dx, dy] = sides[i];
      if (d <= length) return [sx + dx * d, sy + dy * d];
      d -= length;
      if (d <= bend) {
        const angle = bends[i][2] * TAU + (bend ? d / bend : 0) * TAU / 4;
        return [bends[i][0] + Math.cos(angle) * r, bends[i][1] + Math.sin(angle) * r];
      }
      d -= bend;
    }
    return [box.x + r, box.y];
  }

  function look(element) {
    const next = element && element.closest ? element.closest(REACTS) : null;
    if (next === target) return;
    target = next;
    typing = !!target && target.matches(TYPING);
    if (!target) return;
    const round = getComputedStyle(target).borderTopLeftRadius;
    corner = round.endsWith('%') ? 999 : parseFloat(round) || 4;
  }

  function draw(now) {
    const step = Math.min(3, (now - last) / 16.7 || 1);
    last = now;
    if (drawn) ctx.clearRect(drawn[0], drawn[1], drawn[2] - drawn[0], drawn[3] - drawn[1]);
    if (target && !target.isConnected) { target = null; typing = false; }
    spin += (target ? 0.7 : 0.022) * step;

    let box = null, r = 0, length = 0;
    if (target) {
      const rect = target.getBoundingClientRect(), pad = down ? 2 : GAP;
      box = { x: rect.left - pad, y: rect.top - pad, w: rect.width + pad * 2, h: rect.height + pad * 2 };
      r = Math.min(corner + pad, box.w / 2, box.h / 2);
      length = 2 * (box.w + box.h - 4 * r) + TAU * r;
    }
    let left = x - 14, top = y - 14, right = x + 14, bottom = y + 14;
    const spot = (px, py, size, alpha) => {
      ctx.globalAlpha = alpha;
      ctx.fillRect(px - size / 2, py - size / 2, size, size);
      left = Math.min(left, px - 4); top = Math.min(top, py - 4); right = Math.max(right, px + 4); bottom = Math.max(bottom, py + 4);
    };

    ctx.fillStyle = '#67e8f9';
    const pull = 1 - Math.pow(0.72, step), slow = Math.pow(0.62, step), ring = down ? RING * 0.6 : RING;
    dots.forEach((dot, i) => {
      const angle = i / COUNT * TAU + spin;
      const [tx, ty] = box ? onOutline(box, r, (i / COUNT * length + spin) % length) : [x + Math.cos(angle) * ring, y + Math.sin(angle) * ring];
      dot.vx = (dot.vx + (tx - dot.x) * pull) * slow;
      dot.vy = (dot.vy + (ty - dot.y) * pull) * slow;
      dot.x += dot.vx * step;
      dot.y += dot.vy * step;
      if (shown) spot(dot.x, dot.y, box ? 2.6 : 1.9, box ? 1 : 0.85);
    });

    sparks = sparks.filter((spark) => (spark.life -= 0.035 * step) > 0);
    for (const spark of sparks) {
      spark.x += spark.vx * step; spark.y += spark.vy * step;
      spark.vx *= Math.pow(0.93, step); spark.vy *= Math.pow(0.93, step);
      ctx.fillStyle = spark.white ? '#ffffff' : '#67e8f9';
      spot(spark.x, spark.y, 2.6 * spark.life + 0.6, spark.life);
    }

    if (shown) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (typing) ctx.rect(x - 1.5, y - 11, 3, 22);
      else ctx.arc(x, y, down ? 3 : 4, 0, TAU);
      ctx.stroke();
      ctx.fill();
    }
    drawn = [left - 2, top - 2, right + 2, bottom + 2];
    frame = shown || sparks.length ? requestAnimationFrame(draw) : 0;
  }

  function wake() {
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(draw); }
  }

  function move(event) {
    if (event.pointerType === 'touch') return;
    x = event.clientX; y = event.clientY;
    if (!shown) {
      shown = true;
      for (const dot of dots) { dot.x = x; dot.y = y; dot.vx = dot.vy = 0; }
      document.documentElement.classList.add('dot-cursor');
    }
    look(event.target);
    wake();
  }

  function press(event) {
    if (event.pointerType === 'touch') return;
    down = true;
    for (let i = 0; i < 22; i++) {
      const angle = Math.random() * TAU, speed = 2 + Math.random() * 5.5;
      sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 0.6 + Math.random() * 0.4, white: i % 3 === 0 });
    }
    wake();
  }

  const lift = () => { down = false; };
  const leave = () => { shown = false; down = false; target = null; typing = false; document.documentElement.classList.remove('dot-cursor'); };
  /* The page can move under a still pointer, so look again after scrolling. */
  const scrolled = () => { if (shown) look(document.elementFromPoint(x, y)); };

  const events = [[window, 'resize', resize], [document, 'pointermove', move], [document, 'pointerdown', press], [document, 'pointerup', lift], [document, 'pointercancel', lift], [document, 'scroll', scrolled], [document.documentElement, 'pointerleave', leave], [window, 'blur', leave]];
  function set() {
    for (const [where, type, run] of events) where[suits.matches ? 'addEventListener' : 'removeEventListener'](type, run, { passive: true, capture: type === 'scroll' });
    if (suits.matches) { document.body.append(canvas); resize(); } else { leave(); canvas.remove(); }
  }
  suits.addEventListener('change', set);
  set();
})();
