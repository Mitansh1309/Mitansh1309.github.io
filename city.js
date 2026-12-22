/* The city behind the record player: three rows of towers in haze, drawn once per window size.
   It slides a little against the pointer, so the street feels deep. */
(() => {
  "use strict";
  const { $, calm, TAU } = Site, canvas = $("#city"); if (!canvas) return; const x = canvas.getContext("2d");
  let seed = 1; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (a) => a[Math.floor(R() * a.length)];
  const LIGHT = ["255 43 208", "43 231 255", "168 96 255", "255 214 250"];
  function draw() {
    const W = innerWidth * 1.06, H = innerHeight, d = Math.min(devicePixelRatio || 1, 1.5), ground = H * 0.7; canvas.width = W * d; canvas.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); seed = 4242;
    // the glow the whole city stands in front of
    const sky = x.createRadialGradient(W * 0.55, ground, 0, W * 0.55, ground, W * 0.62); sky.addColorStop(0, "rgb(214 28 190 / .62)"); sky.addColorStop(0.3, "rgb(122 24 214 / .5)"); sky.addColorStop(0.7, "rgb(48 12 118 / .34)"); sky.addColorStop(1, "rgb(7 3 15 / 0)"); x.fillStyle = sky; x.fillRect(0, 0, W, ground);
    for (const [top, low, wide, body, lamps, glow] of [[0.56, 0.2, 46, "#2B0F63", 0.16, 0.34], [0.46, 0.12, 74, "#180839", 0.2, 0.6], [0.3, 0.05, 118, "#0B041C", 0.12, 0.85]]) {
      for (let at = -20; at < W;) {
        const w = wide * (0.5 + R()), mid = 1 - Math.abs(at / W - 0.55) * 0.9, h = H * (low + (top - low) * R() * mid), y = ground - h; x.fillStyle = body; x.fillRect(at, y, w + 1, h);
        if (R() < 0.4) x.fillRect(at + w * 0.3, y - h * 0.08, w * 0.4, h * 0.09); if (R() < 0.3) x.fillRect(at + w * 0.5, y - h * 0.2, 2, h * 0.2);
        const c = pick(LIGHT); for (let u = at + 6; u < at + w - 6; u += 7) for (let v = y + 8; v < ground - 6; v += 9) if (R() < lamps) { x.fillStyle = `rgb(${R() < 0.8 ? c : pick(LIGHT)} / ${(glow * (0.25 + R() * 0.6)).toFixed(2)})`; x.fillRect(u, v, 3, 4); }
        // a lit strip down the side of some towers
        if (R() < 0.3 && h > H * 0.12) { const c = pick(LIGHT), s = R() < 0.5 ? at + 3 : at + w - 6, l = h * (0.12 + R() * 0.22); x.save(); x.shadowColor = `rgb(${c})`; x.shadowBlur = 18 * d; x.fillStyle = `rgb(${c} / ${glow})`; x.fillRect(s, y + 12, 3, l); x.fillRect(s, y + 12, 3, l); x.restore(); }
        at += w + (R() < 0.3 ? R() * 14 : 0);
      }
    }
    // wet street: the same city upside down, smeared and fading
    x.save(); x.globalAlpha = 0.32; x.filter = "blur(3px)"; x.translate(0, ground * 2); x.scale(1, -1); x.drawImage(canvas, 0, (ground - (H - ground)) * d, W * d, (H - ground) * d, 0, ground - (H - ground), W, H - ground); x.restore();
    const wet = x.createLinearGradient(0, ground, 0, H); wet.addColorStop(0, "rgb(7 3 15 / .1)"); wet.addColorStop(1, "rgb(7 3 15 / .96)"); x.fillStyle = wet; x.fillRect(0, ground, W, H - ground);
  }
  draw(); let w = innerWidth, wait = 0; addEventListener("resize", () => { if (innerWidth === w) return; w = innerWidth; clearTimeout(wait); wait = setTimeout(draw, 120); });
  if (!calm) addEventListener("pointermove", (e) => { canvas.style.translate = `${(-3 - (e.clientX / innerWidth - 0.5) * 2.4).toFixed(2)}vw 0`; }, { passive: true });
})();
