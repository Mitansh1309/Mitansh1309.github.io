/* Project cards + the interactive repository explorer.
   Repo structure, commits and READMEs come from the snapshot in data/projects.js;
   file contents are fetched live from raw.githubusercontent.com when opened. */
(() => {
  "use strict";
  const S = window.Site, DATA = window.PROJECT_DATA;
  if (!S || !DATA) return;
  const { lerp, clamp, setupCanvas, loopWhileVisible, trackLocalPointer, ACCENT, SOFT, TEXT } = S;
  const ME = "Mitansh1309";

  /* ------------------------------------------------------------
     curated content (from the resume)
  ------------------------------------------------------------ */
  const PROJECTS = [
    {
      key: "yvi-mcp", title: "YVI-MCP", subtitle: "YouTube Video Intelligence Server",
      dates: "Nov 2026 - Dec 2026", role: "Tech lead · team of 4",
      desc: "A Model Context Protocol server exposing 13 typed tools that let AI agents such as Claude search, recommend and curate YouTube videos.",
      tags: ["Python", "MCP", "Pydantic", "Pytest", "GitHub Actions"],
      stats: [{ n: 1141, label: "passing tests" }, { n: 98.4, dec: 1, suf: "%", label: "code coverage" }, { n: 13, label: "typed tools" }],
      did: [
        "Led a team of 4 as tech lead and shipped v1.0.0.",
        "Engineered the server core: typed tool schemas, structured error handling, logging, a CLI, and a human-in-the-loop confirmation gate before any write to a user's YouTube account.",
        "Built cross-platform CI/CD (Linux, macOS, Windows) with linting and secret scanning.",
      ],
    },
    {
      key: "traffic", title: "Traffic Flow Forecasting", subtitle: "Freeway traffic, 15 and 60 minutes ahead",
      dates: "Nov 2026", role: "Machine learning · team of 4",
      desc: "Forecasting freeway traffic for 100 sensors by benchmarking 9 machine learning models on 3 years of time-series data, delivered through a Streamlit app.",
      tags: ["Python", "Scikit-learn", "LightGBM", "Pandas", "Streamlit"],
      stats: [{ n: 26.7, dec: 1, suf: "%", label: "lower error, 15 min" }, { n: 22.0, dec: 1, suf: "%", label: "lower error, 60 min" }, { n: 9, label: "models benchmarked" }],
      did: [
        "Owned data preprocessing: sensor selection, cleaning and imputation.",
        "Built the baseline models and the Decision Tree model, and did the error analysis.",
        "LightGBM cut error by 26.7% (15 min) and 22.0% (60 min) over the best baseline.",
      ],
    },
    {
      key: "banking", title: "Online Banking System", subtitle: "Spring Boot REST backend",
      dates: null, role: "Backend · team of 3",
      desc: "A Spring Boot backend exposing 15 RESTful endpoints for accounts, deposits, withdrawals, and loan and credit card requests.",
      tags: ["Java", "Spring Boot", "REST API", "Maven", "Postman"],
      stats: [{ n: 15, label: "REST endpoints" }, { n: 3, label: "person team" }],
      did: [
        "Implemented the admin controller and service layers for transaction history and request approvals.",
        "JSON persistence through Jackson; validated every endpoint in Postman.",
      ],
    },
  ].filter((p) => DATA[p.key]);

  /* ------------------------------------------------------------
     helpers
  ------------------------------------------------------------ */
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtDate = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const monthYear = (iso) => new Date(iso).toLocaleDateString("en-GB", { month: "short", year: "numeric" });
  const fmtSize = (b) => (b < 1024 ? b + " B" : b < 1048576 ? (b / 1024).toFixed(1) + " KB" : (b / 1048576).toFixed(1) + " MB");
  const encPath = (p) => p.split("/").map(encodeURIComponent).join("/");
  const rawUrl = (d, p) => `https://raw.githubusercontent.com/${d.repo}/${d.branch}/${encPath(p)}`;
  const blobUrl = (d, p) => `https://github.com/${d.repo}/blob/${d.branch}/${encPath(p)}`;
  const repoUrl = (d) => `https://github.com/${d.repo}`;
  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };

  const ICON = {
    arrow: '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
    github: '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>',
    folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
    file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
    chev: '<path d="m9 18 6-6-6-6"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    fit: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
  };
  const icon = (n, cls = "icon") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;

  /* ------------------------------------------------------------
     file types (colour coding for the maps)
  ------------------------------------------------------------ */
  const TYPES = {
    code: { label: "Code", rgb: SOFT, exts: ["py", "java", "js", "ts", "mjs", "c", "cpp", "h", "go", "rs", "sh", "ps1"] },
    test: { label: "Tests", rgb: "52, 211, 153", exts: [] },
    notebook: { label: "Notebooks", rgb: "232, 121, 249", exts: ["ipynb"] },
    docs: { label: "Docs", rgb: "125, 211, 252", exts: ["md", "tex", "txt", "rst", "bib"] },
    data: { label: "Data", rgb: "251, 191, 36", exts: ["csv", "tsv", "parquet", "pkl", "pickle", "npy", "npz", "joblib", "h5", "zip", "gz", "feather"] },
    media: { label: "Media", rgb: "251, 113, 133", exts: ["png", "jpg", "jpeg", "gif", "svg", "webp", "pdf", "ico"] },
    config: { label: "Config", rgb: "161, 161, 182", exts: [] },
  };
  const extOf = (name) => (name.includes(".") ? name.split(".").pop().toLowerCase() : "");
  function fileType(path) {
    const name = path.split("/").pop().toLowerCase();
    const ext = extOf(name);
    if (TYPES.code.exts.includes(ext) && (/(^|\/)tests?\//.test(path) || /^test_|_test\.|tests?\.(py|java)$/.test(name))) return "test";
    for (const k in TYPES) if (TYPES[k].exts.includes(ext)) return k;
    return "config";
  }

  /* ------------------------------------------------------------
     repo tree: nested nodes, with single-folder chains compacted
     (like GitHub shows "src/main/java")
  ------------------------------------------------------------ */
  function buildTree(d) {
    if (d._root) return d._root;
    const root = { name: d.repo.split("/")[1], path: "", dir: true, children: new Map(), size: 0 };
    for (const [path, t, size] of d.tree) {
      const parts = path.split("/");
      let node = root;
      parts.forEach((part, i) => {
        const last = i === parts.length - 1;
        if (!node.children.has(part)) {
          node.children.set(part, { name: part, path: parts.slice(0, i + 1).join("/"), dir: !last || t === "t", children: new Map(), size: last ? size : 0 });
        }
        node = node.children.get(part);
      });
    }
    const finalize = (n) => {
      n.kids = [...n.children.values()].sort((a, b) => (b.dir - a.dir) || a.name.localeCompare(b.name, undefined, { numeric: true }));
      delete n.children;
      n.kids.forEach(finalize);
      while (n !== root && n.dir && n.kids.length === 1 && n.kids[0].dir) {
        const c = n.kids[0];
        n.name += "/" + c.name; n.path = c.path; n.kids = c.kids;
      }
    };
    finalize(root);
    const nodes = [];
    let maxDepth = 0;
    const walk = (n, depth, parent) => {
      n.depth = depth; n.parent = parent; maxDepth = Math.max(maxDepth, depth);
      nodes.push(n);
      n.kids.forEach((k) => walk(k, depth + 1, n));
      n.leaves = n.kids.length ? n.kids.reduce((s, k) => s + k.leaves, 0) : 1;
      n.total = n.dir ? n.kids.reduce((s, k) => s + k.total, 0) : n.size;
      n.fileCount = n.dir ? n.kids.reduce((s, k) => s + k.fileCount, 0) : 1;
      n.type = n.dir ? "dir" : fileType(n.path);
    };
    walk(root, 0, null);

    // radial layout: each subtree gets an angle span proportional to its size
    const weight = (n) => Math.pow(n.leaves, 0.8);
    const place = (n, a0, a1) => {
      n.angle = (a0 + a1) / 2;
      const r = Math.pow(n.depth / Math.max(maxDepth, 1), 0.8);
      n.ax = Math.cos(n.angle) * r * 1000;
      n.ay = Math.sin(n.angle) * r * 1000;
      const total = n.kids.reduce((s, k) => s + weight(k), 0);
      let a = a0;
      for (const k of n.kids) { const span = ((a1 - a0) * weight(k)) / total; place(k, a, a + span); a += span; }
    };
    place(root, -Math.PI / 2, Math.PI * 1.5);
    root.ax = root.ay = 0;
    forceLayout(nodes);
    d._root = root; d._nodes = nodes;
    d._files = nodes.filter((n) => !n.dir);
    d._dirs = nodes.filter((n) => n.dir).length - 1;
    return root;
  }

  // relaxes the radial layout into an organic constellation (run once per repo):
  // every node repels every other, each file/folder is held to its parent by a spring
  function forceLayout(nodes) {
    const N = nodes.length, ITER = 300;
    const x = new Float64Array(N), y = new Float64Array(N), fx = new Float64Array(N), fy = new Float64Array(N);
    const idx = new Map(nodes.map((n, i) => [n, i]));
    nodes.forEach((n, i) => { x[i] = n.ax * 0.4; y[i] = n.ay * 0.4; });
    const parent = nodes.map((n) => (n.parent ? idx.get(n.parent) : -1));
    const REP = 520, CUT2 = 150 * 150;
    for (let it = 0; it < ITER; it++) {
      const temp = 40 * (1 - it / ITER) + 1.5;
      fx.fill(0); fy.fill(0);
      for (let i = 0; i < N; i++) {
        for (let j = i + 1; j < N; j++) {
          const dx = x[i] - x[j], dy = y[i] - y[j], d2 = dx * dx + dy * dy + 0.01;
          if (d2 > CUT2) continue;
          const f = REP / d2;
          fx[i] += dx * f; fy[i] += dy * f; fx[j] -= dx * f; fy[j] -= dy * f;
        }
      }
      for (let i = 1; i < N; i++) {
        const p = parent[i];
        const dx = x[i] - x[p], dy = y[i] - y[p], d = Math.sqrt(dx * dx + dy * dy) + 0.01;
        const L = nodes[i].dir ? 34 : 12;
        const f = (d - L) * 0.22;
        fx[i] -= (dx / d) * f; fy[i] -= (dy / d) * f;
        fx[p] += (dx / d) * f; fy[p] += (dy / d) * f;
        fx[i] -= x[i] * 0.004; fy[i] -= y[i] * 0.004;          // gentle pull to the centre
      }
      for (let i = 1; i < N; i++) {
        const m = Math.hypot(fx[i], fy[i]);
        if (m > 0) { const k = Math.min(m, temp) / m; x[i] += fx[i] * k; y[i] += fy[i] * k; }
      }
    }
    // centre on the middle of the cloud, then scale so the outermost nodes (ignoring a few stragglers) sit at radius 1000
    let mx = 0, my = 0;
    for (let i = 0; i < N; i++) { mx += x[i] / N; my += y[i] / N; }
    for (let i = 0; i < N; i++) { x[i] -= mx; y[i] -= my; }
    const radii = Array.from(x, (v, i) => Math.hypot(v, y[i])).sort((a, b) => a - b);
    const R = radii[Math.floor(radii.length * 0.98)] || 1;
    nodes.forEach((n, i) => { n.ax = (x[i] / R) * 1000; n.ay = (y[i] / R) * 1000; n.angle = Math.atan2(n.ay, n.ax); });
  }

  /* ------------------------------------------------------------
     project cards (home page links, projects page selects)
  ------------------------------------------------------------ */
  function miniMap(canvas, d) {
    buildTree(d);
    const nodes = d._nodes.map((n) => ({ n, x: 0, y: 0, vx: 0, vy: 0 }));
    const index = new Map(nodes.map((m) => [m.n, m]));
    let sx = 1, sy = 1, cx = 0, cy = 0;
    const s = setupCanvas(canvas, ({ w, h }) => {
      cx = w / 2; cy = h / 2 - 4; sx = (w / 2 - 20) / 1000; sy = (h / 2 - 24) / 1000;
      for (const m of nodes) { m.x = cx + m.n.ax * sx; m.y = cy + m.n.ay * sy; }
    });
    const p = trackLocalPointer(canvas.closest(".project-card"));
    const label = `${d._files.length} files · ${d.commits.length} commits`;
    loopWhileVisible(canvas, (t) => {
      const { ctx, w, h } = s;
      const cr = canvas.getBoundingClientRect(), pr = canvas.closest(".project-card").getBoundingClientRect();
      const px = p.x - (cr.left - pr.left), py = p.y - (cr.top - pr.top);
      ctx.clearRect(0, 0, w, h);
      const wob = t / 2600;
      for (const m of nodes) {
        const hx = cx + m.n.ax * sx + Math.sin(wob + m.n.angle * 3) * 1.5;
        const hy = cy + m.n.ay * sy + Math.cos(wob + m.n.angle * 2) * 1.5;
        if (p.inside) {
          const dx = m.x - px, dy = m.y - py, dd = Math.hypot(dx, dy);
          if (dd < 46 && dd > 0.1) { const f = (1 - dd / 46) * 2.2; m.vx += (dx / dd) * f; m.vy += (dy / dd) * f; }
        }
        m.vx += (hx - m.x) * 0.06; m.vy += (hy - m.y) * 0.06;
        m.vx *= 0.8; m.vy *= 0.8;
        m.x += m.vx; m.y += m.vy;
      }
      ctx.lineWidth = 1;
      for (const m of nodes) {
        if (!m.n.parent) continue;
        const q = index.get(m.n.parent);
        ctx.strokeStyle = `rgba(${TEXT},${m.n.dir ? 0.16 : 0.07})`;
        ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(m.x, m.y); ctx.stroke();
      }
      for (const m of nodes) {
        const near = p.inside ? Math.max(0, 1 - Math.hypot(m.x - px, m.y - py) / 90) : 0;
        if (m.n.dir) {
          ctx.fillStyle = `rgba(${TEXT},${0.55 + near * 0.45})`;
          ctx.beginPath(); ctx.arc(m.x, m.y, m.n.depth === 0 ? 3.5 : 2, 0, 6.28); ctx.fill();
        } else {
          ctx.fillStyle = `rgba(${TYPES[m.n.type].rgb},${0.55 + near * 0.45})`;
          ctx.beginPath(); ctx.arc(m.x, m.y, 1.6 + near * 1.6, 0, 6.28); ctx.fill();
        }
      }
      ctx.font = "500 11px Geist Mono, monospace";
      ctx.fillStyle = `rgba(${TEXT},.6)`;
      ctx.fillText(label, 12, h - 12);
    });
  }

  function renderCards(container, mode, onSelect) {
    PROJECTS.forEach((pr, i) => {
      const d = DATA[pr.key];
      const date = pr.dates || monthYear(d.pushedAt);
      const titleLink = mode === "link"
        ? `<a class="stretched" href="projects.html#${pr.key}" data-cursor="Explore">${esc(pr.title)}</a>`
        : `<button class="stretched" type="button" data-cursor="Explore">${esc(pr.title)}</button>`;
      const card = el(`
        <article class="card project-card tilt blur-fade" data-tilt="5" data-key="${pr.key}" style="--d:${(0.48 + i * 0.05).toFixed(2)}s">
          <div class="project-visual">
            <canvas aria-hidden="true"></canvas>
            <a class="badge badge-solid" href="${repoUrl(d)}" target="_blank" rel="noopener" data-cursor="GitHub ↗">${icon("github")} Source</a>
          </div>
          <div class="project-body">
            <div class="project-top">
              <div><h3>${titleLink}</h3><time>${esc(date)} · ${esc(pr.role)}</time></div>
              ${icon("arrow")}
            </div>
            <p class="project-desc">${esc(pr.desc)}</p>
            <div class="badges">${pr.tags.map((t) => `<span class="badge">${esc(t)}</span>`).join("")}</div>
          </div>
        </article>`);
      container.appendChild(card);
      miniMap(card.querySelector("canvas"), d);
      S.bindTilt(card);
      if (mode === "select") card.querySelector(".stretched").addEventListener("click", () => onSelect(pr.key, true));
    });
    S.observeFade(container);
  }

  /* ------------------------------------------------------------
     syntax highlighting (small, regex based)
  ------------------------------------------------------------ */
  const KW = {
    py: "and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield match case self",
    java: "abstract boolean break byte case catch char class continue default do double else enum extends final finally float for if implements import instanceof int interface long new null package private protected public return short static super switch this throw throws try void while true false var record",
    js: "async await break case catch class const continue default delete do else export extends false finally for function if import in instanceof let new null return super switch this throw true try typeof undefined var void while yield of",
    sh: "if then else elif fi for while do done case esac function in export echo cd set local return",
    data: "true false null yes no on off",
  };
  const KW_SETS = Object.fromEntries(Object.entries(KW).map(([k, v]) => [k, new Set(v.split(" "))]));
  const LANG_OF_EXT = {
    py: "py", java: "java", c: "java", cpp: "java", h: "java", js: "js", mjs: "js", ts: "js", json: "data", yml: "data",
    yaml: "data", toml: "data", ini: "data", cfg: "data", sh: "sh", bash: "sh", ps1: "sh", cmd: "sh", xml: "xml", iml: "xml",
    html: "xml", svg: "xml", tex: "tex", python: "py", javascript: "js", typescript: "js", powershell: "sh", shell: "sh", console: "sh",
  };
  const RULES = {
    py: [["com", "#.*"], ["str", `"""[\\s\\S]*?"""|'''[\\s\\S]*?'''|[rbfu]?"(?:\\\\.|[^"\\\\\\n])*"|[rbfu]?'(?:\\\\.|[^'\\\\\\n])*'`], ["dec", "@[\\w.]+"]],
    java: [["com", "//.*|/\\*[\\s\\S]*?\\*/"], ["str", `"(?:\\\\.|[^"\\\\\\n])*"|'(?:\\\\.|[^'\\\\\\n])*'`], ["dec", "@\\w+"]],
    js: [["com", "//.*|/\\*[\\s\\S]*?\\*/"], ["str", "`(?:\\\\.|[^`\\\\])*`|\"(?:\\\\.|[^\"\\\\\\n])*\"|'(?:\\\\.|[^'\\\\\\n])*'"]],
    sh: [["com", "#.*"], ["str", `"(?:\\\\.|[^"\\\\])*"|'[^']*'`], ["dec", "\\$\\{?[\\w]+\\}?"]],
    data: [["com", "#.*"], ["key", "^\\s*\\[[^\\]\\n]+\\]|^\\s*-?\\s*[\\w.\"'-]+(?=\\s*[:=])"], ["str", `"(?:\\\\.|[^"\\\\\\n])*"|'[^'\\n]*'`]],
    xml: [["com", "<!--[\\s\\S]*?-->"], ["str", `"[^"]*"`], ["key", "</?[\\w:.-]+|/?>"]],
    tex: [["com", "%.*"], ["key", "\\\\[a-zA-Z]+"]],
  };
  const COMMON = [["num", "\\b\\d+(?:\\.\\d+)?\\b"], ["fn", "\\b[A-Za-z_]\\w*(?=\\s*\\()"], ["id", "\\b[A-Za-z_]\\w*\\b"]];
  const compiled = {};
  function highlight(code, lang) {
    lang = LANG_OF_EXT[lang] || lang;
    const rules = RULES[lang];
    if (!rules) return esc(code);
    const all = [...rules, ...(lang === "xml" || lang === "tex" ? [] : COMMON)];
    const re = compiled[lang] || (compiled[lang] = new RegExp(all.map(([, r]) => `(${r})`).join("|"), "gm"));
    re.lastIndex = 0;
    const kws = KW_SETS[lang] || new Set();
    let out = "", last = 0, m;
    while ((m = re.exec(code))) {
      if (m[0] === "") { re.lastIndex++; continue; }
      const gi = m.slice(1).findIndex((g) => g !== undefined);
      let cls = all[gi][0];
      if (cls === "id") cls = kws.has(m[0]) ? "kw" : /^[A-Z]/.test(m[0]) && lang !== "data" ? "ty" : "";
      else if (cls === "fn" && kws.has(m[0])) cls = "kw";
      out += esc(code.slice(last, m.index)) + (cls ? `<span class="t-${cls}">${esc(m[0])}</span>` : esc(m[0]));
      last = m.index + m[0].length;
    }
    return out + esc(code.slice(last));
  }

  /* ------------------------------------------------------------
     markdown (escaped first, so README HTML never runs)
  ------------------------------------------------------------ */
  const LIST_RE = /^\s*([-*+]|\d+[.)])\s+/;
  const indentOf = (line) => line.match(/^\s*/)[0].replace(/\t/g, "    ").length;

  function resolveUrl(u, ctx, isImage) {
    const raw = u.replace(/&amp;/g, "&");
    if (/^(https?:|mailto:)/i.test(raw)) return esc(raw);
    if (raw.startsWith("#")) return null;
    if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) return null;          // javascript:, data: and friends
    const parts = (raw.startsWith("/") ? raw.slice(1) : (ctx.base ? ctx.base + "/" : "") + raw).split("/");
    const outParts = [];
    for (const p of parts) { if (p === "..") outParts.pop(); else if (p && p !== ".") outParts.push(p); }
    const path = outParts.join("/").split(/[?#]/)[0];
    return esc(isImage ? rawUrl(ctx.d, decodeURIComponent(path)) : blobUrl(ctx.d, decodeURIComponent(path)));
  }

  function inline(text, ctx) {
    const codes = [];
    text = text.replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
    text = esc(text);
    text = text.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (_, alt, src) => {
      const u = resolveUrl(src, ctx, true);
      return u ? `<img src="${u}" alt="${alt}" loading="lazy">` : alt;
    });
    text = text.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (_, label, href) => {
      const u = resolveUrl(href, ctx, false);
      return u ? `<a href="${u}" target="_blank" rel="noopener">${label}</a>` : label;
    });
    text = text.replace(/&lt;(https?:\/\/[^\s&]+)&gt;/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
    text = text
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/__([^_]+)__/g, "<strong>$1</strong>")
      .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>")
      .replace(/(^|[\s(])_([^_\s][^_]*)_(?=[\s.,;:)!?]|$)/g, "$1<em>$2</em>")
      .replace(/~~([^~]+)~~/g, "<del>$1</del>");
    return text.replace(/\u0000(\d+)\u0000/g, (_, n) => `<code>${esc(codes[n])}</code>`);
  }

  function fence(lines, i) {
    const m = lines[i].match(/^\s*(```+|~~~+)\s*([\w+#.-]*)/);
    const buf = [];
    i++;
    while (i < lines.length && !lines[i].trim().startsWith(m[1])) buf.push(lines[i++]);
    const lang = (m[2] || "").toLowerCase();
    return { html: `<pre class="code-block"><code>${highlight(buf.join("\n"), lang)}</code></pre>`, i: i + 1 };
  }

  function list(lines, i, ctx) {
    const base = indentOf(lines[i]);
    const ordered = /^\s*\d+[.)]/.test(lines[i]);
    let html = ordered ? "<ol>" : "<ul>";
    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) {
        if (i + 1 < lines.length && LIST_RE.test(lines[i + 1]) && indentOf(lines[i + 1]) >= base) { i++; continue; }
        if (i + 1 < lines.length && lines[i + 1].trim() && indentOf(lines[i + 1]) > base) { i++; continue; }
        break;
      }
      const ind = indentOf(line);
      const m = line.match(/^\s*([-*+]|\d+[.)])\s+(.*)$/);
      if (!m || ind < base) break;
      if (ind > base) { const r = list(lines, i, ctx); html += r.html; i = r.i; continue; }
      let text = m[2], sub = "";
      i++;
      while (i < lines.length) {
        const l = lines[i];
        if (!l.trim()) {
          if (i + 1 < lines.length && lines[i + 1].trim() && indentOf(lines[i + 1]) > base && !(LIST_RE.test(lines[i + 1]) && indentOf(lines[i + 1]) <= base)) { i++; continue; }
          break;
        }
        if (LIST_RE.test(l) && indentOf(l) <= base) break;
        if (indentOf(l) <= base && !LIST_RE.test(l) && /^\s*(#|>|```|~~~|\|)/.test(l)) break;
        if (/^\s*(```|~~~)/.test(l)) { const r = fence(lines, i); sub += r.html; i = r.i; continue; }
        if (LIST_RE.test(l)) { const r = list(lines, i, ctx); sub += r.html; i = r.i; continue; }
        text += " " + l.trim(); i++;
      }
      const task = text.match(/^\[([ xX])\]\s+(.*)$/);
      const body = task ? `<span class="task">${task[1] === " " ? "☐" : "☑"}</span> ${inline(task[2], ctx)}` : inline(text, ctx);
      html += `<li>${body}${sub}</li>`;
    }
    return { html: html + (ordered ? "</ol>" : "</ul>"), i };
  }

  function markdown(src, ctx) {
    const lines = src.replace(/\r\n?/g, "\n").split("\n");
    let html = "", i = 0;
    const para = [];
    const flush = () => { if (para.length) { html += `<p>${inline(para.join(" "), ctx)}</p>`; para.length = 0; } };
    while (i < lines.length) {
      const line = lines[i];
      let m;
      if (/^\s*(```|~~~)/.test(line)) { flush(); const r = fence(lines, i); html += r.html; i = r.i; continue; }
      if (!line.trim()) { flush(); i++; continue; }
      if ((m = line.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/))) { flush(); const n = m[1].length; html += `<h${n}>${inline(m[2], ctx)}</h${n}>`; i++; continue; }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { flush(); html += "<hr>"; i++; continue; }
      if (/^\s*\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
        flush();
        const cells = (l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
        const head = cells(line);
        i += 2;
        let rows = "";
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
          rows += `<tr>${cells(lines[i]).map((c) => `<td>${inline(c, ctx)}</td>`).join("")}</tr>`;
          i++;
        }
        html += `<div class="table-wrap"><table><thead><tr>${head.map((c) => `<th>${inline(c, ctx)}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;
        continue;
      }
      if (/^\s*>/.test(line)) {
        flush();
        const buf = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ""));
        html += `<blockquote>${markdown(buf.join("\n"), ctx)}</blockquote>`;
        continue;
      }
      if (LIST_RE.test(line)) { flush(); const r = list(lines, i, ctx); html += r.html; i = r.i; continue; }
      if (/^\s*<\/?[a-zA-Z][^>]*>\s*$/.test(line) || /^\s*<(details|summary|p|div|img|br)\b/i.test(line)) {
        // raw HTML is never inserted: keep only its text
        flush();
        const text = line.replace(/<[^>]*>/g, "").trim();
        if (text) html += `<p>${inline(text, ctx)}</p>`;
        i++;
        continue;
      }
      para.push(line.trim());
      i++;
    }
    flush();
    return html;
  }

  /* ------------------------------------------------------------
     shared tooltip for the canvases
  ------------------------------------------------------------ */
  function makeTip(host) {
    const tip = el('<div class="ex-tip" role="status" hidden></div>');
    host.appendChild(tip);
    return {
      show(html, x, y) {
        tip.innerHTML = html;
        tip.hidden = false;
        const hw = host.clientWidth, tw = tip.offsetWidth;
        tip.style.left = clamp(x + 14, 6, hw - tw - 6) + "px";
        tip.style.top = Math.max(6, y - tip.offsetHeight - 12) + "px";
      },
      hide() { tip.hidden = true; },
    };
  }

  /* ------------------------------------------------------------
     view 1: the map (zoomable constellation of the repo)
  ------------------------------------------------------------ */
  function mapView(host, d, openFile) {
    buildTree(d);
    host.innerHTML = `
      <div class="map-tools">
        <label class="search">${icon("search")}<input type="search" placeholder="Find a file…" aria-label="Find a file in the map" /></label>
        <span class="note map-hint">scroll to zoom · drag to pan · click a file to read it</span>
        <button class="btn btn-outline map-fit" type="button">${icon("fit")} Fit</button>
      </div>
      <div class="map-stage"><canvas class="map-canvas" aria-label="Map of the files in ${esc(d.repo)}"></canvas></div>
      <div class="legend"></div>`;
    const canvas = host.querySelector("canvas");
    const stage = host.querySelector(".map-stage");
    const tip = makeTip(stage);
    const input = host.querySelector("input");
    const present = new Set(d._files.map((f) => f.type));
    host.querySelector(".legend").innerHTML = Object.entries(TYPES).filter(([k]) => present.has(k))
      .map(([k, t]) => `<span><i style="background:rgb(${t.rgb})"></i>${t.label} <b>${d._files.filter((f) => f.type === k).length}</b></span>`).join("")
      + `<span><i class="dir-dot"></i>Folders <b>${d._dirs}</b></span>`;

    const nodes = d._nodes.map((n) => ({ n, x: n.ax, y: n.ay, vx: 0, vy: 0, lit: 1 }));
    const byNode = new Map(nodes.map((m) => [m.n, m]));
    const cam = { s: 1, x: 0, y: 0 }, goal = { s: 1, x: 0, y: 0 };
    let fit = 1, query = "", hover = null;
    const ptr = { x: 0, y: 0, inside: false, down: false, dragged: false, sx: 0, sy: 0 };
    const s = setupCanvas(canvas, ({ w, h }) => {
      const prevFit = fit;
      fit = (Math.min(w, h) / 2 - 34) / 1000;
      if (Math.abs(cam.s - prevFit) < 1e-6 || prevFit === 1) { cam.s = goal.s = fit; cam.x = goal.x = cam.y = goal.y = 0; }
    });
    const toScreen = (x, y) => [s.w / 2 + cam.x + x * cam.s, s.h / 2 + cam.y + y * cam.s];
    const toWorld = (x, y) => [(x - s.w / 2 - cam.x) / cam.s, (y - s.h / 2 - cam.y) / cam.s];

    const local = (e) => { const r = canvas.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; };
    canvas.addEventListener("pointerenter", (e) => { local(e); ptr.inside = true; });
    canvas.addEventListener("pointerleave", () => { ptr.inside = false; ptr.down = false; hover = null; tip.hide(); });
    canvas.addEventListener("pointerdown", (e) => { local(e); ptr.down = true; ptr.dragged = false; ptr.sx = e.clientX; ptr.sy = e.clientY; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener("pointermove", (e) => {
      const ox = ptr.x, oy = ptr.y;
      local(e); ptr.inside = true;
      if (ptr.down && (ptr.dragged || Math.hypot(e.clientX - ptr.sx, e.clientY - ptr.sy) > 4)) {
        ptr.dragged = true;
        cam.x += ptr.x - ox; cam.y += ptr.y - oy; goal.x = cam.x; goal.y = cam.y;
      }
    });
    canvas.addEventListener("pointerup", (e) => {
      ptr.down = false;
      local(e);
      if (ptr.dragged) return;
      hover = pick();
      if (!hover) return;
      if (hover.n.dir) zoomTo(hover.n, hover.n.depth === 0 ? fit : fit * 2.6);
      else openFile(hover.n.path);
    });
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      local(e);
      const [wx, wy] = toWorld(ptr.x, ptr.y);
      const ns = clamp(goal.s * Math.exp(-e.deltaY * 0.0016), fit * 0.6, fit * 14);
      goal.s = ns;
      goal.x = ptr.x - s.w / 2 - wx * ns;
      goal.y = ptr.y - s.h / 2 - wy * ns;
    }, { passive: false });
    function zoomTo(n, scale) {
      goal.s = scale;
      goal.x = -n.ax * scale; goal.y = -n.ay * scale;
    }
    host.querySelector(".map-fit").addEventListener("click", () => { goal.s = fit; goal.x = goal.y = 0; });
    input.addEventListener("input", () => {
      query = input.value.trim().toLowerCase();
      if (!query) return;
      const hits = d._files.filter((f) => f.path.toLowerCase().includes(query));
      if (hits.length === 1) zoomTo(hits[0], fit * 4);
    });
    input.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      const hit = d._files.find((f) => f.path.toLowerCase().includes(query));
      if (hit) openFile(hit.path);
    });

    // nearest node on screen to the pointer
    function pick() {
      let best = 14, hit = null;
      for (const m of nodes) {
        const [x, y] = toScreen(m.x, m.y);
        const dd = Math.hypot(x - ptr.x, y - ptr.y) - radius(m.n);
        if (dd < best) { best = dd; hit = m; }
      }
      return hit;
    }
    const matches = (n) => !query || n.path.toLowerCase().includes(query) || n.name.toLowerCase().includes(query);
    const radius = (n) => (n.dir ? (n.depth === 0 ? 7 : clamp(2.5 + Math.sqrt(n.leaves) * 0.8, 3, 11)) : 2.6);

    loopWhileVisible(canvas, () => {
      const { ctx, w, h } = s;
      cam.s = lerp(cam.s, goal.s, 0.16); cam.x = lerp(cam.x, goal.x, 0.16); cam.y = lerp(cam.y, goal.y, 0.16);
      const zoom = cam.s / fit;
      const [mx, my] = toWorld(ptr.x, ptr.y);
      const reach = 70 / cam.s;

      // physics: spring to the layout, pushed away by the cursor
      for (const m of nodes) {
        if (ptr.inside && !ptr.down && m.n.depth > 0) {
          const dx = m.x - mx, dy = m.y - my, dd = Math.hypot(dx, dy);
          if (dd < reach && dd > 0.01) { const f = (1 - dd / reach) * 5 / cam.s; m.vx += (dx / dd) * f; m.vy += (dy / dd) * f; }
        }
        m.vx += (m.n.ax - m.x) * 0.07; m.vy += (m.n.ay - m.y) * 0.07;
        m.vx *= 0.78; m.vy *= 0.78;
        m.x += m.vx; m.y += m.vy;
        m.lit = lerp(m.lit, matches(m.n) ? 1 : 0.12, 0.15);
      }

      hover = ptr.inside && !ptr.dragged ? pick() : null;
      const lineage = new Set();
      for (let n = hover && hover.n; n; n = n.parent) lineage.add(n);

      ctx.clearRect(0, 0, w, h);
      for (const m of nodes) {
        if (!m.n.parent) continue;
        const q = byNode.get(m.n.parent);
        const [x1, y1] = toScreen(q.x, q.y), [x2, y2] = toScreen(m.x, m.y);
        const on = lineage.has(m.n);
        ctx.strokeStyle = on ? `rgba(${SOFT},.9)` : `rgba(${TEXT},${(m.n.dir ? 0.16 : 0.08) * m.lit})`;
        ctx.lineWidth = on ? 1.6 : 1;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
      const grow = clamp(Math.sqrt(zoom), 1, 2.4);
      for (const m of nodes) {
        const [x, y] = toScreen(m.x, m.y);
        if (x < -20 || y < -20 || x > w + 20 || y > h + 20) continue;
        const r = radius(m.n) * grow * (m === hover ? 1.5 : 1);
        if (m.n.dir) {
          ctx.fillStyle = "#14111c";
          ctx.strokeStyle = `rgba(${lineage.has(m.n) ? SOFT : TEXT},${0.35 + 0.55 * m.lit})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(x, y, r, 0, 6.28); ctx.fill(); ctx.stroke();
        } else {
          const rgb = TYPES[m.n.type].rgb;
          if (query && m.lit > 0.6) { ctx.fillStyle = `rgba(${rgb},.25)`; ctx.beginPath(); ctx.arc(x, y, r + 5, 0, 6.28); ctx.fill(); }
          ctx.fillStyle = `rgba(${rgb},${0.25 + 0.75 * m.lit})`;
          ctx.beginPath(); ctx.arc(x, y, r, 0, 6.28); ctx.fill();
        }
      }
      // labels: top folders always, deeper folders and files as you zoom in
      ctx.font = "500 11px Geist Mono, monospace";
      ctx.textBaseline = "middle";
      for (const m of nodes) {
        const n = m.n;
        const show = n.dir ? (n.depth <= 1 || zoom > 1.8) : zoom > 3.2 || (query && m.lit > 0.6 && zoom > 1.5);
        if (!show || m === hover) continue;
        const [x, y] = toScreen(m.x, m.y);
        if (x < -40 || y < -10 || x > w + 40 || y > h + 10) continue;
        const name = n.name.length > 26 ? "…" + n.name.slice(-25) : n.name;
        ctx.fillStyle = `rgba(${TEXT},${(n.dir ? 0.8 : 0.6) * m.lit})`;
        ctx.textAlign = Math.cos(n.angle) < -0.2 && n.depth > 0 ? "right" : "left";
        const off = (radius(n) * grow + 5) * (ctx.textAlign === "right" ? -1 : 1);
        if (n.depth > 0) ctx.fillText(name, x + off, y);
      }
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";

      if (hover) {
        const n = hover.n;
        const [x, y] = toScreen(hover.x, hover.y);
        const detail = n.dir ? `${n.fileCount} files · ${fmtSize(n.total)}` : `${TYPES[n.type].label} · ${fmtSize(n.size)}`;
        tip.show(`<b>${esc(n.path || d.repo)}</b><span>${detail} · click to ${n.dir ? "zoom in" : "open"}</span>`, x, y);
      } else {
        tip.hide();
      }
    });
  }

  /* ------------------------------------------------------------
     view 2: files (tree + live code viewer)
  ------------------------------------------------------------ */
  const IMAGE_EXT = ["png", "jpg", "jpeg", "gif", "webp", "svg", "ico"];
  const BINARY_EXT = ["pdf", "zip", "gz", "parquet", "pkl", "pickle", "joblib", "npy", "npz", "h5", "bin", "exe", "dll", "class", "jar", "so", "woff", "woff2", "ttf", "otf", "mp4", "mp3", "wav", "feather", "db", "sqlite"];
  const MAX_TEXT = 600 * 1024, MAX_NOTEBOOK = 4 * 1024 * 1024, MAX_LINES = 2500;
  const cache = new Map();

  async function fetchText(d, path) {
    const url = rawUrl(d, path);
    if (!cache.has(url)) {
      cache.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); }));
      cache.get(url).catch(() => cache.delete(url));
    }
    return cache.get(url);
  }

  function filesView(host, d, initialPath) {
    const root = buildTree(d);
    host.innerHTML = `
      <div class="files">
        <nav class="file-tree" aria-label="Files in ${esc(d.repo)}"></nav>
        <div class="viewer">
          <div class="viewer-head"><span class="crumbs"></span><span class="viewer-meta note"></span><a class="more-link viewer-gh" target="_blank" rel="noopener">GitHub ${icon("arrow")}</a></div>
          <div class="viewer-body"></div>
        </div>
      </div>`;
    const treeEl = host.querySelector(".file-tree");
    const body = host.querySelector(".viewer-body");
    const crumbs = host.querySelector(".crumbs");
    const meta = host.querySelector(".viewer-meta");
    const gh = host.querySelector(".viewer-gh");
    const rows = new Map();
    let current = null, token = 0;

    function addRows(parentEl, node) {
      for (const k of node.kids) {
        const li = document.createElement("li");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ft-row" + (k.dir ? " dir" : "");
        btn.style.setProperty("--depth", k.depth - 1);
        btn.innerHTML = k.dir
          ? `${icon("chev", "icon ft-chev")}${icon("folder")}<span>${esc(k.name)}</span>`
          : `<i class="ft-dot" style="background:rgb(${TYPES[k.type].rgb})"></i><span>${esc(k.name)}</span>`;
        btn.title = k.path;
        li.appendChild(btn);
        parentEl.appendChild(li);
        rows.set(k.path, { li, btn, node: k });
        if (k.dir) {
          const ul = document.createElement("ul");
          li.appendChild(ul);
          let built = false;
          const toggle = (open) => {
            if (open && !built) { addRows(ul, k); built = true; }
            li.classList.toggle("open", open);
            btn.setAttribute("aria-expanded", open);
          };
          btn.addEventListener("click", () => toggle(!li.classList.contains("open")));
          rows.get(k.path).toggle = toggle;
        } else {
          btn.addEventListener("click", () => open(k.path));
        }
      }
    }
    const ul = document.createElement("ul");
    treeEl.appendChild(ul);
    addRows(ul, root);

    function reveal(path) {
      // open every folder on the way to `path`
      let n = d._nodes.find((x) => x.path === path);
      const chain = [];
      for (let p = n && n.parent; p && p.depth > 0; p = p.parent) chain.unshift(p);
      chain.forEach((p) => rows.get(p.path) && rows.get(p.path).toggle(true));
      const row = rows.get(path);
      if (row) {
        rows.forEach((r) => r.btn.classList.remove("active"));
        row.btn.classList.add("active");
        const top = row.btn.offsetTop - treeEl.clientHeight / 3;
        treeEl.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
      }
    }

    async function open(path) {
      const node = d._nodes.find((x) => x.path === path);
      if (!node || node.dir) return;
      current = path;
      const my = ++token;
      reveal(path);
      crumbs.innerHTML = path.split("/").map((p, i, a) => (i === a.length - 1 ? `<b>${esc(p)}</b>` : esc(p))).join('<span class="sep">/</span>');
      meta.textContent = fmtSize(node.size);
      gh.href = blobUrl(d, path);
      const ext = extOf(node.name);
      const tooBig = (why) => {
        body.innerHTML = `<div class="viewer-empty">${why}<br><a class="btn btn-outline" href="${blobUrl(d, path)}" target="_blank" rel="noopener">${icon("github")} Open on GitHub</a></div>`;
      };
      if (IMAGE_EXT.includes(ext)) { body.innerHTML = `<div class="viewer-image"><img src="${esc(rawUrl(d, path))}" alt="${esc(node.name)}"></div>`; return; }
      if (BINARY_EXT.includes(ext)) return tooBig("This is a binary file, so it isn't shown here.");
      if (ext === "ipynb" ? node.size > MAX_NOTEBOOK : node.size > MAX_TEXT) return tooBig(`This file is ${fmtSize(node.size)}, too large to show here.`);
      body.innerHTML = `<div class="viewer-loading"><span></span><span></span><span></span></div>`;
      let text;
      try { text = await fetchText(d, path); }
      catch { if (my === token) tooBig("Couldn't load this file from GitHub right now."); return; }
      if (my !== token) return;
      const ctx = { d, base: path.split("/").slice(0, -1).join("/") };
      if (ext === "md") { body.innerHTML = `<article class="md">${markdown(text, ctx)}</article>`; return; }
      if (ext === "ipynb") {
        try {
          const nb = JSON.parse(text);
          const lang = (nb.metadata && nb.metadata.kernelspec && nb.metadata.kernelspec.language) || "py";
          body.innerHTML = `<article class="md notebook">${(nb.cells || []).map((c, i) => {
            const src = Array.isArray(c.source) ? c.source.join("") : c.source || "";
            if (!src.trim()) return "";
            return c.cell_type === "markdown"
              ? `<div class="nb-cell nb-md">${markdown(src, ctx)}</div>`
              : `<div class="nb-cell"><span class="nb-in">In [${c.execution_count ?? " "}]</span><pre class="code-block"><code>${highlight(src, lang)}</code></pre></div>`;
          }).join("")}</article>`;
        } catch { tooBig("This notebook couldn't be read."); }
        return;
      }
      const lines = text.split("\n");
      const cut = lines.length > MAX_LINES;
      const shown = cut ? lines.slice(0, MAX_LINES).join("\n") : text;
      const n = cut ? MAX_LINES : lines.length;
      body.innerHTML = `<div class="code-view"><pre class="gutter" aria-hidden="true">${Array.from({ length: n }, (_, i) => i + 1).join("\n")}</pre><pre class="code"><code>${highlight(shown, ext)}</code></pre></div>`
        + (cut ? `<div class="viewer-empty">Showing the first ${MAX_LINES} of ${lines.length} lines. <a class="contact-mail" href="${blobUrl(d, path)}" target="_blank" rel="noopener">See the rest on GitHub</a></div>` : "");
    }

    const readme = d._files.find((f) => /^readme\.md$/i.test(f.name) && f.depth === 1);
    open(initialPath || (readme ? readme.path : d._files[0].path));
    return { open };
  }

  /* ------------------------------------------------------------
     view 3: history (commit timeline you can scrub)
  ------------------------------------------------------------ */
  function historyView(host, d) {
    const commits = d.commits.map(([sha, author, date, msg]) => ({ sha, author, t: Date.parse(date), date, msg })).sort((a, b) => a.t - b.t);
    const counts = new Map();
    commits.forEach((c) => counts.set(c.author, (counts.get(c.author) || 0) + 1));
    const authors = [...counts.entries()].sort((a, b) => (b[0] === ME) - (a[0] === ME) || b[1] - a[1]).map(([a]) => a);
    const ROW = 30, TOP = 34, HIST = 70, L = 132;
    host.innerHTML = `
      <div class="history-stage"><canvas class="history-canvas" style="height:${TOP + authors.length * ROW + HIST + 30}px" aria-label="Commit timeline"></canvas></div>
      <div class="history-foot">
        <h4>Latest commits</h4>
        <ol class="commit-list">${commits.slice(-8).reverse().map((c) => `
          <li><a href="${repoUrl(d)}/commit/${c.sha}" target="_blank" rel="noopener"><code>${c.sha}</code></a>
            <span class="msg">${esc(c.msg)}</span>
            <span class="who${c.author === ME ? " me" : ""}">${esc(c.author)} · ${fmtDate(c.date)}</span></li>`).join("")}
        </ol>
      </div>`;
    const canvas = host.querySelector("canvas");
    const stage = host.querySelector(".history-stage");
    const tip = makeTip(stage);
    const p = trackLocalPointer(canvas);
    let t0 = commits[0].t, t1 = commits[commits.length - 1].t;
    const pad = Math.max((t1 - t0) * 0.03, 3600e3 * 6);
    t0 -= pad; t1 += pad;
    // stable vertical jitter so same-day commits don't stack on one dot
    const jitter = (sha) => ((parseInt(sha.slice(0, 4), 16) % 15) - 7) * 0.9;
    const s = setupCanvas(canvas);
    const DAY = 864e5;
    const perDay = new Map();
    commits.forEach((c) => { const k = Math.floor(c.t / DAY); perDay.set(k, (perDay.get(k) || 0) + 1); });
    const maxBin = Math.max(1, ...perDay.values());
    const start = performance.now();
    let hover = null;
    canvas.addEventListener("click", () => { if (hover) window.open(`${repoUrl(d)}/commit/${hover.sha}`, "_blank", "noopener"); });

    loopWhileVisible(canvas, (now) => {
      const { ctx, w, h } = s;
      const X = (t) => L + ((t - t0) / (t1 - t0)) * (w - L - 18);
      const replay = S.reducedMotion ? 1 : clamp((now - start) / 1600, 0, 1);
      const shownUntil = t0 + (t1 - t0) * (1 - Math.pow(1 - replay, 3));
      ctx.clearRect(0, 0, w, h);

      // lanes
      ctx.font = "500 12px Geist Mono, monospace";
      ctx.textBaseline = "middle";
      authors.forEach((a, i) => {
        const y = TOP + i * ROW + ROW / 2;
        ctx.fillStyle = a === ME ? `rgb(${SOFT})` : `rgba(${TEXT},.75)`;
        const name = a.length > 13 ? a.slice(0, 12) + "…" : a;
        ctx.fillText(name, 0, y);
        ctx.fillStyle = `rgba(${TEXT},.4)`;
        ctx.textAlign = "right";
        ctx.fillText(counts.get(a), L - 12, y);
        ctx.textAlign = "left";
        ctx.strokeStyle = `rgba(${TEXT},.07)`;
        ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(w - 10, y); ctx.stroke();
      });

      // daily histogram
      const day = DAY;
      const bins = new Map();
      commits.forEach((c) => { if (c.t <= shownUntil) { const k = Math.floor(c.t / day); bins.set(k, (bins.get(k) || 0) + 1); } });
      const base = TOP + authors.length * ROW + HIST + 6;
      const bw = Math.max(2, (X(t0 + day) - X(t0)) * 0.7);
      bins.forEach((n, k) => {
        const x = X(k * day + day / 2), bh = (n / maxBin) * (HIST - 14);
        ctx.fillStyle = `rgba(${ACCENT},.55)`;
        ctx.beginPath(); ctx.roundRect(x - bw / 2, base - bh, bw, bh, 2); ctx.fill();
      });
      ctx.fillStyle = `rgba(${TEXT},.45)`;
      ctx.fillText("per day", 0, base - 10);
      ctx.fillText(fmtDate(commits[0].date), L, base + 16);
      ctx.textAlign = "right";
      ctx.fillText(fmtDate(commits[commits.length - 1].date), w - 10, base + 16);
      ctx.textAlign = "left";

      // commits
      hover = null;
      let best = 12;
      const dots = [];
      for (const c of commits) {
        if (c.t > shownUntil) break;
        const x = X(c.t), y = TOP + authors.indexOf(c.author) * ROW + ROW / 2 + jitter(c.sha);
        dots.push([c, x, y]);
        if (p.inside) { const dd = Math.hypot(x - p.x, y - p.y); if (dd < best) { best = dd; hover = c; } }
      }
      for (const [c, x, y] of dots) {
        const mine = c.author === ME;
        ctx.fillStyle = c === hover ? "#fff" : mine ? `rgba(${SOFT},.95)` : `rgba(${TEXT},.42)`;
        ctx.beginPath(); ctx.arc(x, y, c === hover ? 5.5 : mine ? 3.6 : 3, 0, 6.28); ctx.fill();
      }

      // scrubber
      if (p.inside && p.x > L) {
        const t = t0 + ((p.x - L) / (w - L - 18)) * (t1 - t0);
        const upto = commits.filter((c) => c.t <= t).length;
        ctx.strokeStyle = `rgba(${SOFT},.5)`;
        ctx.setLineDash([3, 4]);
        ctx.beginPath(); ctx.moveTo(p.x, TOP - 6); ctx.lineTo(p.x, base); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = `rgb(${SOFT})`;
        ctx.textAlign = p.x > w - 170 ? "right" : "left";
        ctx.fillText(`${fmtDate(new Date(clamp(t, commits[0].t, commits[commits.length - 1].t)).toISOString())} · ${upto} commits`, p.x + (ctx.textAlign === "right" ? -8 : 8), TOP - 16);
        ctx.textAlign = "left";
      }
      ctx.textBaseline = "alphabetic";

      if (hover) {
        const x = X(hover.t), y = TOP + authors.indexOf(hover.author) * ROW + ROW / 2;
        tip.show(`<b>${esc(hover.msg)}</b><span>${hover.sha} · ${esc(hover.author)} · ${fmtDate(hover.date)}</span>`, x, y);
      } else tip.hide();
    });
  }

  /* ------------------------------------------------------------
     view 4: README
  ------------------------------------------------------------ */
  function readmeView(host, d) {
    host.innerHTML = `<article class="md readme">${markdown(d.readme, { d, base: "" })}</article>`;
  }

  /* ------------------------------------------------------------
     the explorer
  ------------------------------------------------------------ */
  function languageBar(d) {
    const entries = Object.entries(d.languages || {});
    const total = entries.reduce((s, [, b]) => s + b, 0) || 1;
    const colors = [SOFT, "232, 121, 249", "125, 211, 252", "251, 191, 36", "52, 211, 153"];
    return `<div class="stack-bar">${entries.map(([, b], i) => `<i style="width:${(b / total) * 100}%;background:rgb(${colors[i % colors.length]})"></i>`).join("")}</div>
      <div class="legend">${entries.map(([l, b], i) => `<span><i style="background:rgb(${colors[i % colors.length]})"></i>${esc(l)} <b>${((b / total) * 100).toFixed(1)}%</b></span>`).join("")}</div>`;
  }

  function contributors(d) {
    const list = d.contributors.length ? d.contributors : [[ME, d.commits.length]];
    const max = Math.max(...list.map(([, n]) => n));
    return `<ul class="contrib">${list.map(([login, n]) => `
      <li class="${login === ME ? "me" : ""}"><a href="https://github.com/${esc(login)}" target="_blank" rel="noopener">${esc(login)}</a>
        <span class="bar"><i style="width:${(n / max) * 100}%"></i></span><b>${n}</b></li>`).join("")}</ul>`;
  }

  const VIEWS = ["map", "files", "history", "readme"];
  function renderExplorer(root, key, initialView = "map") {
    const pr = PROJECTS.find((x) => x.key === key);
    const d = DATA[key];
    buildTree(d);
    const mine = d.commits.filter((c) => c[1] === ME).length;
    root.innerHTML = `
      <div class="card explorer-card">
        <div class="ex-head blur-fade">
          <div>
            <div class="note">${esc(d.repo)}</div>
            <h2 class="scramble">${esc(pr.title)}</h2>
            <p class="muted">${esc(pr.subtitle)} · ${esc(pr.role)}</p>
          </div>
          <a class="btn btn-outline magnetic" href="${repoUrl(d)}" target="_blank" rel="noopener" data-cursor="GitHub ↗">${icon("github")} View on GitHub</a>
        </div>
        <p class="ex-desc blur-fade" style="--d:.04s">${esc(pr.desc)}</p>
        <div class="ex-stats blur-fade" style="--d:.08s">
          ${pr.stats.map((st) => `<div class="metric"><b data-count="${st.n}" data-decimals="${st.dec || 0}" data-suffix="${st.suf || ""}">0</b><span>${esc(st.label)}</span></div>`).join("")}
          <div class="metric"><b data-count="${d.commits.length}">0</b><span>commits${mine && mine !== d.commits.length ? `, ${mine} mine` : ""}</span></div>
          <div class="metric"><b data-count="${d._files.length}">0</b><span>files in ${d._dirs} folders</span></div>
        </div>
        <div class="ex-grid blur-fade" style="--d:.12s">
          <div>
            <h4>What I did</h4>
            <ul class="bullets">${pr.did.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
          </div>
          <div>
            <h4>Languages</h4>
            ${languageBar(d)}
            <h4 style="margin-top:18px">Contributors</h4>
            ${contributors(d)}
          </div>
        </div>
        <div class="seg blur-fade" role="tablist" style="--d:.16s">
          <button role="tab" type="button" data-view="map" aria-selected="true">Map</button>
          <button role="tab" type="button" data-view="files" aria-selected="false">Files</button>
          <button role="tab" type="button" data-view="history" aria-selected="false">History</button>
          <button role="tab" type="button" data-view="readme" aria-selected="false">README</button>
        </div>
        <div class="ex-view" role="tabpanel"></div>
        <p class="note ex-note">Repo structure and history as of ${fmtDate("2026-12-20")}; file contents load live from GitHub.</p>
      </div>`;
    const view = root.querySelector(".ex-view");
    const tabs = [...root.querySelectorAll(".seg button")];
    const show = (name, arg) => {
      tabs.forEach((b) => b.setAttribute("aria-selected", b.dataset.view === name));
      history.replaceState(null, "", "#" + key + (name === "map" ? "" : "/" + name));
      view.dataset.view = name;
      view.innerHTML = "";
      if (name === "map") mapView(view, d, (path) => show("files", path));
      else if (name === "files") filesView(view, d, arg);
      else if (name === "history") historyView(view, d);
      else readmeView(view, d);
    };
    tabs.forEach((b) => b.addEventListener("click", () => show(b.dataset.view)));
    show(VIEWS.includes(initialView) ? initialView : "map");
    root.querySelectorAll(".magnetic").forEach(S.bindMagnetic);
    root.querySelectorAll(".scramble").forEach((h) => {
      h.addEventListener("pointerenter", () => S.scramble(h));
      if (!S.reducedMotion) S.scramble(h);
    });
    S.observeFade(root);
  }

  /* ------------------------------------------------------------
     wire up
  ------------------------------------------------------------ */
  const explorer = document.getElementById("explorer");
  document.querySelectorAll("[data-project-cards]").forEach((container) => {
    const mode = container.dataset.projectCards;
    const select = (key, fromClick, view) => {
      if (!explorer) return;
      container.querySelectorAll(".project-card").forEach((c) => c.classList.toggle("selected", c.dataset.key === key));
      renderExplorer(explorer, key, view);
      if (fromClick) explorer.scrollIntoView({ behavior: S.reducedMotion ? "auto" : "smooth", block: "start" });
    };
    renderCards(container, mode, select);
    if (mode === "select") {
      // #key or #key/view, e.g. #traffic/history
      const parseHash = () => { const [k, v] = decodeURIComponent(location.hash.slice(1)).split("/"); return { k, v }; };
      const { k: fromHash, v: view } = parseHash();
      const known = PROJECTS.some((p) => p.key === fromHash);
      select(known ? fromHash : PROJECTS[0].key, false, view);
      if (known) setTimeout(() => explorer.scrollIntoView({ block: "start" }), 60);
      addEventListener("hashchange", () => {
        const { k, v } = parseHash();
        if (PROJECTS.some((p) => p.key === k)) select(k, true, v);
      });
    }
  });
})();
