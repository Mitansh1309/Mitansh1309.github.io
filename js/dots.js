/* The dots: your name, the microbe, the project shapes and the neural network behind them. */
class Dots extends Core {
  q = 1;

  prev = this.state.page;

  pres = { home: 0, me: 0, exp: 0, proj: 0, [this.state.page]: 1 };

  from = { ...this.pres };

  glow = [1, 0.4, 0.4];

  boxes = [null, null, null];

  boxRefs = [0, 1, 2].map((i) => (el) => { this.boxes[i] = el; });

  picks = [0, 1, 2].map((i) => () => { this.setState({ sel: i, query: '' }); this.load(i); if (this.mq && this.mq.matches) requestAnimationFrame(this.kick); });

  setRoot = (el) => { this.root = el; };

  setCv = (el) => { this.cv = el; };

  setH = (el) => {
    this.h1 = el;
    if (el && this.b) el.style.color = 'transparent';
    if (this.ro && el) { this.ro.observe(el); this.mo.disconnect(); this.mo.observe(el, { childList: true, characterData: true, subtree: true }); }
  };

  setHero = (el) => { this.hero = el; };

  setStage = (el) => { this.stage = el; };

  setMHero = (el) => { this.mhero = el; };

  setMStage = (el) => { this.mstage = el; };

  setPHero = (el) => { this.phero = el; };

  start() {
    if (this.dead) return;
    if (!this.root || !this.cv || !(this.h1 || this.stage || this.phero || this.mstage)) { this.raf = requestAnimationFrame(() => this.start()); return; }
    this.mouse = { x: -9999, y: -9999 };
    this.mq = matchMedia('(prefers-reduced-motion: reduce)');
    this.mq.addEventListener('change', this.kick);
    this.root.addEventListener('pointermove', (e) => {
      const r = this.root.getBoundingClientRect(), k = r.width / this.root.offsetWidth || 1;
      this.mouse.x = (e.clientX - r.left) / k; this.mouse.y = (e.clientY - r.top) / k;
  });
    this.root.addEventListener('pointerleave', () => { this.mouse.x = this.mouse.y = -9999; });
    this.ro = new ResizeObserver(() => this.rebuild());
    this.ro.observe(this.root); if (this.h1) this.ro.observe(this.h1);
    this.mo = new MutationObserver(() => this.rebuild());
    if (this.h1) this.mo.observe(this.h1, { childList: true, characterData: true, subtree: true });
    this.rebuild();
    const cs = getComputedStyle(this.root);
    if (document.fonts) document.fonts.load('600 100px ' + cs.fontFamily).then(() => this.rebuild(), () => {});
  }

