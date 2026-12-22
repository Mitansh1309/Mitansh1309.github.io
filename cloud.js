/* The record player behind every page. Its grooves are the real files of the three projects, and
   20,000 dots live in them. Each scene names a shape (data-form): the dots climb out of the grooves
   and build it on top of the record. Leaving a page, they sink back, the record lies flat and rolls
   on to the next one. Plain WebGL 2, no libraries. */
window.Cloud = (() => {
  "use strict";
  const { $, $$, calm, clamp, ease, wrap, TAU, say } = Site, { N } = Forms, canvas = $("#cloud"), root = document.documentElement;
  const none = { show() {}, set() {}, light() {}, kick() {}, refresh() {}, state: {}, playing: false };
  const gl = canvas && canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance" }); if (!gl) return none;
  const DECK = 1.13, RING = 1.045, TOP = 0.03, FLOOR = -0.2, DOWN = Math.PI / 2 - 0.001, PITCH = 0.36, F = 1 / Math.tan(0.227), ARM = { x: 1.24, z: -0.56, len: 1.22 };
  const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;

  /* ---------- camera (matrices are column major) ---------- */
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  function camera(pitch, yaw, dist, sx, sy) {
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sn = Math.sin(yaw), back = [sn * cp, sp, cy * cp], right = [cy, 0, -sn], up = [-sn * sp, cp, -cy * sp], eye = back.map((v) => v * dist), dot = (a) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]);
    const view = [right[0], up[0], back[0], 0, right[1], up[1], back[1], 0, right[2], up[2], back[2], 0, dot(right), dot(up), dot(back), 1], n = 0.5, z = 60;
    return { vp: mul([(F * H) / W, 0, 0, 0, 0, F, 0, 0, -sx, -sy, (z + n) / (n - z), -1, 0, 0, (2 * z * n) / (n - z), 0], view), eye, right, up, back };
  }

  /* ---------- programs ---------- */
  function program(vs, fs) {
    const p = gl.createProgram(), u = {};
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, "#version 300 es\nprecision highp float;\n" + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
    gl.linkProgram(p); for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name.replace("[0]", ""); u[n] = gl.getUniformLocation(p, n); } return { p, u };
  }
  // light over an empty part of the canvas needs its own opacity: a graphics card drops any color brighter than its alpha
  const dots = program(`
    layout(location=0) in vec3 aPos; layout(location=1) in vec4 aInk;
    uniform mat4 uVP; uniform float uSize, uTime, uStir, uGain, uDist; out vec3 vInk;
    void main() {
      float s = fract(float(gl_VertexID) * .6180339);
      vec4 c = uVP * vec4(aPos + .004 * sin(uTime * vec3(1.1, 1.3, .9) + s * 40.), 1.);
      gl_Position = c; gl_PointSize = max(3., uSize * (.45 + aInk.a * 1.5) * uDist / c.w);
      // while the dots are in flight their colors split, like a bad signal
      vInk = mix(aInk.rgb, s < .5 ? vec3(1., .17, .82) : vec3(.17, .91, 1.), uStir * .5) * mix(.55, .98, clamp(.5 + (uDist - c.w) / 2.2, 0., 1.)) * uGain;
    }`, `
    in vec3 vInk; out vec4 o;
    void main() { float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard; float core = smoothstep(.56, .26, d); vec3 c = min(vInk * (core + .22 * (1. - d) * (1. - d)), 1.); o = vec4(c, max(c.r, max(c.g, c.b))); }`);
  // everything solid: the platter (-1), the arm's foot (-3), the arm (-2), its lit tip (-4) and the letters (0 and up)
  const solid = program(`
    layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in float aId;
    uniform mat4 uVP; uniform vec4 uL[16]; uniform float uRing, uEm, uArm; out vec3 vN, vP; out float vF;
    void main() {
      vec3 p = aPos, n = aNrm; vF = 0.;
      if (aId >= 0.) {
        vec4 l = uL[int(aId)]; float c = cos(l.z), s = sin(l.z);
        p.x -= l.w * .5; p = vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s); n = vec3(n.x * c + n.z * s, n.y, n.z * c - n.x * s);
        p *= uEm; c = cos(l.x); s = sin(l.x);
        p = vec3(p.x * c + p.z * s, p.y + l.y, p.z * c - p.x * s) + vec3(s, 0., c) * uRing; n = vec3(n.x * c + n.z * s, n.y, n.z * c - n.x * s);
        vF = aNrm.z > .9 ? 1. : 2.;
      } else if (aId < -1.5) {
        vF = aId < -3.5 ? 4. : 3.;
        if (aId > -2.5 || aId < -3.5) { float c = cos(uArm), s = sin(uArm); p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c); n = vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c); }
        p.x += ${ARM.x}; p.z += ${ARM.z};
      }
      vN = n; vP = p; gl_Position = uVP * vec4(p, 1.);
    }`, `
    in vec3 vN, vP; in float vF; uniform vec3 uLight; uniform float uBeat; out vec4 o;
    void main() {
      vec3 n = normalize(vN), c; float l = max(dot(n, uLight), 0.), e = max(dot(n, normalize(vec3(.8, .25, .2))), 0.);
      if (vF > 3.5) c = vec3(1., .72, .98);
      else if (vF > 2.5) c = mix(vec3(.1,.05,.2), vec3(.86,.78,1.), pow(l, 2.)) + vec3(1.,.17,.82) * pow(e, 3.) * .5;
      else if (vF > 1.5) c = mix(vec3(.42,.05,.62), vec3(1.,.3,.9), l * .6 + n.y * .5);
      else if (vF > .5) c = vec3(1., .9, 1.);
      else if (n.y > .9) { float r = length(vP.xz); c = vec3(.07,.03,.15) + vec3(.5,.2,1.) * (.35 * smoothstep(1.02, 1.0, r) + .8 * smoothstep(1.115, 1.13, r)); }
      else { c = mix(vec3(.03,.012,.07), vec3(.2,.1,.42), pow(l, 1.4)); float b = smoothstep(.016, .004, abs(vP.y + .062)); c = mix(c, vec3(1.,.62,.97) * (1. + uBeat * .4), b); c += vec3(1.,.17,.82) * .55 * exp(-abs(vP.y + .062) * 26.); }
      o = vec4(c, 1.);
    }`);
  const vinyl = program(`
    layout(location=0) in vec2 aPos; uniform mat4 uVP; out vec2 vP;
    void main() { vP = aPos; gl_Position = uVP * vec4(aPos.x, ${TOP}, aPos.y, 1.); }`, `
    in vec2 vP; uniform sampler2D uTex; uniform float uSpin, uSheen, uShape, uBeat; uniform vec4 uHot; out vec4 o;
    void main() {
      float r = length(vP), a = atan(vP.y, vP.x), c = cos(uSpin), s = sin(uSpin); if (r > 1.) discard;
      vec2 q = vec2(vP.x * c + vP.y * s, vP.y * c - vP.x * s); vec3 col = texture(uTex, q * .5 + .5).rgb;
      float ring = smoothstep(.385, .4, r);
      col += ring * (vec3(1.,.2,.85) * .42 * pow(abs(cos(a - uSheen)), 22.) + vec3(.2,.75,1.) * .3 * pow(abs(cos(a - uSheen - 1.2)), 36.));
      // light falling from the shape above, and from the rim
      col += vec3(.45,.14,1.) * (.3 + uBeat * .5) * uShape * exp(-r * r * 3.2) + vec3(1.,.17,.82) * .5 * smoothstep(.93, 1., r);
      float qa = mod(atan(q.y, q.x) - uHot.z, 6.2831853); if (uHot.y > 0. && abs(r - uHot.x) < uHot.y && qa < uHot.w) col = vec3(1.);
      o = vec4(col, 1.);
    }`);
  const floorp = program(`
    layout(location=0) in vec2 aPos; uniform mat4 uVP; out vec2 vP;
    void main() { vP = aPos * 3.4; gl_Position = uVP * vec4(vP.x, ${FLOOR}, vP.y, 1.); }`, `
    in vec2 vP; uniform float uTime, uBeat; out vec4 o;
    float line(float r, float at) { return smoothstep(fwidth(r) * 1.6, 0., abs(r - at)); }
    void main() {
      float r = length(vP), a = atan(vP.y, vP.x), out_ = max(r - 1.1, 0.);
      vec3 c = vec3(1.,.17,.82) * (.62 + uBeat * .5) * exp(-out_ * 6.5) + vec3(.42,.12,1.) * .5 * exp(-out_ * 1.9);
      c += vec3(.8,.4,1.) * .7 * line(r, 1.46) * step(.42, fract(a * 5.73 + uTime * .12));
      c += vec3(.17,.91,1.) * .8 * line(r, 1.8) * step(.8, fract(a * .4775 - uTime * .05)) + vec3(.5,.25,1.) * .3 * line(r, 1.8);
      c += vec3(.5,.25,1.) * .3 * smoothstep(.06, 0., abs(r - 1.63)) * step(.9, fract(a * 19.1 + .5));
      c = min(c * smoothstep(3.3, 1.5, r), 1.); o = vec4(c, max(c.r, max(c.g, c.b)));
    }`);

  /* ---------- geometry ---------- */
  const buffer = (data, how = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, how); return b; };
  const attr = (i, n, type, norm, stride, off) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, norm, stride, off); };
  const quad = gl.createVertexArray(); gl.bindVertexArray(quad); buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])); attr(0, 2, gl.FLOAT, false, 0, 0);

  const mesh = gl.createVertexArray(); let meshCount = 0, letters = [], em = 0;
  function build(font) {
    const v = [], push = (p, n, id) => v.push(...p, ...n, id), tri = (a, b, c, n, id) => { push(a, n, id); push(b, n, id); push(c, n, id); };
    const lathe = (rings, id, cx = 0, cz = 0, seg = 160) => { for (let i = 0; i < seg; i++) { const a = (i / seg) * TAU, b = ((i + 1) / seg) * TAU, A = [Math.cos(a), Math.sin(a)], B = [Math.cos(b), Math.sin(b)]; for (const [r0, y0, r1, y1] of rings) { const flat = y0 === y1, P = (d, r, y) => [cx + d[0] * r, y, cz + d[1] * r], n = (d) => (flat ? [0, 1, 0] : [d[0], 0, d[1]]); for (const [d, r, y] of [[A, r0, y0], [B, r0, y0], [A, r1, y1], [B, r0, y0], [B, r1, y1], [A, r1, y1]]) push(P(d, r, y), n(d), id); } } };
    lathe([[DECK, -0.14, DECK, 0], [0, 0, DECK, 0], [1, 0, 1, TOP]], -1);
    lathe([[0.15, FLOOR, 0.15, -0.05], [0, -0.05, 0.15, -0.05], [0.055, -0.05, 0.055, 0.2], [0, 0.2, 0.055, 0.2]], -3, 0, 0, 40);
    // the arm lies along x, falling a little toward the needle
    const Y = (x) => 0.165 - 0.075 * (x / ARM.len), rod = (x0, x1, r, id) => { for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, b = ((i + 1) / 14) * TAU, q = (x, t) => [x, Y(x) + Math.sin(t) * r, Math.cos(t) * r], n = (t) => [0, Math.sin(t), Math.cos(t)]; for (const [x, t] of [[x0, a], [x1, a], [x0, b], [x1, a], [x1, b], [x0, b]]) push(q(x, t), n(t), id); for (const [x, s] of [[x0, -1], [x1, 1]]) tri([x, Y(x), 0], q(x, a), q(x, b), [s, 0, 0], id); } };
    const block = (x0, x1, y0, y1, w, id) => { const c = [[x0, x1], [y0, y1], [-w, w]]; for (let k = 0; k < 3; k++) for (const s of [0, 1]) { const u = (k + 1) % 3, z = (k + 2) % 3, at = (a, b) => { const p = [0, 0, 0]; p[k] = c[k][s]; p[u] = c[u][a]; p[z] = c[z][b]; return p; }, n = [0, 0, 0]; n[k] = s ? 1 : -1; tri(at(0, 0), at(1, 0), at(0, 1), n, id); tri(at(1, 0), at(1, 1), at(0, 1), n, id); } };
    rod(-0.3, ARM.len - 0.1, 0.014, -2); rod(-0.31, -0.17, 0.052, -2); block(ARM.len - 0.13, ARM.len + 0.03, 0.055, 0.095, 0.036, -2); block(ARM.len + 0.03, ARM.len + 0.042, 0.05, 0.1, 0.038, -4); block(ARM.len - 0.012, ARM.len, TOP, 0.06, 0.006, -4);
    if (font) {
      const D = 0.17; letters = font.letters.map((l) => ({ ch: l.ch, x: l.x, w: l.w, hop: 0, vel: 0, turn: 0, goal: 0, to: 0 }));
      font.letters.forEach((l, id) => {
        for (const [z, n] of [[D, 1], [-D, -1]]) for (const i of l.t) push([l.v[i * 2], l.v[i * 2 + 1], z], [0, 0, n], id);
        for (const [s, n, dir] of l.r) for (let k = 0; k < n; k++) { const i = s + k, j = s + ((k + 1) % n), x0 = l.v[i * 2], y0 = l.v[i * 2 + 1], x1 = l.v[j * 2], y1 = l.v[j * 2 + 1], L = Math.hypot(x1 - x0, y1 - y0) || 1, m = [((y1 - y0) / L) * dir, ((x0 - x1) / L) * dir, 0]; for (const [x, y, z] of [[x0, y0, D], [x1, y1, D], [x0, y0, -D], [x1, y1, D], [x1, y1, -D], [x0, y0, -D]]) push([x, y, z], m, id); }
      });
      em = (2.08 * RING) / font.width; letters.forEach((l) => { l.at = ((l.x + l.w / 2 - font.width / 2) * em) / RING; l.tall = font.cap * em; });
    }
    gl.bindVertexArray(mesh); buffer(new Float32Array(v)); attr(0, 3, gl.FLOAT, false, 28, 0); attr(1, 3, gl.FLOAT, false, 28, 12); attr(2, 1, gl.FLOAT, false, 28, 24); meshCount = v.length / 7;
  }
  const tex = gl.createTexture(); let art = null;
  function press() {
    art = Site.record({ keys: Object.keys(Site.NAMES), size: 960, scale: innerWidth < 900 ? 1.0667 : 2.1334 }); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art.canvas); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const ext = gl.getExtension("EXT_texture_filter_anisotropic"); if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }

  /* P: where each dot is. T: its place in the shape. G: that place, turned and set on the record. */
  const P = new Float32Array(N * 3), V = new Float32Array(N * 3), T = new Float32Array(N * 3), G = new Float32Array(N * 3), ink = new Float32Array(N * 4), out = new Uint8Array(N * 4), lag = new Float32Array(N), glow = new Float32Array(N).fill(1), ga = new Float32Array(N), gr = new Float32Array(N);
  for (let i = 0; i < N; i++) { const s = (i * 0.6180339) % 1; ga[i] = ((i * 0.7548777) % 1) * TAU; gr[i] = 0.42 + 0.55 * s; lag[i] = ((i * 0.5698403) % 1) * 0.26; ink.set([90, 50, 200, 90], i * 4); }
  const swarm = gl.createVertexArray(); gl.bindVertexArray(swarm); const bufP = buffer(P, gl.DYNAMIC_DRAW); attr(0, 3, gl.FLOAT, false, 0, 0); const bufC = buffer(out, gl.DYNAMIC_DRAW); attr(1, 4, gl.UNSIGNED_BYTE, true, 0, 0);

  const SINK = 0.3; let W = 1, H = 1, dpr = 1, form = null, name = "", age = 9, tint = 0, yaw = 0, t = 0, last = 0, raf = 0, cam = null, hold = 0;
  const view = { x: 0, y: 0, r: 100 }, to = { ...view }, goal = {}, state = {}, deck = { spin: 0, vel: 0, tilt: 0, tiltTo: 0, arm: 0.93, sink: false, drag: false, hot: null, shape: 0 };
  const ptr = { x: 0, y: 0, on: false, free: false, hit: 0, lx: 0, ly: 0, px: 0, pt: 0, dx: 0, dy: 0 }, scenes = $$(".scene"), seen = new Set(), menu = $(".top"), giant = $(".giant"); let now = null;
  const api = { show, set, light, kick, refresh, state: goal, playing: !calm, deck, get name() { return name; }, get age() { return age; } };

  /* ---------- where the record stands, in pixels ---------- */
  function place() {
    if (deck.sink) { to.x = W / 2; to.y = H * 0.52; to.r = Math.min(W, H) * 0.36; return; }
    const at = api.at, hero = now && now.classList.contains("hero"), free = hero && !$(".r", now);
    if (W > 900) {
      if (free) { to.r = Math.min(W * 0.25, H * 0.41); to.x = W * 0.645; to.y = H * 0.685; return; }
      const room = W - (W > 1200 ? 632 : 464); // what the text column leaves over; the tonearm reaches 1.23 radii out
      to.r = hero ? Math.min(W * 0.216, H * 0.37) : Math.min(W * 0.235, H * 0.39, room / 2.23); to.x = hero ? W * 0.51 : at === "left" ? Math.min(W * 0.275, room - to.r * 1.23) : W * 0.71; to.y = H * 0.695; return; }
    // phone: stand between the menu and the text, and shrink as the text scrolls up
    const box = now && now.firstElementChild, first = box && [...box.children].find((el) => !el.classList.contains("vh")), roof = Math.max(0, menu.getBoundingClientRect().bottom), base = first ? clamp(box.getBoundingClientRect().top + first.offsetTop, roof + 130, H * 0.56) : H * 0.5;
    to.r = Math.min(W * 0.4, (base - roof) * 0.415); to.x = W / 2; to.y = base - to.r * 0.62;
  }
  function size() { W = innerWidth; H = canvas.clientHeight || innerHeight; dpr = Math.min(devicePixelRatio || 1, 2); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); place(); if (calm) Object.assign(view, to); wake(); }

  /* ---------- changing shape ---------- */
  function measure(f) {
    const q = f.p.slice(); if (f.live) f.live(1, q, {}); const c = Math.cos(f.roll || 0), s = Math.sin(f.roll || 0), ys = [], rs = [];
    for (let i = 0; i < f.used; i += 5) { const x = q[i * 3], y = q[i * 3 + 1]; ys.push(x * s + y * c); rs.push(Math.hypot(x * c - y * s, q[i * 3 + 2])); }
    ys.sort((a, b) => a - b); rs.sort((a, b) => a - b); const pick = (a, k) => a[Math.floor((a.length - 1) * k)], lo = pick(ys, 0.005), z = Math.min((f.tall || 1.62) / (pick(ys, 0.995) - lo), (f.wide || 1.14) / pick(rs, 0.985)); return { z, base: TOP + 0.05 + (f.float || 0) - lo * z };
  }
  function show(k, at) {
    if (at) api.at = at; place(); if (k === name) return wake();
    name = k; form = Forms.get(k); form.fit = form.fit || measure(form); T.set(form.p); glow.fill(1); age = Math.min(age, 0); tint = 2.4; if (form.live) form.live(t, T, state); if (deck.shape > 0.1) deck.vel += 7;
    if (calm) settle(); wake();
  }
  function stand() {
    const cr = Math.cos(form.roll || 0), sr = Math.sin(form.roll || 0), cy = Math.cos(yaw), sy = Math.sin(yaw), { z: Z, base } = form.fit, b = base + (form.lift ? form.lift(t) * Z : 0);
    for (let j = 0; j < N * 3; j += 3) { const x = T[j] * cr - T[j + 1] * sr, z = T[j + 2]; G[j] = (x * cy + z * sy) * Z; G[j + 1] = (T[j] * sr + T[j + 1] * cr) * Z + b; G[j + 2] = (z * cy - x * sy) * Z; }
  }
  function settle() { for (const k in goal) state[k] = goal[k]; yaw = (form.yaw || 0) + (form.spin ? -0.5 : 0); if (form.live) form.live(2, T, state); stand(); P.set(G); V.fill(0); Object.assign(view, to); deck.tilt = 0; deck.shape = 1; age = 9; paint(1); }
  function set(v) { Object.assign(goal, v); if (calm && form) settle(); wake(); }
  // light(from, to, from, to...) keeps those dots bright and turns the rest down; light() brings all of them back
  function light(...r) { for (let i = 0; i < N; i++) { glow[i] = r.length ? 0.14 : 1; for (let k = 0; k < r.length; k += 2) if (i >= r[k] && i < r[k + 1]) glow[i] = 1; } tint = 1.4; if (calm) paint(1); wake(); }
  function kick(v = 1) { state.beat = v; if (!calm) for (let j = 1; j < N * 3; j += 9) V[j] += (0.3 + P[j]) * v * 0.9; wake(); }
  function paint(k) { const c = form.c; for (let i = 0, j = 0; i < N; i++, j += 4) { const g = glow[i]; ink[j] += (c[j] * g - ink[j]) * k; ink[j + 1] += (c[j + 1] * g - ink[j + 1]) * k; ink[j + 2] += (c[j + 2] * g - ink[j + 2]) * k; ink[j + 3] += (c[j + 3] - ink[j + 3]) * k; } out.set(ink); gl.bindBuffer(gl.ARRAY_BUFFER, bufC); gl.bufferSubData(gl.ARRAY_BUFFER, 0, out); }

  /* ---------- the pointer as a ray into the scene ---------- */
  const ray = (x, y) => { const a = ((x - view.x) * 2) / H / F, b = ((view.y - y) * 2) / H / F, d = [0, 1, 2].map((i) => cam.right[i] * a + cam.up[i] * b - cam.back[i]), l = Math.hypot(...d); return d.map((v) => v / l); };
  const project = (x, y, z) => { const v = cam.vp, w = v[3] * x + v[7] * y + v[11] * z + v[15]; return [((v[0] * x + v[4] * y + v[8] * z + v[12]) / w * 0.5 + 0.5) * W, (0.5 - (v[1] * x + v[5] * y + v[9] * z + v[13]) / w * 0.5) * H]; };
  function under(x, y) {
    if (!cam) return {};
    for (let i = 0; i < letters.length; i++) { const l = letters[i], q = project(Math.sin(l.at) * RING, l.tall / 2, Math.cos(l.at) * RING), a = project(Math.sin(l.at) * RING, 0, Math.cos(l.at) * RING); if (Math.abs(x - q[0]) < Math.max((l.w * em * view.r) / DECK * 0.55 * Math.cos(l.at) + 5, 9) && Math.abs(y - q[1]) < (a[1] - q[1]) * 1.15 + 4) return { letter: i }; }
    const d = ray(x, y); if (d[1] >= 0) return {}; const k = (TOP - cam.eye[1]) / d[1], wx = cam.eye[0] + d[0] * k, wz = cam.eye[2] + d[2] * k, r = Math.hypot(wx, wz); return r <= 1 ? { r, a: Math.atan2(wz, wx) } : {};
  }

  /* ---------- one step of the swarm ---------- */
  function step(dt) {
    let ox = 0, oy = 0, oz = 0, dx = 0, dy = 0, dz = 1, push = 0; const reach = ptr.hit > 0.05 ? 0.62 : 0.22;
    if (ptr.on && cam && !deck.drag) { [ox, oy, oz] = cam.eye; [dx, dy, dz] = ray(ptr.x, ptr.y); push = 22 + ptr.hit * 130; }
    const r2 = reach * reach, flying = age < 1.7, all = deck.sink;
    for (let i = 0, j = 0; i < N; i++, j += 3) {
      const x = P[j], y = P[j + 1], z = P[j + 2]; let k = 1, gx = G[j], gy = G[j + 1], gz = G[j + 2];
      if (all || (flying && age - lag[i] < SINK)) { const a = ga[i] + deck.spin; gx = Math.cos(a) * gr[i]; gy = TOP + 0.012; gz = Math.sin(a) * gr[i]; k = 0.9; }
      else if (flying) k = smooth((age - lag[i] - SINK) / 0.7);
      let ax = (gx - x) * 72 * k, ay = (gy - y) * 72 * k, az = (gz - z) * 72 * k;
      if (k < 0.98) { const f = (1 - k) * 4; ax += (Math.sin(y * 2.3 + t * 1.3) + Math.cos(z * 1.9 - t)) * f - z * f * 0.8; ay += (1 + Math.cos(x * 2.4 + t * 0.8)) * f; az += (Math.sin(x * 2 - t * 1.1) + Math.cos(y * 1.8 + t)) * f + x * f * 0.8; }
      if (push) { const wx = x - ox, wy = y - oy, wz = z - oz, d = wx * dx + wy * dy + wz * dz, ex = wx - dx * d, ey = wy - dy * d, ez = wz - dz * d, q = ex * ex + ey * ey + ez * ez; if (q < r2 && y > TOP + 0.04) { const l = Math.sqrt(q) + 1e-4, f = (push * (1 - l / reach)) / l; ax += ex * f; ay += ey * f; az += ez * f; } }
      const g = Math.exp(-dt * (3 + 8.4 * k)); P[j] = x + (V[j] = (V[j] + ax * dt) * g) * dt; P[j + 1] = Math.max(TOP + 0.01, y + (V[j + 1] = (V[j + 1] + ay * dt) * g) * dt); P[j + 2] = z + (V[j + 2] = (V[j + 2] + az * dt) * g) * dt;
    }
  }

  function draw() {
    const k = smooth(deck.tilt), look = calm ? 0 : 1 - k, dist = (DECK * H * F) / 2 / view.r, up = 1 - k, beat = Math.min(state.beat || 0, 1.2), L = [ptr.lx * 0.9 - 0.4, 0.5 + ptr.ly * 0.3, 0.74], m = Math.hypot(...L), lamp = L.map((v) => v / m);
    cam = camera(mix(PITCH - ptr.ly * 0.05 * look, DOWN, k), ptr.lx * 0.09 * look, dist, (view.x / W) * 2 - 1, 1 - (view.y / H) * 2);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(floorp.p); gl.uniformMatrix4fv(floorp.u.uVP, false, cam.vp); gl.uniform1f(floorp.u.uTime, t); gl.uniform1f(floorp.u.uBeat, beat); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    // the needle's angle comes from the radius it should sit on; it swings clear while the record rolls
    const far = Math.hypot(ARM.x, ARM.z), rad = deck.arm, th = Math.acos(clamp((ARM.len ** 2 + far ** 2 - rad ** 2) / (2 * ARM.len * far), -1, 1)) + k * 0.75;
    gl.useProgram(solid.p); gl.uniformMatrix4fv(solid.u.uVP, false, cam.vp); gl.uniform3fv(solid.u.uLight, lamp); gl.uniform1f(solid.u.uRing, RING); gl.uniform1f(solid.u.uEm, em * Math.max(up, 0.001)); gl.uniform1f(solid.u.uArm, Math.atan2(-ARM.z, -ARM.x) - th); gl.uniform1f(solid.u.uBeat, beat);
    const data = new Float32Array(64); letters.forEach((l, i) => data.set([l.at, l.hop - (1 - up) * 0.05, l.turn, l.w], i * 4)); gl.uniform4fv(solid.u.uL, data); gl.bindVertexArray(mesh); gl.drawArrays(gl.TRIANGLES, 0, meshCount);
    const g = deck.hot, st = g ? TAU / g.n : 0; gl.useProgram(vinyl.p); gl.uniformMatrix4fv(vinyl.u.uVP, false, cam.vp); gl.uniform1f(vinyl.u.uSpin, deck.spin); gl.uniform1f(vinyl.u.uSheen, 2.5 + ptr.lx * 0.5); gl.uniform1f(vinyl.u.uShape, deck.shape); gl.uniform1f(vinyl.u.uBeat, beat); gl.uniform4f(vinyl.u.uHot, g ? g.r / 480 : 0, g ? 0.0062 : 0, g ? g.start + g.i * st : 0, st);
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const px = (view.r / DECK) * form.fit.z; gl.enable(gl.BLEND); gl.depthMask(false); gl.useProgram(dots.p); const u = dots.u; gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform1f(u.uDist, dist); gl.uniform1f(u.uGain, clamp(px / 200, 0.7, 1)); gl.uniform1f(u.uSize, clamp(px * 0.0112, 1.6, 4) * dpr * 2.3); gl.uniform1f(u.uTime, t); gl.uniform1f(u.uStir, calm ? 0 : clamp(1.4 - age, 0, 1));
    gl.bindBuffer(gl.ARRAY_BUFFER, bufP); gl.bufferSubData(gl.ARRAY_BUFFER, 0, P); gl.bindVertexArray(swarm); gl.drawArrays(gl.POINTS, 0, N);
  }

  function frame(ts) {
    raf = 0; if (!form) return; const real = clamp((ts - last) / 1000, 0.001, 0.12); last = ts; if (calm) return draw();
    if (api.playing) t += real; if (hold > 0) { hold -= real; if (hold <= 0) deck.tiltTo = 0; } else if (deck.tilt < 0.45 || age > 0) age += real;
    const n = Math.ceil(real / 0.034), dt = real / n;
    for (const k in goal) state[k] = (state[k] || 0) + (goal[k] - (state[k] || 0)) * ease(real, 3.2); if (state.beat) state.beat *= Math.exp(-real * 5);
    // the record: it plays, it can be dragged, and it turns as it rolls across the page
    if (deck.drag) deck.vel *= Math.exp(-real * 7); else { const play = api.playing && !deck.hot ? 0.5 : 0; deck.vel += (play - deck.vel) * ease(real, deck.hot ? 5 : 2); deck.spin += deck.vel * real; }
    if (deck.tilt !== deck.tiltTo) { const d = real / (deck.tiltTo ? 0.55 : 0.95); deck.tilt = deck.tiltTo ? Math.min(1, deck.tilt + d) : Math.max(0, deck.tilt - d); }
    const wasX = view.x, slow = deck.tilt > 0.02 ? 4.2 : 3.6; if (hold <= 0) for (const k of ["x", "y", "r"]) view[k] += (to[k] - view[k]) * ease(real, slow); deck.spin -= ((view.x - wasX) / view.r) * 0.9;
    const seek = deck.hot ? clamp(deck.hot.r / 480, 0.42, 0.95) : mix(0.93, 0.44, clamp(scrollY / Math.max(1, root.scrollHeight - innerHeight), 0, 1)); deck.arm += (seek - deck.arm) * ease(real, 6); deck.shape += ((deck.sink || deck.tilt > 0.3 ? 0 : 1) - deck.shape) * ease(real, 4);
    if (form.spin) { if (api.playing && !deck.drag) yaw += form.spin * real; } else { const home = (form.yaw || 0) + (api.playing ? Math.sin(t * 0.55) * (form.sway || 0) : 0); yaw += ((((home - yaw) % TAU) + TAU * 1.5) % TAU - Math.PI) * (deck.drag ? 0 : ease(real, 2.6)); }
    if (form.live) form.live(t, T, state); stand(); for (let i = 0; i < n; i++) step(dt); if (tint > 0) { tint -= real; if (age > SINK * 0.6) paint(ease(real, 4.6)); }
    for (const l of letters) { l.vel += ((l.goal - l.hop) * 190 - l.vel * 15) * dt; l.hop += l.vel * dt; l.turn += (l.to - l.turn) * ease(real, 6); }
    const mx = ptr.on ? clamp((ptr.x - view.x) / (W * 0.42), -1, 1) : 0, my = ptr.on ? clamp((H * 0.45 - ptr.y) / (H * 0.5), -1, 1) : 0; ptr.lx += (mx - ptr.lx) * ease(real, 4); ptr.ly += (my - ptr.ly) * ease(real, 4); ptr.hit *= Math.exp(-real * 4.5);
    draw(); if ((seen.size || deck.sink) && !document.hidden) wake();
  }
  function wake() { if (!raf) { if (performance.now() - last > 200) last = performance.now() - 16; raf = requestAnimationFrame(frame); } }

  /* ---------- scenes: the one across the middle of the screen decides ---------- */
  function refresh() {
    const mid = innerHeight * 0.5, s = scenes.find((el) => { const b = el.getBoundingClientRect(); return b.top <= mid && b.bottom > mid; }); if (!s) { place(); return; }
    const fresh = s !== now; if (fresh) { if (now) now.classList.remove("on"); s.classList.add("on"); now = s; root.dataset.words = s.dataset.at === "left" ? "right" : "left"; if (giant) { const w = s.dataset.word; if (w && w !== giant.textContent) { giant.textContent = w; giant.style.setProperty("--w", s.dataset.wide); } giant.classList.toggle("lit", !!w); } }
    if (!deck.sink) show(s.dataset.form, s.dataset.at); if (fresh) document.dispatchEvent(new CustomEvent("scene", { detail: s }));
  }
  const eye = new IntersectionObserver((es) => { es.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target))); root.classList.toggle("indoors", !seen.size); if (seen.size) wake(); }, { rootMargin: "64px" }); scenes.forEach((s) => eye.observe(s));
  addEventListener("scroll", refresh, { passive: true }); addEventListener("resize", () => { size(); refresh(); }); document.addEventListener("visibilitychange", wake);
  // a scene taller than the screen scrolls to its end before it sticks
  const tall = new ResizeObserver((es) => es.forEach(({ target: el }) => { el.style.top = Math.min(0, innerHeight - el.offsetHeight) + "px"; })); scenes.forEach((s) => tall.observe(s.firstElementChild));

  /* ---------- hands on the record: drag to scratch, point at a groove to read its name ---------- */
  const open = (e) => !e.target.closest || !e.target.closest("a, button, input, label, dialog, .slab, .rail, .top, .foot, p, h1, h2, dl, .ask");
  addEventListener("pointermove", (e) => {
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = !calm && e.pointerType !== "touch"; if (!seen.size) return;
    if (deck.drag) { const d = -(e.clientX - ptr.px) / view.r, dt = Math.max((e.timeStamp - ptr.pt) / 1000, 0.004); deck.spin += d; yaw -= d; deck.vel = clamp(d / dt, -24, 24); ptr.px = e.clientX; ptr.pt = e.timeStamp; Site.scratch(Math.abs(deck.vel) * 57); return wake(); }
    const u = open(e) ? under(ptr.x, ptr.y) : {}; deck.hot = null; letters.forEach((l, i) => { l.goal = u.letter === i ? 0.11 : u.letter !== undefined && Math.abs(u.letter - i) === 1 ? 0.035 : 0; });
    if (u.r !== undefined && art && deck.tilt < 0.1) { const g = art.at(u.r * 480, u.a - deck.spin); if (g) deck.hot = g; say(g ? `${Site.NAMES[g.file.key]}: ${g.file.path.split("/").slice(-2).join("/")}` : "Drag to spin"); } else if (open(e)) say(now && now.dataset.hint && Math.hypot(ptr.x - view.x, ptr.y - view.y + view.r * 0.85) < view.r * 0.6 ? now.dataset.hint : "");
    if (calm) draw(); wake();
  }, { passive: true });
  addEventListener("pointerdown", (e) => {
    if (e.button || !open(e) || !seen.size) return; ptr.x = ptr.dx = ptr.px = e.clientX; ptr.y = ptr.dy = e.clientY; ptr.pt = e.timeStamp; const u = under(ptr.x, ptr.y);
    if (u.letter !== undefined) { const l = letters[u.letter]; l.vel += 1.5; if (!calm) l.to += TAU; } else if (u.r !== undefined) { deck.drag = deck.hot || true; deck.hot = null; root.classList.add("grab"); say(""); } else if (!calm) { ptr.on = true; ptr.hit = 1; }
    wake();
  });
  const release = (e) => {
    const g = deck.drag; if (e.pointerType === "touch") ptr.on = false; if (!g) return; deck.drag = false; root.classList.remove("grab"); Site.scratch(0); wake();
    if (e.type === "pointerup" && g !== true && Math.hypot(e.clientX - ptr.dx, e.clientY - ptr.dy) < 5 && document.dispatchEvent(new CustomEvent("groove", { detail: g.file, cancelable: true }))) Site.go(`projects.html#${g.file.key}:${encodeURIComponent(g.file.path)}`);
  };
  addEventListener("pointerup", release); addEventListener("pointercancel", release); root.addEventListener("pointerleave", () => { ptr.on = false; deck.hot = null; });

  /* ---------- from page to page: the dots sink into the grooves, the record lies flat and rolls on ---------- */
  const KEY = "record"; if (!calm) Site.pausers.push((v) => { api.playing = v; wake(); });
  Site.beforeLeave = () => new Promise((done) => { if (calm) return done(); deck.sink = true; deck.hot = null; deck.tiltTo = 1; deck.vel += 6; root.classList.add("leaving"); place(); wake(); setTimeout(() => { try { sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), spin: wrap(deck.spin), vel: deck.vel, x: view.x / W, y: view.y / H, r: view.r / H })); } catch { /* storage blocked: the next page starts from the middle */ } done(); }, 700); });
  function arrive() {
    let v = null; try { v = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); } catch { /* same */ } if (v && Date.now() - v.at > 9000) v = null;
    deck.sink = false; root.classList.remove("leaving"); if (calm) return; Object.assign(view, v ? { x: v.x * W, y: v.y * H, r: v.r * H } : { x: W / 2, y: H * 0.52, r: Math.min(W, H) * 0.36 });
    deck.spin = v ? v.spin : 0; deck.vel = v ? v.vel : 3; deck.tilt = deck.tiltTo = 1; deck.shape = 0; hold = v ? 0.12 : 0.35; age = 0; name = ""; for (let i = 0; i < N; i++) { const a = ga[i] + deck.spin; P[i * 3] = Math.cos(a) * gr[i]; P[i * 3 + 1] = TOP + 0.012; P[i * 3 + 2] = Math.sin(a) * gr[i]; } V.fill(0);
  }
  addEventListener("pageshow", (e) => { if (e.persisted) { arrive(); size(); now = null; refresh(); } });

  /* ---------- go ---------- */
  build(null); press(); size(); arrive(); root.classList.add("live"); refresh();
  Site.type.then((own) => { press(); wake(); return fetch(`assets/letters${own ? "-flaviotte" : ""}.json`); }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status)))).then((f) => { build(f); wake(); }).catch(() => { /* the record plays without its name */ });
  return api;
})();
