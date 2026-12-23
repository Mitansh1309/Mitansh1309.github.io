/* The file browser on the Projects page. Files come from GitHub, or from the jsDelivr copy of GitHub when GitHub does not answer. */
class Files extends Dots {
  repos = [
    { name: 'Mitansh1309/yvi-mcp', repo: 'https://github.com/Mitansh1309/yvi-mcp' },
    { name: 'praneethem/Traffic-Prediction', repo: 'https://github.com/praneethem/Traffic-Prediction' },
    { name: 'Mitansh1309/ONLINE-BANKING-SYSTEM', repo: 'https://github.com/Mitansh1309/ONLINE-BANKING-SYSTEM' }
  ];

  db = [null, null, null];

  /* Where files come from, in the order they are tried. The last one that worked goes first next time. */
  sources = [
    (name, path) => 'https://raw.githubusercontent.com/' + name + '/main/' + path,
    (name, path) => 'https://cdn.jsdelivr.net/gh/' + name + '@main/' + path
  ];

  good = 0;

  /* Downloads one file, or only its first `most` bytes. Gives up on a source that is silent for 6 seconds and tries the next. */
  async grab(name, path, most = Infinity) {
    let problem;
    for (let n = 0; n < this.sources.length * 2; n++) {
      const pick = (this.good + n) % this.sources.length, stop = new AbortController();
      let timer = setTimeout(() => stop.abort(), 6000);
      try {
        const answer = await fetch(this.sources[pick](name, path), { signal: stop.signal });
        if (!answer.ok) throw new Error(answer.status);
        const body = answer.body.getReader(), parts = [];
        let size = 0, cut = false;
        for (;;) {
          const { done, value } = await body.read();
          if (done) break;
          clearTimeout(timer); timer = setTimeout(() => stop.abort(), 6000);
          parts.push(value); size += value.length;
          if (size > most) { cut = true; body.cancel().catch(() => {}); break; }
        }
        this.good = pick;
        return { blob: new Blob(parts), cut };
      } catch (e) { problem = e; } finally { clearTimeout(timer); }
    }
    throw problem;
  }

  /* The newest file list comes from GitHub, once per visit. If GitHub says no, the saved list in data/file-lists.js is used. */
  async fileList(i) {
    const name = this.repos[i].name, key = 'files:' + name;
    try { const saved = sessionStorage.getItem(key); if (saved) return JSON.parse(saved); } catch { /* storage can be switched off */ }
    try {
      const answer = await fetch('https://api.github.com/repos/' + name + '/git/trees/main?recursive=1', { signal: AbortSignal.timeout(5000) });
      if (!answer.ok) throw new Error(answer.status);
      const list = (await answer.json()).tree.filter((f) => f.type === 'blob').map((f) => [f.path, f.size]);
      try { sessionStorage.setItem(key, JSON.stringify(list)); } catch { /* storage can be switched off */ }
      return list;
    } catch { return (await siteData('file-lists'))[i]; }
  }

