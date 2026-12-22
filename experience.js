/* Experience page: the pipeline in dots, and a race between the two parsers. */
(() => {
  "use strict";
  const { $, calm, loop, clamp, pick } = Site, lit = {};
  // each scene remembers which dots were lit, and lights them again when you scroll back
  const light = (id, to) => { lit[id] = to; if ($("#" + id).classList.contains("on")) { if (to) Cloud.light(0, to); else Cloud.light(); } };
  document.addEventListener("scene", (e) => { if (lit[e.detail.id]) light(e.detail.id, lit[e.detail.id]); });
  pick($("#start"), "to", (n) => light("start", +n < 20000 ? +n : 0));
  pick($("#rank"), "keep", (n) => light("rank", +n < 547 ? n * 36 : 0)); // 36 dots to a paper

  /* ---------- the race, 20 times faster than real life ---------- */
  const lanes = [{ each: 300, el: $("#before") }, { each: 45, el: $("#after") }], go = $("#go"), word = $("span", go), out = $(".race output"), SPEED = 20, END = 300;
  lanes.forEach((l) => { l.cells = [...l.el.children]; });
  const put = (t) => lanes.forEach((l) => l.cells.forEach((c, i) => { const p = clamp(t / l.each - i, 0, 1); c.style.setProperty("--p", p); c.classList.toggle("done", p === 1); }));
  let t = -1; const end = () => { t = -1; put(END); word.textContent = "Run it again"; out.textContent = "In the time DOM/XPath extracted 1 microbe, SAX finished 6 and was well into its 7th."; };
  const wake = loop($(".race"), (dt) => { if (t < 0) return false; t += dt * SPEED; if (t >= END) { end(); return false; } put(t); });
  go.addEventListener("click", () => { if (calm) return end(); t = 0; out.textContent = ""; word.textContent = "Start over"; wake(); });
})();
