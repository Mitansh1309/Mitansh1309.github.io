/* Projects page: one record per repo. Every groove is a file, grouped by folder. */
(() => {
  "use strict";
  const { $, $$, say, deck, record, filesOf, kind } = Site, DATA = window.PROJECT_DATA, { esc, open } = Site.reader;

  // Split the biggest folder again and again until the repo falls into a handful of groups.
  function folders(files, want = 6) {
    let groups = [{ at: "", files }];
    const rest = (g) => (g.at ? g.at.length + 1 : 0);
    for (let guard = 0; groups.length < want && guard < 24; guard++) {
      const g = groups.filter((x) => !x.whole).sort((a, b) => b.files.length - a.files.length)[0]; if (!g) break;
      const by = new Map(); for (const f of g.files) { const r = f.path.slice(rest(g)), i = r.indexOf("/"), k = i < 0 ? "" : r.slice(0, i); by.set(k, [...(by.get(k) || []), f]); }
      if (by.size === 1 && by.has("")) { g.whole = true; continue; }
      groups.splice(groups.indexOf(g), 1, ...[...by].map(([k, f]) => ({ at: k ? (g.at ? g.at + "/" : "") + k : g.at, files: f, whole: !k })));
    }
    const big = groups.filter((g) => g.files.length >= 3), small = groups.filter((g) => g.files.length < 3).flatMap((g) => g.files);
    const out = big.map((g) => ({ name: g.at.split("/").pop() || "top level", files: g.files }));
    if (small.length) out.push({ name: out.length ? "everything else" : "files", files: small });
    // two folders with the same name get their parent's name too
    for (const g of out) if (big.some((o) => o.files !== g.files && o.at.split("/").pop() === g.name)) g.name = big.find((o) => o.files === g.files).at.split("/").slice(-2).join("/");
    return out.sort((a, b) => b.files.length - a.files.length);
  }

  const decks = [], show = {};
  $$(".repo").forEach((sec) => {
    const key = sec.dataset.key, files = filesOf(key), groups = folders(files), el = $(".deck", sec), mark = $(".turn path", el);
    const pitch = files.length > 200 ? 14 : 22, title = sec.dataset.label;
    const press = () => record({ tracks: groups.map((g) => g.files), size: 960, scale: 1.6, inner: 214, outer: 464, pitch, title, note: `${files.length} files`, canvas: $("canvas", el) });
    let art = press(); mark.style.strokeWidth = pitch * 0.8;
    const d = deck(el, {
      rest: 430, speed: 0.22,
      onMove(r, a) { const g = art.at(r, a); mark.setAttribute("d", g ? art.arc(g) : ""); say(g ? g.file.path.split("/").slice(-2).join("/") : "Drag to spin"); },
      onLeave() { if (!d.held) mark.setAttribute("d", ""); },
      onTap(r, a) { const g = art.at(r, a); if (g) read(g.file.path); },
    });
    decks.push(d); Site.type.then(() => { art = press(); });

    const read = show[key] = (path) => open(key, path, {
      open(p) { const g = art.find(p); if (!g) return; mark.setAttribute("d", art.arc(g)); d.seek(g.r, g.start + ((g.i + 0.5) * Math.PI * 2) / g.n); },
      close() { d.free(); mark.setAttribute("d", ""); },
    });
    $("[data-browse]", sec).addEventListener("click", () => read(files.find((f) => kind(f.path) === "code").path));
    $("[data-readme]", sec).addEventListener("click", () => read());

    // folders and search light up the matching grooves
    const dirs = $(".dirs", sec), input = $(".find input", sec), out = $(".find output", sec); let picked = -1;
    dirs.innerHTML = groups.map((g, i) => `<button class="chip" type="button" aria-pressed="false" data-i="${i}">${esc(g.name)} <span>${g.files.length}</span></button>`).join("");
    const light = (i) => art.paint(i < 0 ? null : (f) => groups[i].files.includes(f));
    const press2 = (i) => { picked = i; $$("button", dirs).forEach((b, k) => b.setAttribute("aria-pressed", k === i)); light(i); };
    dirs.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; input.value = ""; out.textContent = ""; press2(picked === +b.dataset.i ? -1 : +b.dataset.i); });
    let hits = [];
    input.addEventListener("input", () => {
      const q = input.value.trim().toLowerCase(); if (picked >= 0) press2(-1);
      hits = q ? files.filter((f) => f.path.toLowerCase().includes(q)) : []; out.textContent = q ? (hits.length === 1 ? "1 match, press Enter" : hits.length ? `${hits.length} matches` : "No matches") : "";
      const set = new Set(hits); art.paint(q ? (f) => set.has(f) : null);
    });
    input.addEventListener("keydown", (e) => { if (e.key === "Enter" && hits.length) { e.preventDefault(); read(hits[0].path); } });
  });
  Site.pausers.push((v) => decks.forEach((d) => { d.playing = v; d.wake(); }));

  /* ---------- YVI-MCP: its 13 tools, straight from the README ---------- */
  {
    const rows = [...DATA["yvi-mcp"].readme.matchAll(/^\| `(\w+)` \| (.+?) \| (.+?) \|$/gm)].slice(0, 13), box = $("#tools"), list = $("ul", box), to = $(".say", box);
    const plain = (t) => esc(t.replace(/\s*\(FR-\d\)/g, "").replace(/[*`]/g, "")).replace(/⌈n\/50⌉/, "1 per 50 videos,").replace(/⌈uploads\/50⌉/, "1 per 50 uploads");
    list.innerHTML = rows.map((r, i) => `<li><button class="chip" type="button" aria-pressed="false" data-i="${i}">${r[1]}</button></li>`).join("");
    const pick = (i) => { $$("button", list).forEach((b, k) => b.setAttribute("aria-pressed", k === i)); const [, n, what, cost] = rows[i]; to.innerHTML = `<b>${n.replace(/_/g, "_<wbr>")}</b><p>${plain(what)}.</p><p>YouTube quota, at most: ${plain(cost)}.</p>${n === "create_playlist" ? "<p>This is the only tool that changes anything, and it waits for a person to confirm.</p>" : ""}`; };
    list.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) pick(+b.dataset.i); }); pick(rows.findIndex((r) => r[1] === "create_playlist"));
  }

  /* ---------- traffic: results table from the README, as bars from zero ---------- */
  {
    const rows = [...DATA.traffic.readme.matchAll(/^\| \**([A-Za-z ]+?)(?: \(.*?\))?\** \| \**([\d.]+)\** \| \**([\d.]+)\** \| \**([\d.]+)\** \| \**([\d.]+)\** \|$/gm)].map((m) => ({ name: m[1], 15: +m[2], 60: +m[4] }));
    const base = rows[0], list = $("#bars"), top = 80;
    list.innerHTML = rows.map((r, i) => `<li class="${i === 0 ? "base" : i === rows.length - 1 ? "best" : ""}"><span>${r.name}</span><div><i></i></div><span></span></li>`).join("");
    Site.pick($("#horizon"), "h", (h) => { $$("li", list).forEach((li, i) => { const v = rows[i][h]; $("i", li).style.setProperty("--v", (v / top) * 100); const cut = (1 - v / base[h]) * 100; li.lastElementChild.innerHTML = `${v.toFixed(2)}${i ? `<em>, ${cut.toFixed(1)}% lower</em>` : ""}`; li.dataset.tip = i ? `${rows[i].name}: off by ${v.toFixed(2)} vehicles on average, ${cut.toFixed(1)}% less than the baseline` : `Best simple baseline: off by ${v.toFixed(2)} vehicles on average`; }); }, 0);
  }

  /* ---------- banking: the 15 routes, and the controller each one lives in ---------- */
  {
    const R = [
      ["GET", "/admin/customerDetails", "List every customer", "Admin"], ["GET", "/admin/deposits", "Deposit history", "Admin"], ["GET", "/admin/withdrawals", "Withdrawal history", "Admin"],
      ["PUT", "/admin/approve/{customerId}/{requestType}/{requestId}", "Approve a loan or card request", "Admin"], ["PUT", "/admin/reject/{customerId}/{requestType}/{requestId}", "Reject a loan or card request", "Admin"],
      ["POST", "/customer", "Open an account", "customer"], ["DELETE", "/customer/delete/{customerId}", "Close an account", "customer"], ["GET", "/customer/customerDetails", "List every customer", "customer"], ["GET", "/customer/id/{customerId}", "Look up one customer", "customer"], ["PUT", "/customer/id/{customerId}", "Update a customer", "customer"],
      ["PUT", "/customer/deposit/{customerId}", "Deposit money", "customer"], ["PUT", "/customer/withdraw/{customerId}", "Withdraw money", "customer"], ["POST", "/customer/request/loan/{customerId}", "Ask for a loan", "customer"], ["POST", "/customer/request/creditcard/{customerId}", "Ask for a credit card", "customer"],
      ["POST", "/login", "Sign in", "login"],
    ];
    const list = $("#ends"), fileOf = (w) => filesOf("banking").find((f) => f.path.endsWith(`/${w}Controller.java`)).path;
    Site.pick($("#who"), "mine", (mine) => { list.innerHTML = R.filter((r) => mine === "0" || r[3] === "Admin").map((r) => `<li><button type="button" data-w="${r[3]}" data-tip="Read ${r[3]}Controller.java"><b>${r[0]}</b><span>${esc(r[1]).replace(/\//g, "/<wbr>")}</span><span>${r[2]}</span></button></li>`).join(""); }, 0);
    list.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) show.banking(fileOf(b.dataset.w)); });
  }

  // a groove picked on the big record opens here, without a page change
  document.addEventListener("groove", (e) => { e.preventDefault(); show[e.detail.key](e.detail.path); });

  // projects.html#yvi-mcp, #yvi-mcp/readme or #yvi-mcp:src/file.py
  const [k, path] = decodeURIComponent(location.hash.slice(1)).split(/[:/](.*)/s);
  if (show[k]) { document.getElementById(k).scrollIntoView({ behavior: "instant" }); if (path) show[k](path === "readme" || path === "files" ? undefined : path); }
})();
