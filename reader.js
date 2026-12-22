/* The file reader used on the projects page: a tree on the left, the file on the right.
   File lists and READMEs come from data/projects.js; file contents load from the public repos when opened. */
Site.reader = (() => {
  "use strict";
  const { $, say } = Site, DATA = window.PROJECT_DATA;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtSize = (b) => (b < 1024 ? b + " B" : b < 1048576 ? (b / 1024).toFixed(1) + " KB" : (b / 1048576).toFixed(1) + " MB");
  const encPath = (p) => p.split("/").map(encodeURIComponent).join("/");
  const rawUrl = (d, p) => `https://raw.githubusercontent.com/${d.repo}/${d.branch}/${encPath(p)}`;
  const blobUrl = (d, p) => `https://github.com/${d.repo}/blob/${d.branch}/${encPath(p)}`;
  const extOf = (name) => (name.includes(".") ? name.split(".").pop().toLowerCase() : "");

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

  /* ---------- the panel ---------- */
  const IMAGE = ["png", "jpg", "jpeg", "gif", "webp", "svg", "ico"];
  const BINARY = ["pdf", "zip", "gz", "parquet", "pkl", "pickle", "joblib", "npy", "npz", "h5", "bin", "exe", "dll", "class", "jar", "so", "woff", "woff2", "ttf", "otf", "mp4", "mp3", "wav", "feather", "db", "sqlite"];
  const MAX_TEXT = 600 * 1024, MAX_NOTEBOOK = 4 * 1024 * 1024, MAX_LINES = 2500;
  const I = { x: "M18 6 6 18M6 6l12 12", prev: "m15 18-6-6 6-6", next: "m9 18 6-6-6-6", list: "M3 6h18M3 12h18M3 18h18" };
  const btn = (id, name, cls = "") => `<button type="button" class="${cls}" data-do="${id}" aria-label="${name}" data-tip="${name}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[id]}"/></svg></button>`;
  const box = document.createElement("dialog"); box.className = "reader"; box.setAttribute("aria-label", "File reader");
  box.innerHTML = `<header>${btn("list", "Show the file list", "list")}<p></p>${btn("prev", "Previous file")}${btn("next", "Next file")}${btn("x", "Close")}</header><nav class="tree" aria-label="Files"></nav><div class="page" tabindex="0" autofocus></div>`;
  document.body.append(box);
  const title = $("p", box), tree = $(".tree", box), page = $(".page", box), cache = new Map();
  let key = null, files = [], at = 0, turn = 0, onOpen = null, onClose = null;

  function get(url) {
    if (!cache.has(url)) { const p = fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); }); cache.set(url, p); p.catch(() => cache.delete(url)); }
    return cache.get(url);
  }

  // long paths keep their first folder and the last two
  const short = (path) => { const p = path.split("/").slice(0, -1); return (p.length > 4 ? [p[0], "...", ...p.slice(-2)] : p).join(" / "); };

  // nested folders, with single-folder chains shown on one line
  function buildTree() {
    const root = { dirs: new Map(), files: [] };
    for (const f of files) { const parts = f.path.split("/"); let n = root; parts.slice(0, -1).forEach((p) => { if (!n.dirs.has(p)) n.dirs.set(p, { dirs: new Map(), files: [] }); n = n.dirs.get(p); }); n.files.push(f); }
    const draw = (n, depth) => {
      let h = "";
      for (let [name, d] of n.dirs) { while (d.dirs.size === 1 && !d.files.length) { const [k, v] = [...d.dirs][0]; name += "/" + k; d = v; } h += `<details style="--d:${depth}"><summary>${esc(name)}</summary>${draw(d, depth + 1)}</details>`; }
      for (const f of n.files) h += `<button type="button" style="--d:${depth}" data-path="${esc(f.path)}">${esc(f.path.split("/").pop())}</button>`;
      return h;
    };
    tree.innerHTML = draw(root, 0);
  }

  const note = (text, path) => { page.innerHTML = `<div class="msg"><p>${text}</p><a class="btn" href="${blobUrl(DATA[key], path)}">Open it on GitHub</a></div>`; };
  async function show(path) {
    const d = DATA[key]; at = files.findIndex((f) => f.path === path); if (at < 0) return; const f = files[at], mine = ++turn, name = path.split("/").pop(), ext = extOf(name);
    title.innerHTML = `${esc(name)}<span>${esc(short(path) || d.repo.split("/")[1])}, ${fmtSize(f.size)}</span>`; box.classList.remove("files");
    tree.querySelectorAll("[aria-current]").forEach((b) => b.removeAttribute("aria-current"));
    const row = tree.querySelector(`[data-path="${CSS.escape(path)}"]`); if (row) { row.setAttribute("aria-current", "true"); for (let p = row.parentElement; p && p !== tree; p = p.parentElement) p.open = true; row.scrollIntoView({ block: "nearest" }); }
    page.scrollTop = 0; if (onOpen) onOpen(path);
    history.replaceState(null, "", `#${key}:${encodeURI(path)}`);
    if (IMAGE.includes(ext)) { page.innerHTML = `<img src="${esc(rawUrl(d, path))}" alt="${esc(name)}" style="max-width:100%">`; return; }
    if (BINARY.includes(ext)) return note("This is a data or binary file, so there's nothing to read here.", path);
    if (ext === "ipynb" ? f.size > MAX_NOTEBOOK : f.size > MAX_TEXT) return note(`This file is ${fmtSize(f.size)}, which is too big to show here.`, path);
    const ctx = { d, base: path.split("/").slice(0, -1).join("/") };
    let text; const readme = /^readme\.md$/i.test(path) && d.readme;
    if (readme) text = readme; else {
      page.innerHTML = "<p>Loading the file.</p>";
      try { text = await get(rawUrl(d, path)); } catch { if (mine === turn) note("The file didn't load. Check your connection and try again.", path); return; }
      if (mine !== turn) return;
    }
    if (ext === "md") { text = text.replace(/^---\n[\s\S]*?\n---\n/, "").replace(/<!--[\s\S]*?-->/g, ""); page.innerHTML = `<article class="md">${markdown(text, ctx)}</article>`; return; }
    if (ext === "ipynb") {
      try {
        const nb = JSON.parse(text), lang = (nb.metadata && nb.metadata.kernelspec && nb.metadata.kernelspec.language) || "py";
        page.innerHTML = `<article class="md">${(nb.cells || []).map((c) => { const src = Array.isArray(c.source) ? c.source.join("") : c.source || ""; return !src.trim() ? "" : c.cell_type === "markdown" ? `<div class="nb-cell">${markdown(src, ctx)}</div>` : `<div class="nb-cell"><span class="nb-in">In [${c.execution_count ?? " "}]</span><pre><code>${highlight(src, lang)}</code></pre></div>`; }).join("")}</article>`;
      } catch { note("This notebook couldn't be read.", path); }
      return;
    }
    const lines = text.split("\n"), n = Math.min(lines.length, MAX_LINES);
    page.innerHTML = `<div class="code-view"><pre class="gutter" aria-hidden="true">${Array.from({ length: n }, (_, i) => i + 1).join("\n")}</pre><pre class="code"><code>${highlight(lines.slice(0, n).join("\n"), ext)}</code></pre></div>${lines.length > n ? `<p>Showing the first ${n} of ${lines.length} lines.</p>` : ""}`;
  }

  box.addEventListener("click", (e) => {
    if (e.target === box && e.clientX < box.getBoundingClientRect().left) return box.close();
    const b = e.target.closest("[data-do]"), f = e.target.closest("[data-path]");
    if (f) return void show(f.dataset.path); if (!b) return;
    const go = { x: () => box.close(), list: () => box.classList.toggle("files"), prev: () => show(files[(at - 1 + files.length) % files.length].path), next: () => show(files[(at + 1) % files.length].path) }; go[b.dataset.do]();
  });
  box.addEventListener("close", () => { Site.cursorHost(document.body); document.documentElement.style.overflow = ""; history.replaceState(null, "", "#" + key); say(""); if (onClose) onClose(); });

  return {
    esc,
    open(k, path, hooks = {}) {
      onOpen = hooks.open; onClose = hooks.close; if (k !== key) { key = k; files = Site.filesOf(k); buildTree(); }
      if (!box.open) { box.showModal(); document.documentElement.style.overflow = "hidden"; Site.cursorHost(box); }
      show(path || (files.find((f) => /^readme\.md$/i.test(f.path)) || files[0]).path);
    },
  };
})();