  kindOf(path) {
    const ext = path.split('.').pop().toLowerCase();
    if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) return 'i';
    if (['joblib', 'parquet', 'zip', 'pkl', 'xlsx', 'class', 'jar'].includes(ext)) return 'x';
    if (ext === 'docx') return 'w';
    return ext === 'md' ? 'm' : ext === 'ipynb' ? 'n' : 't';
  }

  setReader = (el) => { this.reader = el; };

  find = (e) => this.setState({ query: e.target.value });

  bump() { if (!this.dead) this.setState((s) => ({ tick: s.tick + 1 })); }

  load(i) {
    this.loadDemo(i);
    if (this.db[i] && this.db[i].st !== 'bad') return;
    const d = this.db[i] = { st: 'load', open: new Set(), view: null };
    this.fileList(i).then((list) => {
      d.files = list.slice().sort((a, b) => (a[0].toLowerCase() < b[0].toLowerCase() ? -1 : 1));
      const root = { path: '', dirs: new Map(), files: [] };
      for (const f of d.files) {
        const parts = f[0].split('/'); let n = root;
        parts.slice(0, -1).forEach((p, k) => { if (!n.dirs.has(p)) n.dirs.set(p, { path: parts.slice(0, k + 1).join('/'), dirs: new Map(), files: [] }); n = n.dirs.get(p); });
        n.files.push(f);
      }
      d.root = root; d.st = 'ok';
      this.openFile(i, 'README.md');
  }).catch(() => { d.st = 'bad'; this.bump(); });
  }

  async openFile(i, path) {
    const d = this.db[i], f = d.files.find((x) => x[0] === path);
    if (!f) { this.bump(); return; }
    const parts = path.split('/'), size = f[1] < 1024 ? f[1] + ' B' : f[1] < 1048576 ? (f[1] / 1024).toFixed(1) + ' KB' : (f[1] / 1048576).toFixed(1) + ' MB';
    const safe = parts.map(encodeURIComponent).join('/'), name = this.repos[i].name, kind = this.kindOf(path);
    for (let k = 1; k < parts.length; k++) d.open.add(parts.slice(0, k).join('/'));
    const v = d.view = { path, name: parts[parts.length - 1], sub: (parts.length > 1 ? parts.slice(0, -1).join(' / ') + ', ' : '') + size, kind: '', note: 'Loading file', nums: '', toks: [], blocks: [], img: '', href: this.repos[i].repo + '/blob/main/' + safe };
    if (this.reader) this.reader.scrollTop = this.reader.scrollLeft = 0;
    if (path.toLowerCase().endsWith('.pdf')) { window.open(v.href, '_blank', 'noopener'); v.note = 'This PDF opens on GitHub in a new tab. If nothing opened, use the link above.'; this.bump(); return; }
    if (kind === 'x') {
      const what = { joblib: 'This is a trained model', parquet: 'This is a table of data' }[path.split('.').pop().toLowerCase()] || 'This file is';
      v.note = what + ' saved in a format made for programs, so there is no text to read. You can download it on GitHub.'; this.bump(); return;
    }
    this.bump();
    try {
      const { blob, cut } = await this.grab(name, safe, kind === 't' ? 640000 : Infinity);
      if (kind === 'i') {
        if (d.view !== v) return;
        URL.revokeObjectURL(this.shownImg); this.shownImg = URL.createObjectURL(path.toLowerCase().endsWith('.svg') ? new Blob([blob], { type: 'image/svg+xml' }) : blob);
        v.kind = 'i'; v.img = this.shownImg; v.note = ''; this.bump(); return;
      }
      if (kind === 'w') { v.blocks = await this.word(blob); v.kind = 'm'; v.note = ''; this.bump(); return; }
      let text = (await blob.text()).replace(/\r\n?/g, '\n').replace(/\n+$/, '');
      v.note = '';
      if (!text) v.note = 'This file is empty.';
      else if (kind === 'm') { v.kind = 'm'; v.blocks = this.markdown(text); }
      else if (kind === 'n') { v.kind = 'm'; v.blocks = this.notebook(text); }
      else {
        let lines = text.split('\n');
        if (cut || lines.length > 1500 || text.length > 160000) { text = text.slice(0, 160000); lines = text.split('\n').slice(0, 1500); text = lines.join('\n'); v.note = 'Long file. This is the first part; the rest is on GitHub.'; }
        v.kind = 't'; v.nums = lines.map((_, k) => k + 1).join('\n'); v.toks = this.paint(text, path.split('.').pop().toLowerCase());
      }
    } catch { v.kind = ''; v.note = 'This file could not be loaded. You can still open it on GitHub.'; }
    this.bump();
  }

  paint(text, ext) {
    const words = {
      py: 'and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield match case self',
      java: 'abstract boolean break byte case catch char class continue default do double else enum extends false final finally float for if implements import instanceof int interface long new null package private protected public return static super switch this throw throws true try void while'
    };
    const hash = '#.*', slash = '//.*|/\\*[\\s\\S]*?\\*/', dq = '"(?:\\\\.|[^"\\\\\\n])*"', sq = "'(?:\\\\.|[^'\\\\\\n])*'";
    const kind = { py: 'py', java: 'java', json: 'json', toml: 'conf', yml: 'conf', yaml: 'conf', lock: 'conf', example: 'conf', ps1: 'conf', gitignore: 'conf', xml: 'xml', iml: 'xml', tex: 'tex' }[ext];
    const rule = { py: ['"""[\\s\\S]*?"""|' + hash, dq + '|' + sq], java: [slash, dq + '|' + sq], json: ['(?!)', dq], conf: [hash, dq + '|' + sq], xml: ['<!--[\\s\\S]*?-->', '"[^"]*"'], tex: ['%.*', '\\\\[a-zA-Z]+'] }[kind];
    if (!rule) return [{ t: text, c: '#d5d9e8' }];
    const kw = new Set((words[kind] || (kind === 'xml' || kind === 'tex' ? '' : 'true false null')).split(' '));
    const re = new RegExp('(' + rule[0] + ')|(' + rule[1] + ')|([A-Za-z_]\\w*)', 'g'), out = [];
    let last = 0, plain = '', m;
    const flush = () => { if (plain) out.push({ t: plain, c: '#d5d9e8' }); plain = ''; };
    while (out.length < 3500 && (m = re.exec(text))) {
      plain += text.slice(last, m.index); last = m.index + m[0].length;
      const c = m[1] ? '#8d94ac' : m[2] ? '#b9c4ff' : kw.has(m[0]) ? '#67e8f9' : '';
      if (c) { flush(); out.push({ t: m[0], c }); } else plain += m[0];
    }
    plain += text.slice(last); flush();
    return out;
  }

  block(o) { return { isH: false, isP: false, isL: false, isC: false, isT: false, isI: false, text: '', size: '17px', pad: '0px', mark: '', rows: [], src: '', ...o }; }

  /* Notebooks: notes, code, printed output and charts, in order. */
  notebook(text) {
    const join = (s) => (Array.isArray(s) ? s.join('') : s || ''), out = [];
    for (const cell of JSON.parse(text).cells) {
      if (cell.cell_type === 'markdown') { out.push(...this.markdown(join(cell.source))); continue; }
      if (join(cell.source).trim()) out.push(this.block({ isC: true, text: join(cell.source) }));
      for (const o of cell.outputs || []) {
        const png = o.data && o.data['image/png'], plain = join(o.text || (o.data && o.data['text/plain']));
        if (png) out.push(this.block({ isI: true, src: 'data:image/png;base64,' + join(png).replace(/\s/g, '') }));
        else if (plain.trim()) out.push(this.block({ isC: true, text: plain.slice(0, 3000) }));
      }
    }
    return out;
  }

  /* Word documents are zip files. This unpacks the text and shows its headings, paragraphs and tables. */
  async word(blob) {
    const all = new Uint8Array(await blob.arrayBuffer()), dv = new DataView(all.buffer);
    let end = all.length - 22; while (end > 0 && dv.getUint32(end, true) !== 0x06054b50) end--;
    let at = dv.getUint32(end + 16, true), xml = '';
    for (let n = dv.getUint16(end + 10, true); n > 0; n--) {
      const size = dv.getUint32(at + 20, true), nl = dv.getUint16(at + 28, true), head = dv.getUint32(at + 42, true);
      if (new TextDecoder().decode(all.subarray(at + 46, at + 46 + nl)) === 'word/document.xml') {
        const from = head + 30 + dv.getUint16(head + 26, true) + dv.getUint16(head + 28, true), part = new Blob([all.subarray(from, from + size)]);
        xml = await (dv.getUint16(at + 10, true) ? new Response(part.stream().pipeThrough(new DecompressionStream('deflate-raw'))) : part).text();
      }
      at += 46 + nl + dv.getUint16(at + 30, true) + dv.getUint16(at + 32, true);
    }
    const doc = new DOMParser().parseFromString(xml, 'text/xml'), B = this.block, out = [];
    const say = (el) => [...el.getElementsByTagName('*')].map((x) => (x.nodeName === 'w:t' ? x.textContent : x.nodeName === 'w:tab' || x.nodeName === 'w:br' ? ' ' : '')).join('').trim();
    const walk = (box) => {
      for (const el of box.children) {
        if (el.nodeName === 'w:tbl') {
          const rows = [...el.children].filter((x) => x.nodeName === 'w:tr').map((r, k) => ({ cells: [...r.children].filter((x) => x.nodeName === 'w:tc').map((c) => ({ v: say(c) })), w: k ? 400 : 600, c: k ? '#cfd4e4' : '#f4f5fb' }));
          out.push(B({ isT: true, rows }));
        } else if (el.nodeName === 'w:p') {
          const text = say(el), style = el.getElementsByTagName('w:pStyle')[0], m = style && /^(Title|Heading(\d))/i.exec(style.getAttribute('w:val'));
          if (!text) continue;
          if (m) out.push(B({ isH: true, text, size: ['30px', '24px', '20px'][(m[2] || 1) - 1] || '18px' }));
          else if (el.getElementsByTagName('w:numPr').length) out.push(B({ isL: true, text, mark: '\u2022' }));
          else out.push(B({ isP: true, text }));
        } else if (el.nodeName === 'w:sdt' || el.nodeName === 'w:sdtContent') walk(el);
      }
    };
    walk(doc.getElementsByTagName('w:body')[0]);
    return out;
  }

  markdown(src) {
    const clean = (s) => s.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/<(https?:[^>]+)>/g, '$1').replace(/<\/?[a-zA-Z][^>]*>/g, '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/(^|[\s(])[*_]([^*_\s][^*_]*)[*_](?=[\s.,;:)!?]|$)/g, '$1$2').replace(/&nbsp;/g, ' ').replace(/\\([|_*])/g, '$1').trim();
    const B = this.block;
    const L = src.replace(/^---\n[\s\S]*?\n---\n/, '').split('\n'), out = [];
    let i = 0, para = [];
    const flush = () => { const t = clean(para.join(' ')); if (t) out.push(B({ isP: true, text: t })); para = []; };
    while (i < L.length && out.length < 700) {
      const l = L[i]; let m;
      if ((m = l.match(/^\s*(```+|~~~+)/))) { flush(); const buf = []; i++; while (i < L.length && !L[i].trim().startsWith(m[1])) buf.push(L[i++]); i++; if (buf.join('').trim()) out.push(B({ isC: true, text: buf.join('\n') })); continue; }
      if ((m = l.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*$/))) { flush(); out.push(B({ isH: true, text: clean(m[2]), size: ['30px', '24px', '20px'][m[1].length - 1] || '18px' })); i++; continue; }
      if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|?\s*:?-{2,}/.test(L[i + 1] || '')) {
        flush(); const rows = [], cells = (x) => x.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => ({ v: clean(c) }));
        rows.push({ cells: cells(l), w: 600, c: '#f4f5fb' }); i += 2;
        while (i < L.length && /^\s*\|.*\|\s*$/.test(L[i])) rows.push({ cells: cells(L[i++]), w: 400, c: '#cfd4e4' });
        out.push(B({ isT: true, rows })); continue;
      }
      if ((m = l.match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/))) {
        flush(); let t = m[3]; i++;
        while (i < L.length && L[i].trim() && !/^\s*([-*+]|\d+[.)])\s+/.test(L[i]) && !/^\s*(#|```|\|)/.test(L[i])) t += ' ' + L[i++].trim();
        out.push(B({ isL: true, text: clean(t.replace(/^\[[ xX]\]\s+/, '')), mark: /\d/.test(m[2]) ? m[2] : '\u2022', pad: Math.min(3, Math.floor(m[1].length / 2)) * 22 + 'px' })); continue;
      }
      if (!l.trim() || /^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) flush(); else para.push(l.replace(/^\s*>\s?/, '').trim());
      i++;
    }
    flush();
    return out;
  }

  treeRows(i) {
    const d = this.db[i], q = this.state.query.trim().toLowerCase(), rows = [], cur = d.view && d.view.path;
    const file = (f, name, depth) => rows.push({ name, pad: 12 + depth * 18 + 'px', dir: false, shut: false, doc: true, cur: f[0] === cur, exp: undefined, pick: () => this.openFile(i, f[0]) });
    if (q) { for (const f of d.files) if (f[0].toLowerCase().includes(q)) { file(f, f[0], 0); if (rows.length >= 80) break; } return rows; }
    const walk = (n, depth) => {
      for (let [name, x] of n.dirs) {
        while (x.dirs.size === 1 && !x.files.length) { const [k, y] = [...x.dirs][0]; name += '/' + k; x = y; }
        const path = x.path, on = d.open.has(path), long = name.split('/');
        if (long.length > 3) name = '\u2026/' + long[long.length - 1];
        rows.push({ name, pad: 12 + depth * 18 + 'px', dir: on, shut: !on, doc: false, cur: undefined, exp: on, pick: () => { if (on) d.open.delete(path); else d.open.add(path); this.bump(); } });
        if (on) walk(x, depth + 1);
      }
      for (const f of n.files) file(f, f[0].split('/').pop(), depth);
    };
    walk(d.root, 0);
    return rows;
  }

  fileVals() {
    const i = this.state.sel, d = this.db[i], ok = !!d && d.st === 'ok', v = (ok && d.view) || { name: '', sub: '', kind: '', note: '', nums: '', toks: [], blocks: [], img: '', href: this.repos[i].repo };
    const live = this.state.page === 'proj' || this.state.ghost === 'proj', rows = ok && live ? this.treeRows(i) : [];
    return {
      repo: this.repos[i].repo, setReader: this.setReader, find: this.find, query: this.state.query, rows,
      count: ok ? d.files.length + ' files' : '', none: ok && !rows.length, fName: v.name || 'Files', fSub: v.sub, fHref: v.href, hasFile: !!v.name,
      isCode: v.kind === 't', isMd: v.kind === 'm', isImg: v.kind === 'i', isNote: !ok || !!v.note, fNote: ok ? v.note : d && d.st === 'bad' ? 'The files could not be loaded here. You can browse them on GitHub.' : 'Loading files',
      nums: v.nums, toks: v.toks, blocks: v.blocks, img: v.img
    };
  }
}