  rebuild() {
    if (this.dead || !this.root || !this.cv) return;
    const exp = this.page === 'exp' && this.hero, prj = this.page === 'proj' && this.phero, me = this.page === 'me' && this.mhero;
    const W = this.root.clientWidth, H = exp ? this.hero.offsetHeight : prj ? this.phero.offsetHeight : me ? this.mhero.offsetHeight : this.root.clientHeight;
    if (!W || !H) return;
    /* The canvas always covers the screen, and never shrinks while dots are flying, so nothing is cut off. */
    const tall = Math.max(H, window.innerHeight, this.q < 1 ? this.tall || 0 : 0);
    const dpr = Math.min(window.devicePixelRatio || 1, 2), cw = Math.round(W * dpr), ch = Math.round(tall * dpr);
    const resized = this.cv.width !== cw || this.cv.height !== ch;
    this.W = W; this.H = H; this.tall = tall;
    if (resized) { this.cv.width = cw; this.cv.height = ch; this.cv.style.height = tall + 'px'; }
    this.ctx = this.cv.getContext('2d');
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const m = this.h1 && this.page === 'home' ? this.sampleName() : null;
    if (m) { this.build(m); this.h1.style.color = 'transparent'; }
    if (!this.b && (exp || prj || me)) { this.seed(W < 700 ? 7000 : 12000); this.snap = true; }
    if (prj) {
      const rr = this.root.getBoundingClientRect(), k = rr.width / this.root.offsetWidth || 1, lift = this.q < 1 ? 28 * (1 - this.pres.proj) : 0;
      this.ps = this.boxes.map((el) => { if (!el) return null; const r = el.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight; return { x: (r.left - rr.left) / k + w / 2, y: (r.top - rr.top) / k + h / 2 - lift, s: Math.min(w / 2.4, h / 1.75) }; });
    }
    if (me && this.mstage) {
      const rr = this.root.getBoundingClientRect(), r = this.mstage.getBoundingClientRect(), w = this.mstage.offsetWidth, h = this.mstage.offsetHeight, lift = this.q < 1 ? 28 * (1 - this.pres.me) : 0;
      this.ms = { x: r.left - rr.left + w / 2, y: r.top - rr.top + h / 2 - lift, s: Math.min(w / 2.9, h / 2.1) };
    }
    if (exp && this.stage) {
      const rr = this.root.getBoundingClientRect(), k = rr.width / this.root.offsetWidth || 1, r = this.stage.getBoundingClientRect();
      const w = this.stage.offsetWidth, h = this.stage.offsetHeight;
      this.st = { x: (r.left - rr.left) / k + w / 2, y: (r.top - rr.top) / k + h / 2, s: Math.min(w / 3.3, h / 2.5) };
    }
    if (resized && this.b && this.lt) this.draw(this.ctx, this.lt, false);
    this.kick();
  }

