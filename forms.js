/* The shapes that stand on the record. Each one places the same 20,000 dots:
   one for every target microbe in the MapmyGenome pipeline.
   live(t, T, s) moves the parts that never sit still; s holds what the page has switched on. */
window.Forms = (() => {
  "use strict";
  const N = 20000, { sin, cos, sqrt, abs, floor, min, max, exp, PI } = Math, TAU = PI * 2;
  const INK = { violet: [146, 70, 255], orchid: [198, 120, 255], pink: [255, 43, 208], cyan: [43, 231, 255], hot: [255, 190, 250], white: [246, 232, 255], dim: [74, 38, 158] };
  const mix = (a, b, t) => a + (b - a) * t, soft = (t) => { t = max(0, min(1, t)); return t * t * (3 - 2 * t); };
  // a small repeatable random, so a shape looks the same on every visit
  let seed = 1; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, J = (s) => (R() - 0.5) * s;

  function build(draw) {
    seed = 9176; const p = new Float32Array(N * 3), c = new Uint8Array(N * 4); let i = 0, o = [0, 0, 0], ry = 0;
    const b = {
      get i() { return i; }, get left() { return N - i; },
      // everything after move() is drawn around that point, turned by a
      move(x = 0, y = 0, z = 0, a = 0) { o = [x, y, z]; ry = a; },
      dot(x, y, z, ink, s = 1) {
        if (i >= N) return; const k = INK[ink];
        p[i * 3] = o[0] + x * cos(ry) + z * sin(ry); p[i * 3 + 1] = o[1] + y; p[i * 3 + 2] = o[2] + z * cos(ry) - x * sin(ry);
        c[i * 4] = k[0]; c[i * 4 + 1] = k[1]; c[i * 4 + 2] = k[2]; c[i * 4 + 3] = min(255, s * 100); i++;
      },
      path(n, f, ink, s, j = 0.012) { for (let k = 0; k < n; k++) { const q = f((k + R()) / n); b.dot(q[0] + J(j), q[1] + J(j), q[2] + J(j), ink, s); } },
      line(n, u, v, ink, s, j) { b.path(n, (t) => [mix(u[0], v[0], t), mix(u[1], v[1], t), mix(u[2], v[2], t)], ink, s, j); },
      ring(n, r, ink, s, axis = "y", at = 0, j) { b.path(n, (t) => { const a = t * TAU, x = cos(a) * r, y = sin(a) * r; return axis === "y" ? [x, at, y] : axis === "z" ? [x, y, at] : [at, x, y]; }, ink, s, j); },
      ball(n, r, ink, s, [x, y, z] = [0, 0, 0]) { for (let k = 0; k < n; k++) { const h = 1 - 2 * (k + 0.5) / n, a = k * 2.39996, q = sqrt(1 - h * h) * r; b.dot(x + cos(a) * q, y + h * r, z + sin(a) * q, ink, s); } },
      // a box as a hologram: bright edges, thin faces
      box(n, w, h, d, ink, s, [x, y, z] = [0, 0, 0], faces = 0.3) {
        const e = floor(n * (1 - faces)), L = 4 * (w + h + d);
        for (let k = 0; k < e; k++) {
          let q = R() * L; const sx = R() < 0.5 ? -1 : 1, sy = R() < 0.5 ? -1 : 1;
          const v = q < 4 * w ? [q / (4 * w) * w - w / 2, sx * h / 2, sy * d / 2] : (q -= 4 * w) < 4 * h ? [sx * w / 2, q / (4 * h) * h - h / 2, sy * d / 2] : [sx * w / 2, sy * h / 2, (q - 4 * h) / (4 * d) * d - d / 2];
          b.dot(x + v[0] + J(0.008), y + v[1] + J(0.008), z + v[2] + J(0.008), ink, s);
        }
        for (let k = e; k < n; k++) { const f = floor(R() * 3), g = R() < 0.5 ? -0.5 : 0.5, v = [R() - 0.5, R() - 0.5, R() - 0.5]; v[f] = g; b.dot(x + v[0] * w, y + v[1] * h, z + v[2] * d, ink, s * 0.6); }
      },
    };
    const more = draw(b) || {}, used = i; b.move();
    while (i < N) { const h = J(2), a = R() * TAU, r = mix(1.25, 2.4, R()), q = sqrt(1 - h * h) * r; b.dot(cos(a) * q, h * r * 0.7, sin(a) * q, "dim", 0.5); }
    return { p, c, used, ...more };
  }
  const set = (T, i, x, y, z) => { T[i * 3] = x; T[i * 3 + 1] = y; T[i * 3 + 2] = z; };
  // dots that travel along a set of curves
  const runners = (b, n, curves, ink, s, speed = 0.3) => {
    const from = b.i, w = []; for (let k = 0; k < n; k++) { const c = floor(R() * curves.length); w.push([curves[c], floor(R() * 5) / 5 + J(0.09), speed * (0.8 + (c % 5) * 0.1)]); b.dot(0, 0, 0, typeof ink === "string" ? ink : ink[c % ink.length], s); }
    return (t, T) => { for (let k = 0; k < n; k++) { const [f, u, v] = w[k], q = f((((u + t * v) % 1) + 1) % 1); set(T, from + k, q[0], q[1], q[2]); } };
  };
  const seg = (u, v) => (t) => [mix(u[0], v[0], t), mix(u[1], v[1], t), mix(u[2], v[2], t)];

  /* dots 0-799: microbes with an article. 800-4,999: processed so far. The rest are still targets. */
  const microbe = () => build((b) => {
    b.path(800, (t) => { const a = t * TAU; return [cos(a) * 0.62 + cos(a * 5) * 0.1, sin(a * 3) * 0.17, sin(a) * 0.16 + sin(a * 4) * 0.1]; }, "pink", 1.9, 0.03);
    while (b.i < 5000) { const x = J(1.9), y = J(0.72), z = J(0.72), q = max(0, abs(x) - 0.62); if (q * q + y * y + z * z < 0.115) b.dot(x, y, z, "cyan", 0.9); }
    const skin = (u, a) => { const x = u * 1.06, q = max(0, abs(x) - 0.62), r = sqrt(max(0, 0.194 - q * q)) * (1 + 0.025 * sin(x * 22) * cos(a * 5)); return [x, cos(a) * r, sin(a) * r]; };
    for (let k = 0; k < 11400; k++) { const q = skin(1 - 2 * R(), R() * TAU); b.dot(...q, k % 6 ? "violet" : "orchid", 0.9); }
    for (let h = 0; h < 80; h++) { const [x, y, z] = skin(J(1.9), R() * TAU), l = sqrt(y * y + z * z) || 1, d = 0.1 + R() * 0.12; for (let k = 0; k < 20; k++) { const u = k / 20; b.dot(x + u * J(0.02), y + (y / l) * u * d, z + (z / l) * u * d, "orchid", 0.8); } }
    const from = b.i, tails = 5, each = floor(b.left / tails); for (let k = 0; k < tails * each; k++) b.dot(-1, 0, 0, k % 3 ? "violet" : "orchid", 0.9);
    return { roll: 0.42, yaw: 2.75, sway: 0.4, live(t, T) { for (let h = 0; h < tails; h++) { const a = h * 1.257; for (let k = 0; k < each; k++) { const u = k / each, w = sin(u * 9 - t * 4.2 + h * 1.7) * 0.15 * u; set(T, from + h * each + k, -1.02 - u * 0.5, cos(a) * (0.12 + u * 0.2) + w, sin(a) * (0.12 + u * 0.2) + cos(u * 7 - t * 3.6 + h) * 0.12 * u); } } } };
  });

  const helix = () => build((b) => {
    const at = (t, s) => { const a = t * 14 + s * PI; return [cos(a) * 0.46, t * 2.3 - 1.15, sin(a) * 0.46]; };
    b.path(5200, (t) => at(t, 0), "violet", 1, 0.07); b.path(5200, (t) => at(t, 1), "pink", 1, 0.07);
    for (let k = 0; k < 30; k++) { const t = (k + 0.5) / 30, u = at(t, 0), v = at(t, 1), m = [0, u[1], 0], q = k % 3; b.line(150, u, m, q ? "cyan" : "hot", 0.9, 0.02); b.line(150, m, v, q ? "orchid" : "white", 0.9, 0.02); }
    return { roll: -0.3, spin: 0.5 };
  });

  const robot = () => build((b) => {
    b.box(3400, 0.86, 0.56, 0.56, "violet", 1, [0, 0.62, 0]); b.box(4300, 1.0, 0.72, 0.6, "orchid", 0.9, [0, -0.14, 0]);
    for (const x of [-0.2, 0.2]) { b.move(x, 0.64, 0.29); b.ring(500, 0.11, "cyan", 1.4, "z"); b.ball(260, 0.045, "white", 1.2); } b.move();
    b.line(300, [-0.16, 0.45, 0.29], [0.16, 0.45, 0.29], "cyan", 1.2); b.line(260, [0, 0.9, 0], [0, 1.12, 0], "orchid", 1); b.ball(260, 0.055, "hot", 1.4, [0, 1.17, 0]);
    for (let k = 0; k < 3; k++) b.line(260, [-0.28, -0.02 - k * 0.13, 0.31], [0.28 - k * 0.12, -0.02 - k * 0.13, 0.31], ["pink", "hot", "cyan"][k], 1.1);
    for (const x of [-0.42, 0.42]) { b.box(1250, 0.26, 0.3, 0.86, "pink", 0.9, [x, -0.72, 0]); for (const z of [-0.26, 0, 0.26]) { b.move(0, -0.72, z); b.ring(210, 0.11, "white", 1, "x", x + (x > 0 ? 0.14 : -0.14)); } b.move(); }
    // the right arm waves
    const from = b.i, n = 1500; for (let k = 0; k < n; k++) b.dot(0, 0, 0, k % 4 ? "violet" : "cyan", 1);
    b.line(700, [-0.52, 0.1, 0], [-0.82, -0.2, 0.12], "violet", 1, 0.07); b.line(500, [-0.82, -0.2, 0.12], [-0.7, -0.46, 0.34], "violet", 1, 0.06); b.move(-0.68, -0.5, 0.38); b.ring(280, 0.09, "cyan", 1.2, "x"); b.move();
    return { sway: 0.55, live(t, T) { const w = 0.35 * sin(t * 3); for (let k = 0; k < n; k++) { const u = k / n, j = sin(k * 91.7) * 0.03, q = cos(k * 47.3) * 0.03, a = u < 0.5 ? 0.5 : 1.35 + w, L = u < 0.5 ? u * 0.72 : (u - 0.5) * 0.9; const ex = 0.52 + 0.36 * cos(0.5), ey = 0.1 + 0.36 * sin(0.5); set(T, from + k, (u < 0.5 ? 0.52 : ex) + cos(a) * L + j, (u < 0.5 ? 0.1 : ey) + sin(a) * L + q, j); } } };
  });

  const ball = () => build((b) => {
    const r = 0.92; b.ball(12200, r, "violet", 0.8); b.ring(1700, r, "hot", 1.2, "y"); b.ring(1700, r, "hot", 1.2, "z");
    for (const s of [-1, 1]) b.path(1700, (t) => { const a = t * TAU, x = s * (0.5 + 0.12 * cos(2 * a)), q = sqrt(r * r - x * x); return [x, cos(a) * q, sin(a) * q]; }, "pink", 1.2);
    return { spin: 0.9, roll: 0.3, lift: (t) => abs(sin(t * 2.3)) * 0.42 };
  });

  /* the sound coming off the record: rings of level bars */
  const disc = () => build((b) => {
    const from = b.i, rows = [[1.06, 72], [0.74, 48], [0.42, 28]], bars = []; rows.forEach(([r, n], l) => { for (let h = 0; h < n; h++) bars.push([(h / n) * TAU, r, l]); });
    const each = floor(19400 / bars.length); bars.forEach(([, , l]) => { for (let k = 0; k < each; k++) b.dot(0, 0, 0, k / each > 0.82 ? "hot" : ["violet", "pink", "cyan"][l], 1); });
    return { wide: 1, spin: 0.3, live(t, T, s) { bars.forEach(([a, r, l], h) => { const v = 0.1 + (0.34 + 0.3 * (s.beat || 0) + l * 0.12) * (0.5 + 0.5 * sin(t * (2.6 + l) + h * 0.9)) * (0.55 + 0.45 * sin(t * 1.7 - h * 0.31)); for (let k = 0; k < each; k++) { const q = k * 2.4, e = 0.018; set(T, from + h * each + k, cos(a) * r + cos(q) * e, (k / each) * v * 1.7, sin(a) * r + sin(q) * e); } }); } };
  });

  const net = () => build((b) => {
    const L = [6, 10, 12, 10, 4].map((n, l) => Array.from({ length: n }, (_, k) => { const a = (k / n) * TAU + l * 0.5, r = n < 5 ? 0.34 : 0.72; return [(l - 2) * 0.56, sin(a) * r, cos(a) * r]; }));
    const wires = []; L.slice(1).forEach((B, l) => B.forEach((v) => { for (let k = 0; k < 4; k++) wires.push([L[l][floor(R() * L[l].length)], v]); }));
    wires.forEach(([u, v], k) => b.line(66, u, v, k % 3 ? "dim" : "violet", 0.9, 0.006));
    L.forEach((A, l) => A.forEach((v) => b.ball(150, 0.052, l === 4 ? "hot" : l ? "orchid" : "cyan", 1.2, v)));
    const go = runners(b, 3000, wires.map(([u, v]) => seg(u, v)), ["cyan", "pink", "white"], 1.2, 0.42);
    return { spin: 0.24, live: go };
  });

  /* a play button with 13 tools around it; the pink one is the only tool that writes */
  const hub = () => build((b) => {
    const frame = (t) => { const a = t * TAU, c = cos(a), s = sin(a), e = (v) => Math.sign(v) * abs(v) ** 0.36; return [e(c) * 0.56, e(s) * 0.39]; };
    for (const z of [-0.09, 0.09]) b.path(1500, (t) => [...frame(t), z], "orchid", 1.2); b.path(1500, (t) => [...frame(t), J(0.18)], "violet", 0.8);
    for (let k = 0; k < 2300; k++) { let u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v; } b.dot(-0.13 + 0.34 * u, 0.2 - 0.2 * u - 0.4 * v, 0.1 + J(0.02), "white", 1); }
    const S = Array.from({ length: 13 }, (_, k) => { const a = (k / 13) * TAU + PI / 2; return [cos(a) * 1.28, sin(a) * 0.98, sin(k * 2.4) * 0.4]; });
    S.forEach((v, k) => { const ink = k ? "cyan" : "pink"; b.ball(330, 0.085, ink, 1.1, v); b.move(...v); b.ring(170, 0.15, ink, 0.9, "z"); b.move(); });
    const W = S.map((v) => { const k = 0.52 / Math.hypot(v[0], v[1] * 1.3); return [[v[0] * k, v[1] * k, 0], v]; }); W.forEach(([u, v]) => b.line(210, u, v, "violet", 0.9, 0.006));
    const go = runners(b, 1700, W.map(([u, v]) => seg(v, u)), "orchid", 1.2, 0.35);
    return { sway: 0.6, live: go };
  });

  /* two roads and a ramp, 100 sensor posts; s.jam slows it all down */
  const freeway = () => build((b) => {
    const A = (u) => [mix(-1.65, 1.65, u), 0, 0.42 * sin(u * 4.4) - 0.05], B = (u) => [0.55 * sin(u * 4 - 1), 0.36, mix(-1.5, 1.5, u)], C = (u) => { const a = u * 4.4 + 0.5; return [0.78 + cos(a) * 0.44, u * 0.36, 0.52 + sin(a) * 0.44]; };
    const roads = [[A, 6, 1], [B, 6, 1], [C, 2, 0.6]], lane = (f, off) => (u) => { const p = f(u), q = f(min(1, u + 0.01)), o = f(max(0, u - 0.01)), dx = q[0] - o[0], dz = q[2] - o[2], l = Math.hypot(dx, dz) || 1; return [p[0] - (dz / l) * off, p[1], p[2] + (dx / l) * off]; };
    const lanes = []; roads.forEach(([f, n]) => { const w = n * 0.024; for (const s of [-1, 1]) b.path(n > 2 ? 1300 : 700, lane(f, s * (w + 0.02)), "violet", 0.9, 0.006); for (let k = 0; k < n; k++) lanes.push([lane(f, (k - (n - 1) / 2) * 0.048), k < n / 2 ? 1 : -1]); });
    for (let k = 0; k < 100; k++) { const [f, n] = roads[k % 5 === 4 ? 2 : k % 2], q = lane(f, (k % 4 < 2 ? 1 : -1) * (n * 0.024 + 0.06))((floor(k / 2) + 0.5) / 50); for (let j = 0; j < 38; j++) b.dot(q[0], q[1] + (j / 38) * 0.15, q[2], "hot", j > 32 ? 1.6 : 0.7); }
    const from = b.i, n = b.left - 600, car = []; for (let k = 0; k < n; k++) { const g = floor(k / 7), l = floor(abs(sin(g * 12.9898) * 43758.5) % lanes.length); car.push([lanes[l], abs(sin(g * 78.233) * 9631.1) % 1, (k % 7) * 0.0035]); b.dot(0, 0, 0, lanes[l][1] > 0 ? "cyan" : "pink", 1.2); }
    let way = 0, last = 0;
    return { wide: 1.08, float: 0.4, yaw: 0.4, sway: 0.3, live(t, T, s) { way += min(0.1, max(0, t - last)) * mix(0.085, 0.012, s.jam || 0); last = t; for (let k = 0; k < n; k++) { const [[f, d], u, o] = car[k], v = (((u + way * (0.8 + u * 0.5)) % 1) + 1) % 1, q = f(max(0, min(1, d > 0 ? v - o : 1 - v + o))); set(T, from + k, q[0], q[1] + 0.012, q[2]); } } };
  });

  /* a vault door with 15 bolts, one per endpoint; the five pink ones are the admin routes */
  const vault = () => build((b) => {
    for (const [r, z, n, ink] of [[1.12, 0, 2600, "violet"], [1.2, -0.05, 1500, "violet"], [0.86, 0.1, 1900, "orchid"], [0.86, -0.14, 1300, "violet"], [0.62, 0.12, 1100, "violet"], [0.12, 0.26, 420, "white"]]) b.ring(n, r, ink, 1, "z", z, 0.025);
    for (let k = 0; k < 1500; k++) { const a = R() * TAU, r = mix(0.62, 0.86, sqrt(R())); b.dot(cos(a) * r, sin(a) * r, 0.11, "dim", 0.9); }
    for (const y of [-0.42, 0.42]) b.box(520, 0.2, 0.26, 0.24, "orchid", 1, [-1.28, y, 0]);
    const from = b.i, bolts = 15, each = 330; for (let k = 0; k < bolts * each; k++) b.dot(0, 0, 0, floor(k / each) < 5 ? "pink" : "cyan", 1.1);
    const wheel = b.i, w = 2600; for (let k = 0; k < w; k++) b.dot(0, 0, 0, "orchid", 1.1);
    return { sway: 0.6, live(t, T, s) {
      const g = s.open || 0; for (let h = 0; h < bolts; h++) { const a = PI / 2 - (h / bolts) * TAU, r0 = mix(0.78, 0.6, g); for (let k = 0; k < each; k++) { const u = k / each, q = k * 2.39996, r = r0 + u * 0.3, e = 0.045; const px = cos(q) * e, pz = sin(q) * e; set(T, from + h * each + k, cos(a) * r - sin(a) * px, sin(a) * r + cos(a) * px, pz + 0.02); } }
      const turn = g * 3 + t * 0.15; for (let k = 0; k < w; k++) { const u = k / w; if (u < 0.55) { const a = (u / 0.55) * TAU; set(T, wheel + k, cos(a) * 0.36, sin(a) * 0.36, 0.26 + sin(k * 9.1) * 0.015); } else { const a = turn + (k % 5) * (TAU / 5), r = ((u - 0.55) / 0.45) * 0.46; set(T, wheel + k, cos(a) * r, sin(a) * r, 0.26 + sin(k * 7.7) * 0.015); } }
    } };
  });

  /* ---------- the MapmyGenome pipeline ---------- */
  // research papers streaming in
  const papers = () => build((b) => {
    const from = b.i, n = 100, each = 196, shape = []; for (let k = 0; k < each; k++) { const u = R(); shape.push(k < 96 ? (u < 0.29 ? [u / 0.29 - 0.5, 0.5] : u < 0.58 ? [(u - 0.29) / 0.29 - 0.5, -0.5] : u < 0.79 ? [-0.5, (u - 0.58) / 0.21 - 0.5] : [0.5, (u - 0.79) / 0.21 - 0.5]) : [R() * (k % 5 ? 0.76 : 0.4) - 0.38, 0.34 - (k % 7) * 0.11]); }
    const at = []; for (let h = 0; h < n; h++) { at.push([R(), R() * TAU, 0.16 + 0.84 * sqrt(R()), 0.05 + R() * 0.06, J(1)]); for (let k = 0; k < each; k++) b.dot(0, 0, 0, k < 96 ? (h % 4 ? "violet" : "cyan") : "orchid", 0.8); }
    return { sway: 0.4, live(t, T) { for (let h = 0; h < n; h++) { const [u, a, r, v, y] = at[h], q = (u + t * v) % 1, x = mix(-1.7, 1.2, q), f = r * (1 - soft(q) * 0.86), cy = cos(y + t * 0.3 * (1 - q)), sy = sin(y + t * 0.3 * (1 - q)); for (let k = 0; k < each; k++) { const [sx, sz] = shape[k]; set(T, from + h * each + k, x + sx * 0.2 * cy, sin(a) * f + sz * 0.27, cos(a) * f + sx * 0.2 * sy); } } } };
  });
  // 547 research papers as columns, best score in the middle
  const rank = () => build((b) => {
    for (let k = 0; k < 547; k++) { const r = 0.047 * sqrt(k), a = k * 2.39996, h = 0.05 + 1.15 * exp(-k / 70), ink = k < 20 ? "pink" : k < 90 ? "cyan" : k % 5 ? "violet" : "orchid"; for (let j = 0; j < 36; j++) { const q = j * 1.571; b.dot(cos(a) * r + cos(q) * 0.013, -0.5 + (j / 36) * h, sin(a) * r + sin(q) * 0.013, k < 90 || j > 32 ? ink : "dim", j > 32 ? (k < 90 ? 1.6 : 0.9) : k < 90 ? 0.8 : 0.4); } }
    return { spin: 0.25 };
  });
  // an article being written, line by line; the dots still waiting circle the page
  const page = () => build((b) => {
    for (const [x, y, z, n, ink] of [[0.24, 0.12, -0.34, 1500, "dim"], [0.12, 0.06, -0.17, 1900, "violet"], [0, 0, 0, 2600, "orchid"]]) b.path(n, (t) => { const q = t * 5.4, w = 0.6, h = 0.75; const v = q < 1.2 ? [q - w, h] : q < 2.7 ? [w, h - (q - 1.2)] : q < 3.9 ? [w - (q - 2.7), -h] : [-w, q - 3.9 - h]; return [v[0] + x, v[1] + y, z]; }, ink, 1);
    const rows = [[0.58, 0.8, 3, "hot"], [0.49, 0.5, 3, "hot"]]; for (let k = 0; k < 13; k++) rows.push([0.34 - k * 0.078, k % 5 === 4 ? 0.45 : 0.98, 1.6, k % 5 ? "white" : "cyan"]);
    const from = b.i, n = b.left - 500, d = [], tot = rows.reduce((s, r) => s + r[1], 0); rows.forEach((r, h) => { const m = floor((n * r[1]) / tot); let before = rows.slice(0, h).reduce((s, q) => s + q[1], 0); for (let k = 0; k < m; k++) { const u = k / m; d.push([-0.49 + u * r[1], r[0] + J(0.012 * r[2]), J(0.02), (before + u * r[1]) / tot]); b.dot(0, 0, 0, r[3], 1); } });
    return { sway: 0.5, live(t, T) { const g = min(1, ((t * 0.16) % 1.25)); for (let k = 0; k < d.length; k++) { const q = d[k]; if (q[3] <= g) set(T, from + k, q[0], q[1], q[2]); else { const a = k * 2.4 + t * 0.25, r = 1.08 + sin(k * 7.3) * 0.09; set(T, from + k, cos(a) * r, sin(a) * r, sin(k * 3.7) * 0.12); } } } };
  });

  /* ---------- YVI-MCP ---------- */
  const tile = (b, n, ink, tri) => { for (let k = 0; k < n; k++) { const u = R(), s = R() < 0.5 ? -1 : 1; if (k < n * 0.62) b(u < 0.62 ? [(u / 0.62 - 0.5) * 0.32, s * 0.09] : [s * 0.16, ((u - 0.62) / 0.38 - 0.5) * 0.18], ink); else { let a = R(), c = R(); if (a + c > 1) { a = 1 - a; c = 1 - c; } b([-0.03 + a * 0.075, 0.045 - a * 0.045 - c * 0.09], tri); } } };
  // more videos than anyone can sort through
  const wall = () => build((b) => {
    const from = b.i, d = []; for (let r = 0; r < 8; r++) for (let k = 0; k < 13; k++) tile((q, ink) => { d.push([k / 13, q[0], (r - 3.5) * 0.27 + q[1], r % 2 ? 1 : -1, 1.08 + ((k * 7 + r * 3) % 5) * 0.045]); b.dot(0, 0, 0, ink, 0.9); }, 186, (k + r) % 5 ? "violet" : "pink", (k + r) % 7 ? "orchid" : "hot");
    return { sway: 0.25, live(t, T) { for (let k = 0; k < d.length; k++) { const [u, x, y, s, r] = d[k], a = (u + s * t * 0.012) * TAU; set(T, from + k, sin(a) * r + cos(a) * x, y, cos(a) * r - sin(a) * x); } } };
  });
  // a playlist waiting at the confirmation gate; s.confirm lets it through
  const gate = () => build((b) => {
    for (const [r, n, ink] of [[0.86, 1900, "hot"], [0.94, 1500, "pink"], [1.02, 900, "violet"]]) b.ring(n, r, ink, 1.1, "x", 0, 0.02);
    const bars = b.i, m = 2600; for (let k = 0; k < m; k++) b.dot(0, 0, 0, "pink", 1.1);
    const from = b.i, d = []; for (let h = 0; h < 12; h++) tile((q, ink) => { d.push([h, q[0], q[1]]); b.dot(0, 0, 0, ink, 1); }, 880, h % 3 ? "cyan" : "orchid", "white");
    return { yaw: -0.75, sway: 0.16, live(t, T, s) {
      const g = s.confirm || 0; for (let k = 0; k < m; k++) { const h = k % 9, y = (h - 4) * 0.18, w = sqrt(0.7 - y * y), side = k & 1 ? 1 : -1, u = floor(k / 18) / (m / 18); set(T, bars + k, sin(k) * 0.008, y, side * w * mix(u, 1, soft(g * 1.6))); }
      for (let k = 0; k < d.length; k++) { const [h, x, y] = d[k], row = (h % 3) - 1, col = floor(h / 3), go = soft(g * 2.2 - (3 - col) * 0.3), px = mix(-1.5 + col * 0.36, 0.3 + col * 0.33, go); set(T, from + k, px + x * 0.3, row * 0.34 + y * 1.4 + 0.02 * sin(t * 1.6 + h), -x * 1.4); }
    } };
  });
  // 1,141 passing tests, each drawn as a tick
  const tests = () => build((b) => {
    for (let k = 0; k < 1141; k++) { const r = k % 21, q = floor(k / 21), a = (q / 55 - 0.5) * 4.6, y = (r - 10) * 0.088, ink = (k * 7) % 11 ? ((k * 5) % 7 ? "cyan" : "white") : "hot"; for (let j = 0; j < 17; j++) { const u = j / 16, x = u < 0.35 ? mix(-0.03, -0.01, u / 0.35) : mix(-0.01, 0.034, (u - 0.35) / 0.65), v = u < 0.35 ? mix(0, -0.022, u / 0.35) : mix(-0.022, 0.032, (u - 0.35) / 0.65); b.dot(sin(a) * 1.2 + cos(a) * x, y + v, cos(a) * 1.2 - sin(a) * x - 0.3, ink, 0.9); } }
    return { sway: 0.45 };
  });

  /* ---------- traffic ---------- */
  const day = (x, s) => 0.12 + 0.5 * exp(-(((x - 0.33) / 0.09) ** 2)) + 0.62 * exp(-(((x - 0.72) / 0.12) ** 2)) + 0.05 * sin(x * 40 + s * 3);
  // 100 sensors, one line each. The pink dots are the faulty readings; s.clean puts them right.
  const series = () => build((b) => {
    const from = b.i, d = []; for (let h = 0; h < 100; h++) { const amp = 0.55 + 0.45 * abs(sin(h * 1.7)); for (let k = 0; k < 190; k++) { const x = k / 190, bad = sin(h * 12.9 + floor(k / 9) * 78.2) > 0.72; d.push([mix(-1.25, 1.25, x), day(x, h) * amp - 0.35, mix(0.95, -0.95, h / 99), bad, bad ? (sin(k * 3.3 + h) > 0.2 ? -0.62 : 0.5 + abs(sin(k * 5.1 + h)) * 0.5) : 0]); b.dot(0, 0, 0, bad ? "pink" : h % 9 ? "violet" : "cyan", bad ? 1.1 : 0.9); } }
    return { sway: 0.4, live(t, T, s) { const g = s.clean || 0; for (let k = 0; k < d.length; k++) { const q = d[k]; set(T, from + k, q[0], q[3] ? mix(q[4], q[1], soft(g * 1.8 - (q[0] + 1.25) * 0.3)) : q[1], q[2]); } } };
  });
  // average error per model, from the project's README. Height starts at zero.
  const MAE = { 15: [66.38, 55.98, 55.98, 52.5, 51.12, 50.78, 49.55, 48.96, 48.73, 48.63], 60: [78.43, 75.26, 75.26, 67.12, 65.81, 64.31, 62.35, 61.58, 61.29, 61.15] };
  const models = () => build((b) => {
    const from = b.i, d = [], w = 0.17; for (let h = 0; h < 10; h++) for (let k = 0; k < 1960; k++) { const e = R(), s = R() < 0.5 ? -0.5 : 0.5, z = R() < 0.5 ? -0.5 : 0.5; const v = e < 0.4 ? [s, R(), z] : e < 0.7 ? (R() < 0.5 ? [R() - 0.5, R() < 0.8 ? 1 : 0, z] : [s, R() < 0.8 ? 1 : 0, R() - 0.5]) : (R() < 0.5 ? [R() - 0.5, R(), z] : [s, R(), R() - 0.5]); d.push([(h - 4.5) * 0.26 + v[0] * w, v[1], v[2] * w, h]); b.dot(0, 0, 0, h === 0 ? "pink" : h === 9 ? "cyan" : h % 2 ? "violet" : "orchid", e < 0.7 ? 1 : 0.6); }
    return { yaw: 0.16, sway: 0.16, live(t, T, s) { const g = s.hour || 0; for (let k = 0; k < d.length; k++) { const q = d[k]; set(T, from + k, q[0], q[1] * (mix(MAE[15][q[3]], MAE[60][q[3]], g) / 60) - 0.68, q[2]); } } };
  });
  // a forecast with its average error as thickness; s.best swaps the baseline for LightGBM
  const band = () => build((b) => {
    const from = b.i, d = []; for (let k = 0; k < 19200; k++) { const mid = k < 3600, x = R(); d.push([x, mid ? 0 : R() * 2 - 1, J(0.36)]); b.dot(0, 0, 0, mid ? "white" : abs(d[k][1]) > 0.86 ? "cyan" : k % 5 ? "violet" : "pink", mid ? 1.2 : 0.85); }
    return { yaw: 0.3, sway: 0.22, live(t, T, s) { const w = mix(0.3, 0.3 * (1 - mix(0.267, 0.22, s.hour || 0)), s.best || 0); for (let k = 0; k < d.length; k++) { const [x, e, z] = d[k]; set(T, from + k, mix(-1.35, 1.35, x), day((x + t * 0.02) % 1, 0) * 1.25 - 0.5 + e * w, z * (e ? 1 : 0.15)); } } };
  });

  /* ---------- banking: controller, service, JSON files; s.lane is the endpoint in use ---------- */
  const layers = () => build((b) => {
    [["cyan", 0.72], ["violet", 0], ["pink", -0.72]].forEach(([ink, y]) => { b.box(3000, 1.9, 0.1, 0.9, ink, 1, [0, y, 0], 0.35); });
    for (let k = 0; k < 15; k++) { const x = (k - 7) * 0.122; for (const y of [0.78, 0.06, -0.66]) { b.move(x, y, 0); b.ring(90, 0.036, k < 5 ? "pink" : "white", 1); } b.move(); }
    const from = b.i, n = b.left - 500, d = []; for (let k = 0; k < n; k++) { d.push([floor(R() * 15), R(), k % 3 === 0]); b.dot(0, 0, 0, k % 3 === 0 ? "hot" : k % 2 ? "orchid" : "violet", k % 3 === 0 ? 1.2 : 0.8); }
    return { yaw: -0.4, sway: 0.3, live(t, T, s) { const L = s.lane || 0; for (let k = 0; k < n; k++) { const [l, u, hot] = d[k], q = (u + t * (hot ? 0.36 : 0.09)) % 1, y = q < 0.5 ? 0.78 - q * 3 : -0.72 + (q - 0.5) * 3, a = k * 2.4; set(T, from + k, ((hot ? L : l) - 7) * 0.122 + cos(a) * 0.016, y, sin(a) * 0.016 + (q < 0.5 ? 0 : 0.07)); } } };
  });

  /* ---------- the seven courses ---------- */
  const tree = () => build((b) => {
    const at = (l, k) => { const n = 2 ** l; return [((k + 0.5) / n - 0.5) * 2.5, 0.95 - l * 0.46, l > 1 ? (k % 2 ? 0.14 : -0.14) * (l - 1) : 0]; }, wires = [];
    for (let l = 0; l < 5; l++) for (let k = 0; k < 2 ** l; k++) { const v = at(l, k); b.ball(l ? 170 : 420, l ? 0.06 : 0.1, l === 4 ? "hot" : l ? "cyan" : "pink", 1.1, v); if (l) { const u = at(l - 1, k >> 1); wires.push(seg(u, v)); b.line(300, u, v, "violet", 1, 0.012); } }
    return { sway: 0.5, live: runners(b, 2400, wires, "orchid", 1.2, 0.3) };
  });
  const sched = () => build((b) => {
    b.box(3600, 0.5, 0.5, 0.5, "hot", 1); b.box(1500, 0.3, 0.3, 0.3, "white", 1); b.ring(2400, 1.06, "violet", 0.9, "y", 0, 0.02);
    const from = b.i, n = 8, each = floor((b.left - 600) / n), d = []; for (let h = 0; h < n; h++) { const start = b.i; b.box(each, 0.24, 0.24, 0.24, ["cyan", "pink", "orchid", "violet"][h % 4], 1); start; }
    let base = null;
    return { live(t, T) { base = base || T.slice(from * 3, (from + n * each) * 3); const slot = t * 0.55, on = floor(slot) % n, u = slot % 1; for (let h = 0; h < n; h++) { const a = (h / n) * TAU + t * 0.12, inn = h === on ? soft(min(u, 1 - u) * 3.2) : 0, r = mix(1.06, 0, inn); for (let k = 0; k < each; k++) { const q = (h * each + k) * 3; set(T, from + h * each + k, base[q] * (1 - inn * 0.4) + cos(a) * r, base[q + 1] * (1 - inn * 0.4) + inn * 0.02, base[q + 2] * (1 - inn * 0.4) + sin(a) * r); } } } };
  });
  const globe = () => build((b) => {
    const r = 0.92; for (let k = 1; k < 8; k++) { const h = cos((k / 8) * PI) * r; b.ring(560, sqrt(r * r - h * h), "dim", 1, "y", h, 0.006); } for (let k = 0; k < 6; k++) { b.move(0, 0, 0, (k / 6) * PI); b.ring(700, r, "dim", 1, "z", 0, 0.006); } b.move();
    const P = Array.from({ length: 18 }, (_, k) => { const h = 1 - 2 * (k + 0.5) / 18, a = k * 2.39996, q = sqrt(1 - h * h); return [cos(a) * q * r, h * r, sin(a) * q * r]; }); P.forEach((v, k) => b.ball(120, 0.045, k % 4 ? "cyan" : "hot", 1.2, v));
    const arcs = []; for (let k = 0; k < 18; k++) for (const s of [3, 5]) { const u = P[k], v = P[(k + s) % 18]; arcs.push((t) => { const m = [0, 1, 2].map((i) => mix(u[i], v[i], t)), l = Math.hypot(...m) || 1, e = r * (1 + 0.32 * sin(t * PI)); return m.map((x) => (x / l) * e); }); }
    arcs.forEach((f, k) => b.path(120, f, k % 2 ? "violet" : "pink", 0.9, 0.004));
    return { spin: 0.3, roll: 0.3, live: runners(b, 2600, arcs, ["white", "cyan"], 1.2, 0.4) };
  });
  const store = () => build((b) => {
    [0.68, 0, -0.68].forEach((y, l) => { const ink = ["cyan", "violet", "pink"][l]; for (const h of [0.24, -0.24]) b.ring(1050, 0.82, ink, 1.1, "y", y + h, 0.012); for (let k = 0; k < 2100; k++) { const a = R() * TAU; b.dot(cos(a) * 0.82, y + J(0.48), sin(a) * 0.82, ink, 0.6); } for (let r = 0; r < 4; r++) b.ring(330, 0.18 + r * 0.17, ink, 0.8, "y", y + 0.24, 0.006); for (let k = 0; k < 7; k++) { const a = 0.4 + k * 0.32; for (let j = 0; j < 90; j++) b.dot(sin(a - 1.4) * 0.84, y + 0.13 - (j % 3) * 0.12, cos(a - 1.4) * 0.84, "hot", 1.1); } });
    return { sway: 0.5 };
  });
  const chip = () => build((b) => {
    b.box(3200, 1.5, 0.1, 1.5, "violet", 1, [0, 0, 0], 0.25); b.box(2600, 0.72, 0.14, 0.72, "cyan", 1.1, [0, 0.1, 0], 0.2); for (let k = 0; k < 9; k++) { const u = (k / 8 - 0.5) * 0.6; b.line(170, [u, 0.18, -0.3], [u, 0.18, 0.3], "hot", 0.9, 0.004); b.line(170, [-0.3, 0.18, u], [0.3, 0.18, u], "hot", 0.9, 0.004); }
    const wires = []; for (let q = 0; q < 4; q++) for (let k = 0; k < 11; k++) { const u = (k / 10 - 0.5), T = (x, z) => [[x, 0.06, z], [-z, 0.06, x], [-x, 0.06, -z], [z, 0.06, -x]][q], A = T(0.37, u * 0.6), B = T(0.5 + abs(u) * 0.16, u * 0.6), C = T(0.6 + abs(u) * 0.16, u * 1.36), D = T(0.98, u * 1.36); b.line(34, A, B, "orchid", 0.9, 0.004); b.line(40, B, C, "orchid", 0.9, 0.004); b.line(70, C, D, "orchid", 0.9, 0.004); wires.push((t) => t < 0.3 ? seg(A, B)(t / 0.3) : t < 0.6 ? seg(B, C)((t - 0.3) / 0.3) : seg(C, D)((t - 0.6) / 0.4)); }
    return { spin: 0.2, live: runners(b, 3400, wires, ["pink", "cyan"], 1.2, 0.5) };
  });
  const graph = () => build((b) => {
    const g = 1.618, V = []; for (const s of [-1, 1]) for (const q of [-g, g]) V.push([0, s, q], [s, q, 0], [q, 0, s]); const P = V.map((v) => v.map((x) => x * 0.5)), wires = [];
    P.forEach((v, k) => b.ball(330, 0.075, k % 3 ? "cyan" : "hot", 1.1, v)); for (let k = 0; k < 12; k++) for (let j = k + 1; j < 12; j++) { const d = Math.hypot(...P[k].map((x, i) => x - P[j][i])), near = d < 1.05; if (near || d > 1.7) { b.line(near ? 260 : 130, P[k], P[j], near ? "pink" : "violet", 0.9, 0.006); wires.push(seg(P[k], P[j])); } }
    return { spin: 0.34, roll: 0.2, live: runners(b, 2600, wires, "white", 1.1, 0.35) };
  });
  const bowl = () => build((b) => {
    const f = (x, z) => 0.62 * x * x + 0.42 * z * z + 0.07 * cos(x * 7) * cos(z * 6) - 0.62, n = 122; for (let k = 0; k < n * n; k++) { const x = ((k % n) / (n - 1) - 0.5) * 2.3, z = (floor(k / n) / (n - 1) - 0.5) * 2.3, y = f(x, z); b.dot(x, y, z, y < -0.45 ? "cyan" : y < 0 ? "violet" : y < 0.4 ? "orchid" : "pink", 0.8); }
    const way = [[-1.05, 0.95]]; for (let k = 0; k < 160; k++) { const [x, z] = way[k], e = 0.01; way.push([x - 0.035 * (f(x + e, z) - f(x - e, z)) / (2 * e) * 1.1, z - 0.035 * (f(x, z + e) - f(x, z - e)) / (2 * e) * 1.4]); } const at = (t) => { const q = t * 159, k = floor(q), u = q - k, x = mix(way[k][0], way[k + 1][0], u), z = mix(way[k][1], way[k + 1][1], u); return [x, f(x, z) + 0.05, z]; };
    b.path(1700, at, "hot", 1.1, 0.008); const from = b.i, m = 900; for (let k = 0; k < m; k++) b.dot(0, 0, 0, "white", 1.4);
    return { spin: 0.18, live(t, T) { const q = at(min(0.999, ((t * 0.22) % 1.3))); for (let k = 0; k < m; k++) { const h = 1 - 2 * (k + 0.5) / m, a = k * 2.39996, s = sqrt(1 - h * h) * 0.075; set(T, from + k, q[0] + cos(a) * s, q[1] + 0.05 + h * 0.075, q[2] + sin(a) * s); } } };
  });

  /* ---------- a word ---------- */
  const text = (word, wide) => build((b) => {
    const c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true }), rows = word.split("|"); c.width = 1400; c.height = 380 * rows.length; x.font = "340px Flaviotte, Oranienbaum, serif"; x.textAlign = "center"; x.textBaseline = "middle"; rows.forEach((r, k) => x.fillText(r, 700, 190 + 380 * k, 1360));
    const d = x.getImageData(0, 0, c.width, c.height).data, on = []; let lo = 1400, hi = 0; for (let k = 3; k < d.length; k += 4) if (d[k] > 128) { const q = (k - 3) / 4, u = q % 1400; on.push(q); lo = min(lo, u); hi = max(hi, u); } if (!on.length) return {};
    const s = wide / (hi - lo); for (let k = 0; k < 18800; k++) { const q = on[floor(R() * on.length)]; b.dot((q % 1400 - 700) * s, (c.height / 2 - floor(q / 1400)) * s, J(0.07), k % 11 ? (k % 3 ? "orchid" : "white") : k % 2 ? "pink" : "cyan", 0.85); }
    return { sway: 0.22 };
  });

  const all = { microbe, helix, robot, ball, disc, net, hub, freeway, vault, papers, rank, page, wall, gate, tests, series, models, band, layers, tree, sched, globe, store, chip, graph, bowl, at: () => text("@", 1.7) };
  const made = {};
  return { N, get: (k) => (made[k] = made[k] || all[k]()), names: Object.keys(all) };
})();