  sampleName() {
    const h = this.h1, rr = this.root.getBoundingClientRect(), k = rr.width / this.root.offsetWidth || 1;
    const hr = h.getBoundingClientRect(), pad = 24;
    const ox = (hr.left - rr.left) / k - pad, oy = (hr.top - rr.top) / k - pad;
    const w = Math.ceil(hr.width / k + pad * 2), hh = Math.ceil(hr.height / k + pad * 2);
    if (w < 2 || hh < 2) return null;
    const c = document.createElement('canvas'); c.width = w; c.height = hh;
    const g = c.getContext('2d', { willReadFrequently: true });
    const cs = getComputedStyle(h), fs = parseFloat(cs.fontSize);
    g.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    if ('letterSpacing' in g) g.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    g.fillStyle = '#000';
    const asc = g.measureText('Mg').fontBoundingBoxAscent;
    const tw = document.createTreeWalker(h, NodeFilter.SHOW_TEXT), rg = document.createRange();
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      for (const m of n.nodeValue.matchAll(/\S+/g)) {
        rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length);
        const r = rg.getBoundingClientRect();
        g.fillText(m[0], (r.left - rr.left) / k - ox, (r.top - rr.top) / k - oy + asc);
      }
    }
    const d = g.getImageData(0, 0, w, hh).data;
    return { ox, oy, w, h: hh, fs, at: (x, y) => (x < 0 || y < 0 || x >= w || y >= hh ? 0 : d[((y | 0) * w + (x | 0)) * 4 + 3]) };
  }

  kick = () => {
    cancelAnimationFrame(this.raf);
    if (this.dead || !this.ctx || !this.b) return;
    const still = this.mq.matches;
    const tick = (ms) => {
      if (still || this.q < 1 || this.cv.getBoundingClientRect().bottom > 0) { this.ctx.clearRect(0, 0, this.W, this.tall); this.draw(this.ctx, still ? 3 : ms / 1000, still); }
      if (!still && !this.dead) this.raf = requestAnimationFrame(tick);
    };
    if (still) tick(0); else this.raf = requestAnimationFrame(tick);
  };

  seed(n) {
    const R = Math.random, TAU = Math.PI * 2, ct = Math.cos(-0.32), st = Math.sin(-0.32);
    const cols = ['#ffffff', '#ffffff', '#dfe4ff', '#d3d8f0', '#bcc2e0', '#a4aacb'];
    const kinds = 'ssssssssssddffhppp', kc = { s: null, d: '#67e8f9', f: '#a4aacb', h: '#a4aacb', p: '#7f88b8' };
    const tilt = (p) => { const X = p.X + 0.28, Y = p.Y; p.X = X * ct - Y * st; p.Y = X * st + Y * ct - 0.2; };
    const skin = (rad) => {
      const v = R() * 2.08, a = R() * TAU;
      if (v < 1.24) return [v - 0.62, Math.cos(a) * rad, Math.sin(a) * rad, 0];
      const c = R(), q = Math.sqrt(1 - c * c), e = v < 1.66 ? 1 : -1;
      return [e * (0.62 + c * rad), Math.cos(a) * q * rad, Math.sin(a) * q * rad, e * c];
    };
    const hairs = Array.from({ length: 110 }, () => skin(0.42));
    const road = (s, o) => { const X = (s * 2 - 1) * 1.02, d = 0.92 * Math.cos(s * TAU), l = Math.hypot(1, d); return [X - d / l * o, 0.3 * Math.sin(s * TAU) + o / l]; };
    this.road = road;
    const line = (a, b) => { const k = R(); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
    const glyph = (g, p) => {
      const j = () => (R() - 0.5) * 0.018;
      let X, Y, Z = (R() < 0.5 ? -1 : 1) * 0.09;
      if (g === 0) {
        if (R() < 0.5) {
          const w = 1.02, h = 0.7, c = 0.24, v = R() * (4 * (w - c) + 4 * (h - c) + TAU * c), s1 = 4 * (w - c), s2 = s1 + 4 * (h - c), sg = R() < 0.5 ? -1 : 1;
          if (v < s1) { X = (R() * 2 - 1) * (w - c); Y = sg * h; }
          else if (v < s2) { X = sg * w; Y = (R() * 2 - 1) * (h - c); }
          else { const a = R() * TAU; X = Math.sign(Math.cos(a)) * (w - c) + Math.cos(a) * c; Y = Math.sign(Math.sin(a)) * (h - c) + Math.sin(a) * c; }
        } else { let u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v; } X = -0.27 + 0.66 * u; Y = -0.37 + 0.37 * u + 0.74 * v; Z *= R(); }
      } else if (g === 1) {
        const v = R();
        if (v < 0.5) { p.car = 0; const q = road(R(), (R() < 0.5 ? -1 : 1) * 0.29); X = q[0]; Y = q[1]; Z = 0; }
        else if (v < 0.62) { p.car = 0; const q = road((Math.floor(R() * 13) + R() * 0.5) / 13, 0); X = q[0]; Y = q[1]; Z = 0; }
        else { const n = Math.floor(R() * 12); p.car = n % 2 ? 1 : -1; p.cs = n / 12 + (R() - 0.5) * 0.045; p.co = p.car * 0.145 + (R() - 0.5) * 0.085; X = Y = 0; Z = -0.03; }
      } else {
        const v = R(); Z = (R() * 2 - 1) * 0.24; if (R() < 0.6) Z = Math.sign(Z) * 0.24;
        if (v < 0.5) { const n = Math.floor(R() * 4), a = R() * TAU; X = -0.63 + n * 0.42 + Math.cos(a) * 0.075; Y = -0.16 + R() * 0.62; Z = Math.sin(a) * 0.075 - 0.14; }
        else if (v < 0.68) { const q = R() < 0.5 ? line([-0.98, -0.28], [0, -0.76]) : line([0.98, -0.28], [0, -0.76]); X = q[0]; Y = q[1]; }
        else { const q = [[0.98, -0.28], [0.86, -0.17], [0.86, 0.47], [0.98, 0.59], [0.98, 0.66]][Math.floor(R() * 5)]; X = (R() * 2 - 1) * q[0]; Y = q[1]; }
      }
      p.GX = X + j(); p.GY = Y + j(); p.GZ = Z;
    };
    /* The "</>" on the About me page: 0 is "<", 1 is "/", 2 is ">". */
    const tag = (g, p) => {
      const up = R() < 0.5, k = R(), wide = 0.105, deep = 0.15;
      const a = g === 1 ? [0.27, -0.82] : [g ? 0.62 : -0.62, up ? -0.62 : 0.62], b = g === 1 ? [-0.27, 0.82] : [g ? 1.22 : -1.22, 0];
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), face = R() < 0.62;
      const off = face ? (R() * 2 - 1) * wide : (R() < 0.5 ? -wide : wide), z = face ? (R() < 0.5 ? -deep : deep) : (R() * 2 - 1) * deep;
      p.CX = a[0] + dx * k - dy / l * off; p.CY = a[1] + dy * k + dx / l * off; p.CZ = z;
    };
    this.b = Array.from({ length: 18 }, (_, i) => ({ g: i % 3, c: cols[i % 6], c2: kc[kinds[i]] || cols[i % 6], k: kinds[i], ph: i * 2.1, p: [] }));
    for (let i = 0; i < n; i++) {
      const b = this.b[i % 18], p = { nx: R() * this.W, ny: R() * 260, vx: 0, vy: 0, r: 0.9 + Math.pow(R(), 3) * 1.6, d: R() * 0.4, sx: (R() - 0.5) * 200, sy: (R() - 0.3) * 160 };
      if (b.k === 's') { const q = skin(0.42 + (R() - 0.5) * 0.02); p.X = q[0]; p.Y = q[1]; p.Z = q[2]; tilt(p); }
      else if (b.k === 'd') { const s = R() * TAU, j = () => (R() - 0.5) * 0.03; p.X = 0.6 * Math.cos(s) + 0.1 * Math.cos(s * 9) + j(); p.Y = 0.13 * Math.sin(s * 5) + 0.07 * Math.sin(s * 11) + j(); p.Z = 0.15 * Math.sin(s) + 0.09 * Math.cos(s * 7) + j(); tilt(p); }
      else if (b.k === 'h') { const h = hairs[(R() * 110) | 0], l = R() * 0.17 / 0.42; p.X = h[0] + h[3] * l * 0.42; p.Y = h[1] * (1 + l); p.Z = h[2] * (1 + l); tilt(p); }
      else if (b.k === 'f') { p.s = R(); const a = ((R() * 4) | 0) / 4 * TAU; p.a = a; p.oy = Math.cos(a) * 0.14; p.oz = Math.sin(a) * 0.14; p.j = (R() - 0.5) * 0.02; }
      else { const g = [0.3, 0.55, 0.8, 1.05, 1.05, 1.12, -1][(R() * 7) | 0], q = g < 0 ? Math.sqrt(R()) * 1.05 : g, a = R() * TAU; p.X = Math.cos(a) * q; p.Z = Math.sin(a) * q; p.Y = 0.68 - (q > 1.1 ? 0.07 : 0) + (R() - 0.5) * 0.012; }
      glyph(b.g, p);
      tag(b.g, p);
      p.x = p.fx = p.nx; p.y = p.fy = p.ny;
      b.p.push(p);
    }
    this.dust = Array.from({ length: 150 }, () => ({ x: R(), y: R(), r: 0.6 + R() * 1.6, a: 0.08 + R() * 0.3, v: 0.002 + R() * 0.005 }));
  }

  build(m) {
    const all = [];
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.at(x, y) > 128) all.push(x, y);
    const n = all.length / 2, want = Math.min(15000, Math.round(n * 0.42)), first = !this.b;
    const have = this.b ? this.b.reduce((a, b) => a + b.p.length, 0) : 0;
    const calm = this.page === 'home' && this.q === 1;
    if (calm && Math.abs(have - want) > want * 0.15) this.seed(want);
    for (const b of this.b || []) for (const p of b.p) {
      const j = (Math.random() * n) | 0, s = first ? 46 : 0;
      p.nx = m.ox + all[j * 2] + Math.random(); p.ny = m.oy + all[j * 2 + 1] + Math.random();
      if (calm) { p.x = p.nx + (Math.random() - 0.5) * s; p.y = p.ny + (Math.random() - 0.5) * s; p.vx = p.vy = 0; }
    }
    if (first && calm && !this.mq.matches) this.openWithStatic();
    this.makeNet();
  }

  /* First visit: the dots flicker all over the screen like static, then gather into the name. */
  openWithStatic() {
    this.opening = 2.3; /* seconds the dots take to gather */
    this.q = -0.25; /* below zero is the pause before they move */
    for (const b of this.b) for (const p of b.p) {
      p.x = p.fx = Math.random() * this.W; p.y = p.fy = Math.random() * this.tall;
      p.vx = p.vy = 0;
    }
  }

  rnd(i) { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }

  makeNet() {
    const W = this.W, H = this.H, L = W / 2 - 390, wide = L > 150;
    const counts = wide ? [4, 6, 5, 5, 6, 3] : [3, 5, 4, 5, 3], u = [0.14, 0.5, 0.86];
    const layers = counts.map((n, l) => Array.from({ length: n }, (_, i) => {
      const o = i - (n - 1) / 2;
      return wide
      ? { x: l < 3 ? L * u[l] : W - L * u[5 - l], y: H * 0.65 + o * H * 0.095 }
      : { x: W / 2 + (l - 2) * Math.min(W * 0.21, 150), y: H - 130 + o * 36 };
  }));
    const edges = [];
    for (let l = 0; l + 1 < layers.length; l++) {
      const bridge = wide && l === 2;
      layers[l].forEach((p, i) => layers[l + 1].forEach((q, j) => {
        const w = this.rnd(l * 311 + i * 37 + j * 5 + 1);
        if (w < (bridge ? 0.72 : 0.3)) return;
        edges.push({ l, i, j, p, q, bridge, a: bridge ? 0.1 : 0.15 + 0.4 * (w - 0.3), n: Math.floor(Math.hypot(q.x - p.x, q.y - p.y) / 9) });
  }));
    }
    this.net = { layers, edges, k: 1 };
  }

  drawNet(c, t, still, mx, my) {
    const { layers, edges } = this.net, k = this.pres.home, T = 8, cyc = Math.floor(t / T);
    const pos = still ? 1.55 : (t % T) / T * (layers.length + 1.2);
    const on = (l, i) => this.rnd(cyc * 97 + l * 31 + i * 7 + 3) > 0.42;
    c.fillStyle = '#c9cffa';
    for (const e of edges) {
      c.globalAlpha = e.a * k;
      for (let s = 1; s < e.n; s++) { const f = s / e.n; c.fillRect(e.p.x + (e.q.x - e.p.x) * f, e.p.y + (e.q.y - e.p.y) * f, 1.2, 1.2); }
    }
    c.fillStyle = '#a5f3fc';
    for (const e of edges) {
      const h = pos - e.l;
      if (h <= 0 || h >= 1.25 || !on(e.l, e.i) || !on(e.l + 1, e.j)) continue;
      const gap = 7 / Math.max(60, e.n * 9);
      for (let s = 0; s < 10; s++) {
        const f = h - s * gap;
        if (f < 0 || f > 1) continue;
        c.globalAlpha = (1 - s / 10) * (e.bridge ? 0.3 : 0.95) * k;
        const z = 2.4 - s * 0.13;
        c.fillRect(e.p.x + (e.q.x - e.p.x) * f - z / 2, e.p.y + (e.q.y - e.p.y) * f - z / 2, z, z);
      }
    }
    layers.forEach((ns, l) => ns.forEach((p, i) => {
      let act = pos >= l && on(l, i) ? Math.exp(-(pos - l) * 1.4) : 0;
      act = Math.max(act, 1 - Math.hypot(p.x - mx, p.y - my) / 120);
      const r = 7 + act * 4;
      c.fillStyle = act > 0.12 ? '#a5f3fc' : '#d3d8f0';
      c.globalAlpha = (0.5 + 0.5 * act) * k;
      for (let s = 0; s < 12; s++) { const g = s / 12 * Math.PI * 2 + t * 0.15 * (still ? 0 : 1); c.fillRect(p.x + Math.cos(g) * r - 0.7, p.y + Math.sin(g) * r - 0.7, 1.4, 1.4); }
      c.globalAlpha = (0.7 + 0.3 * act) * k;
      c.beginPath(); c.arc(p.x, p.y, 1.8 + act * 2, 0, Math.PI * 2); c.fill();
  }));
  }

  draw(c, t, still) {
    const W = this.W, H = this.tall, mx = this.mouse.x, my = this.mouse.y, page = this.page;
    const dt = Math.min(0.1, Math.max(0, t - (this.lt || t))); this.lt = t;
    const q = this.q = still ? 1 : Math.min(1, this.q + dt / (this.opening || 1.8)), pres = this.pres;
    for (const k in pres) pres[k] = k === page ? this.from[k] + (1 - this.from[k]) * q : this.from[k] * (1 - q);
    if (q !== this.shown || page !== this.shownPage) {
      this.shown = q; this.shownPage = page;
      const fade = (k) => (k === page ? pres[k] : this.from[k] * Math.max(0, 1 - q * 2.8));
      this.root.style.setProperty('--h', pres.home); this.root.style.setProperty('--e', fade('exp')); this.root.style.setProperty('--p', fade('proj')); this.root.style.setProperty('--a', fade('me'));
      this.cv.style.zIndex = q < 1 ? 1 : 'auto';
    }
    if (q === 1) this.opening = 0;
    if (q === 1 && this.state.ghost) this.setState({ ghost: '' });
    c.fillStyle = '#c9cffa';
    for (const d of this.dust) {
      c.globalAlpha = d.a * (page === 'home' ? 1 : Math.min(1, (1 - d.y) * 5));
      const x = ((d.x + t * d.v) % 1) * W;
      c.fillRect(x, d.y * H, d.r, d.r);
    }
    if (pres.home > 0 && this.net) this.drawNet(c, t, still, mx, my);
    if (this.ta == null) this.ta = t + (page === 'exp' ? 1.8 * (1 - q) : 0);
    const S = this.st, a = still ? 0.3 : (t - this.ta) * 0.42, ca = Math.cos(a), sa = Math.sin(a), cp = Math.cos(0.4), sp = Math.sin(0.4), ct = Math.cos(-0.32), sn = Math.sin(-0.32), bob = Math.sin(t * 1.1) * 0.03;
    const sel = this.state.sel, look = q > 0.5 ? page : this.prev;
    for (let g = 0; g < 3; g++) this.glow[g] += ((g === sel ? 1 : 0.4) - this.glow[g]) * (still ? 1 : Math.min(1, dt * 7));
    const turn = still ? 0.35 : Math.sin(t * 0.55) * 0.7, cv = Math.cos(turn), sv = Math.sin(turn);
    const small = W < 700 ? 0.72 : 0.92;
    for (const b of this.b) {
      c.fillStyle = look === 'exp' ? b.c2 : look === 'proj' && b.g === sel ? '#a5f3fc' : look === 'me' && b.g === 1 ? '#67e8f9' : b.c;
      c.globalAlpha = (0.78 + 0.22 * Math.sin(t * 2.2 + b.ph)) * (page === 'exp' ? 1 - 0.2 * q : page === 'proj' ? 1 - (1 - this.glow[b.g]) * q : 1);
      const G = page === 'proj' && this.ps ? this.ps[b.g] : null, w = still ? 0.25 : Math.sin(t * 0.7 + b.g * 1.3) * 0.42, cw = Math.cos(w), sw = Math.sin(w);
      for (const p of b.p) {
        let hx = p.nx, hy = p.ny, r = p.r;
        if (page === 'exp') {
          if (S) {
            let X = p.X, Y = p.Y, Z = p.Z;
            if (b.k === 'f') {
              const s = p.s, v = 0.13 * s, g = s * 9 + p.a - t * 3, U = -0.7 - s * 0.85, V = p.oy * (1 + s) + v * Math.sin(g) + p.j;
              X = U * ct - V * sn; Y = U * sn + V * ct - 0.2; Z = p.oz * (1 + s) + v * Math.cos(g) + p.j;
            }
            if (b.k !== 'p') Y += bob;
            const u = X * ca + Z * sa, z = Z * ca - X * sa, v = Y * cp - z * sp, dp = z * cp + Y * sp, f = 1 / (1 + dp * 0.16);
            hx = S.x + u * S.s * f; hy = S.y + v * S.s * f;
            r *= Math.max(0.55, Math.min(1.25, 0.9 - dp * 0.4));
          } else { hx = p.fx; hy = p.fy; }
        } else if (page === 'me') {
          const M = this.ms;
          if (M) {
            const u = p.CX * cv + p.CZ * sv, z = p.CZ * cv - p.CX * sv, v = p.CY * 0.985 - z * 0.17, f = 1 / (1 + z * 0.2);
            hx = M.x + u * M.s * f; hy = M.y + (v + bob * 1.3) * M.s * f;
            r *= Math.max(0.6, Math.min(1.2, 0.95 - z * 0.5));
          } else { hx = p.fx; hy = p.fy; }
        } else if (page === 'proj') {
          if (G) {
            let X = p.GX, Y = p.GY;
            if (p.car) { const m = this.road((((p.cs + p.car * t * 0.055) % 1) + 1) % 1, p.co); X = m[0]; Y = m[1]; }
            const u = X * cw + p.GZ * sw, z = p.GZ * cw - X * sw, f = 1 / (1 + z * 0.2);
            hx = G.x + u * G.s * f; hy = G.y + (Y - z * 0.12) * G.s * f;
            r *= small * (p.car ? 1.35 : 1);
          } else { hx = p.fx; hy = p.fy; }
        }
        if (q < 1) {
          let e = Math.min(1, Math.max(0, (q - p.d) / 0.6)); e = e * e * (3 - 2 * e);
          const arc = Math.sin(e * Math.PI);
          hx = p.fx + (hx - p.fx) * e + arc * p.sx; hy = p.fy + (hy - p.fy) * e + arc * p.sy; r = p.r + (r - p.r) * e;
          if (this.opening) { const noise = 1 - e; hx += (Math.random() - 0.5) * 26 * noise; hy += (Math.random() - 0.5) * 26 * noise; r *= 1 - noise * Math.random(); }
        }
        if (still || this.snap) { p.x = hx; p.y = hy; }
        else {
          const dx = p.x - mx, dy = p.y - my, l2 = dx * dx + dy * dy, R2 = page === 'proj' ? 1600 : 7000;
          if (l2 < R2 && l2 > 0.01) { const l = Math.sqrt(l2), f = (1 - l / Math.sqrt(R2)) * 2.6; p.vx += dx / l * f; p.vy += dy / l * f; }
          const st = page === 'home' && q === 1 ? 0.045 : 0.09;
          p.vx = (p.vx + (hx - p.x) * st) * 0.84; p.vy = (p.vy + (hy - p.y) * st) * 0.84;
          if (p.car && page === 'proj' && q === 1 && Math.abs(hx - p.x) > 60) { p.x = hx; p.y = hy; p.vx = p.vy = 0; }
          p.x += p.vx; p.y += p.vy;
        }
        c.fillRect(p.x, p.y, r, r);
      }
    }
    this.snap = this.snap && page !== 'home' && !(page === 'exp' ? S : page === 'me' ? this.ms : this.ps);
    c.globalAlpha = 1;
  }
}
