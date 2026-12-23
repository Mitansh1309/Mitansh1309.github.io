/* The three demos on the Projects page. */
class Demos extends Files {
  dm = {
    yTab: 'plan', topic: 'Linear algebra', total: 60, cap: 20, seed: '', ask: '', tool: '', out: [], sum: '', wait: false, end: '',
    sensor: 0, day: 0, h: 60, k: 64,
    role: 'customer', who: 1, amt: '500', msg: '', log: [], num: 0, reqs: [], deps: [], wds: [], people: [{ id: 1, name: 'Asha', bal: 10000 }, { id: 2, name: 'Ravi', bal: 500 }]
  };

  demo = [null, null, null];

  set(o) { Object.assign(this.dm, o); this.bump(); }

  loadDemo(i) {
    const file = ['youtube-demo', 'traffic-demo'][i];
    if (!file || (this.demo[i] && this.demo[i] !== 'bad')) return;
    this.demo[i] = 'wait';
    siteData(file).then((d) => {
      if (i === 0) {
        d.stop = new Set(d.stop);
        d.videos = d.videos.map((v) => ({ id: v[0], title: v[1], by: v[2], ch: v[3], dur: v[4], tags: v[5], desc: v[6], cat: v[7], topics: v[8], lang: v[9] }));
        for (const v of d.videos) v.doc = this.words(d, v.title, 3).concat(this.words(d, v.tags.join(' '), 2), this.words(d, v.desc, 1));
      }
      this.demo[i] = d; this.bump();
  }).catch(() => { this.demo[i] = 'bad'; this.bump(); });
  }

  words(d, text, times) {
    const list = text.normalize('NFKC').toLowerCase().replace(/https?:\/\/\S+/g, ' ').replace(/\d{1,2}:\d{2}(:\d{2})?/g, ' ').replace(/[^\p{L}\p{N}\p{M}_]+/gu, ' ').split(' ').filter((w) => w.length > 1 && !/^\d+$/.test(w) && !d.stop.has(w)).map((w) => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') && w !== 'matrices' ? w.slice(0, -1) : w));
    return Array.from({ length: times }, () => list).flat();
  }

  vectors(docs) {
    const df = new Map();
    for (const d of docs) for (const w of new Set(d)) df.set(w, (df.get(w) || 0) + 1);
    return docs.map((d) => {
      const v = new Map();
      for (const w of d) v.set(w, (v.get(w) || 0) + 1);
      let n = 0;
      for (const [w, c] of v) { const x = c * (Math.log((1 + docs.length) / (1 + df.get(w))) + 1); v.set(w, x); n += x * x; }
      n = Math.sqrt(n) || 1;
      for (const [w, x] of v) v.set(w, x / n);
      return v;
  });
  }

  dot(a, b) { let s = 0; for (const [w, x] of a) s += x * (b.get(w) || 0); return s; }

  hms(s) { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, z = String(Math.floor(s % 60)).padStart(2, '0'); return h ? h + ':' + String(m).padStart(2, '0') + ':' + z : m + ':' + z; }

  plan = () => {
    const d = this.demo[0], m = this.dm;
    if (!d || !d.videos) return;
    const len = m.total === 30 ? 'half an hour' : m.total === 60 ? 'one hour' : 'two hours', upper = m.total * 60, lower = Math.ceil(upper * 0.9);
    const ask = 'Plan ' + len + ' of ' + m.topic.toLowerCase().replace('indian', 'Indian').replace('python', 'Python') + (m.cap ? ', no video over ' + m.cap + ' minutes.' : '.');
    const q = this.words(d, m.topic, 1), pool = d.videos.filter((v) => q.some((w) => v.doc.includes(w)) && v.lang && (!m.cap || v.dur <= m.cap * 60));
    const vec = this.vectors([q, ...pool.map((v) => v.doc)]);
    let c = pool.map((v, i) => ({ v, cos: this.dot(vec[0], vec[i + 1]) })).sort((a, b) => b.cos - a.cos || (a.v.id < b.v.id ? -1 : 1));
    c.forEach((x, i) => { x.rel = 0.7 * x.cos + 0.3 * (1 - i / c.length); });
    c.sort((a, b) => (a.v.id < b.v.id ? -1 : 1));
    const picked = this.fit(c, lower, upper, 25).sort((a, b) => b.rel - a.rel), sum = picked.reduce((s, x) => s + x.v.dur, 0);
    this.set({ ask, tool: 'plan_playlist', end: '', wait: picked.length > 0, sum: picked.length ? picked.length + ' videos, ' + this.hms(sum) + ' in total. Nothing has been created yet.' : 'No set of videos fits those limits. Try a longer video limit or a shorter playlist.', out: picked.map((x) => ({ t: x.v.title, s: x.v.by, r: this.hms(x.v.dur) })) });
  };

  fit(c, lower, upper, most) {
    const U = Math.floor(upper / 10) + most, n = c.length, K = Math.min(most, n), w = c.map((x) => Math.ceil(x.v.dur / 10));
    const best = Array.from({ length: K + 1 }, () => new Float64Array(U + 1).fill(-1)), take = c.map(() => new Uint8Array((K + 1) * (U + 1)));
    best[0][0] = 0;
    for (let i = 0; i < n; i++) for (let k = Math.min(K, i + 1); k >= 1; k--) for (let u = U; u >= w[i]; u--) { const p = best[k - 1][u - w[i]]; if (p >= 0 && p + c[i].rel > best[k][u]) { best[k][u] = p + c[i].rel; take[i][k * (U + 1) + u] = 1; } }
    const ends = [];
    for (let k = 1; k <= K; k++) for (let u = Math.floor(lower / 10); u <= U; u++) if (best[k][u] > 0) ends.push([best[k][u], k, u]);
    ends.sort((a, b) => b[0] - a[0]);
    for (const [, k0, u0] of ends.slice(0, 400)) {
      let k = k0, u = u0; const got = [];
      for (let i = n - 1; i >= 0 && k > 0; i--) if (take[i][k * (U + 1) + u]) { got.push(c[i]); u -= w[i]; k--; }
      const sum = got.reduce((s, x) => s + x.v.dur, 0);
      if (k === 0 && u === 0 && sum >= lower && sum <= upper) return got;
    }
    return [];
  }

  similar = () => {
    const d = this.demo[0], m = this.dm;
    if (!d || !d.videos) return;
    const s = d.videos.find((v) => v.id === m.seed) || this.seeds(d)[0], pool = d.videos.filter((v) => v !== s && v.doc.some((w) => s.doc.includes(w))), vec = this.vectors([s.doc, ...pool.map((v) => v.doc)]);
    const list = pool.map((v, i) => {
      const all = new Set([...s.topics, ...v.topics]), same = s.topics.filter((t) => v.topics.includes(t)).length;
      const part = [['text', 0.75 * this.dot(vec[0], vec[i + 1])], ['cat', s.cat && s.cat === v.cat ? 0.05 : 0], ['topic', all.size ? 0.05 * same / all.size : 0], ['len', 0.05 * Math.max(0, 1 - Math.abs(Math.log(v.dur / s.dur)) / Math.log(10))], ['lang', 0.1 * (!s.lang || !v.lang ? 0.5 : s.lang === v.lang ? 1 : 0)]];
      const terms = [...vec[0]].filter(([w]) => vec[i + 1].has(w)).map(([w, x]) => [w, x * vec[i + 1].get(w)]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 3).map((x) => x[0]);
      const say = { text: 'shares the words ' + terms.join(', '), cat: 'same category', topic: 'same topic', len: 'similar length', lang: 'same language' };
      return { v, score: part.reduce((a, b) => a + b[1], 0), why: part.filter((p) => p[1] > 0.01).sort((a, b) => b[1] - a[1]).slice(0, 3).map((p) => say[p[0]]).join('; ') };
  }).sort((a, b) => b.score - a.score || (a.v.id < b.v.id ? -1 : 1));
    const per = {}, out = [];
    for (const x of list) { per[x.v.ch] = (per[x.v.ch] || 0) + 1; if (per[x.v.ch] <= 3) out.push(x); if (out.length === 5) break; }
    this.set({ ask: 'Find videos like "' + s.title + '".', tool: 'find_similar_videos', end: '', wait: false, sum: 'Five closest matches out of ' + pool.length + ' videos it looked at.', out: out.map((x) => ({ t: x.v.title, s: x.why[0].toUpperCase() + x.why.slice(1), r: Math.round(x.score * 100) + '%' })) });
  };

  seeds(d) { return d.videos.filter((v) => v.title.startsWith(this.dm.topic + ' |')).slice(0, 8); }

  bank(kind) {
    const m = this.dm, p = m.people.find((x) => x.id === m.who), n = Number(m.amt);
    if (!(n > 0) || !isFinite(n)) { this.set({ msg: 'Enter an amount above zero.' }); return; }
    const path = { dep: 'PUT /customer/deposit/', wd: 'PUT /customer/withdraw/', loan: 'POST /customer/request/loan/', card: 'POST /customer/request/creditcard/' }[kind] + p.id;
    let ok = true, code = '200 OK', body = null, note = '';
    if (kind === 'dep') { p.bal += n; body = { customerId: p.id, username: p.name, depositAmount: n }; m.deps.push(body); note = p.name + '\u2019s balance went up. Saved to customerDetails.json and Deposits.json.'; }
    else if (kind === 'wd') {
      if (p.bal - n < 0) { ok = false; code = '404 Not Found'; note = 'Refused: the balance is only ' + this.cash(p.bal) + '. Nothing changed.'; }
      else { p.bal -= n; body = { customerId: p.id, username: p.name, withdrawalAmount: n }; m.wds.push(body); note = p.name + '\u2019s balance went down. Saved to customerDetails.json and Withdrawals.json.'; }
    } else { const type = kind === 'loan' ? 'Loan' : 'CreditCard'; const r = { customerId: p.id, requestId: ++m.num, type, status: 'Pending', amount: n }; m.reqs.push(r); body = { ...r }; code = '201 Created'; note = 'The request is waiting for an admin. Switch to Admin to answer it.'; }
    this.say(path, code, ok, body, note);
  }

  decide(r, yes) {
    r.status = yes ? 'APPROVED' : 'REJECTED';
    this.say('PUT /admin/' + (yes ? 'approve/' : 'reject/') + r.customerId + '/' + r.type + '/' + r.requestId, '200 OK', true, 'Request ' + (yes ? 'Approved' : 'Rejected') + ' Successfully.', 'Saved to customerDetails.json and ' + (r.type === 'Loan' ? 'LoanRequests.json.' : 'CreditCardRequests.json.'));
  }

  look(what) {
    const m = this.dm, d = { customerDetails: m.people.map((p) => ({ customerId: p.id, username: p.name, balance: p.bal })), deposits: m.deps, withdrawals: m.wds }[what];
    this.say('GET /admin/' + what, d.length ? '200 OK' : '204 No Content', true, d.length ? d : null, d.length ? '' : 'There is nothing in this list yet.');
  }

  say(path, code, ok, body, note) { this.set({ msg: '', log: [{ path, code, cc: ok ? '#67e8f9' : '#ffb4a2', body: body == null ? '' : typeof body === 'string' ? body : JSON.stringify(body, null, 2), has: body != null, note }, ...this.dm.log].slice(0, 6) }); }

  cash(n) { return n.toLocaleString('en-IN', { maximumFractionDigits: 2 }); }

  trafficVals() {
    const D = this.demo[1], m = this.dm;
    if (!D || !D.days) return { tLines: false, tNote: D === 'bad' ? 'The forecasts could not be loaded here.' : 'Loading the forecasts', tSensors: [], tDays: [], tWhy: [], tTicks: [] };
    const s = D.data[m.day][m.sensor], a = s['15'], b = s[m.h], off = m.h === 15 ? D.off[0] : D.off[1], k = m.k, sc = b.sc[k];
    const pred = b.pred[k], act = b.actual[k], e = D.err[m.h], lo = pred == null ? null : Math.max(0, Math.round(pred + sc * e[0])), hi = pred == null ? null : Math.round(pred + sc * e[1]);
    const last = 95 + D.off[1], top = Math.max(...a.actual.filter((v) => v != null), ...b.pred.filter((v) => v != null), hi || 0) * 1.12;
    const X = (i) => (i / last * 1000).toFixed(1), Y = (v) => (300 - v / top * 300).toFixed(1);
    const line = (from, to) => { let p = '', pen = 'M'; for (let i = from; i <= to; i++) { const v = i <= 95 ? a.actual[i] : s['60'].actual[i - D.off[1]]; if (v == null) { pen = 'M'; continue; } p += pen + X(i) + ' ' + Y(v); pen = 'L'; } return p || 'M0 300'; };
    const clock = (i) => { const q = ((i * 15) % 1440 + 1440) % 1440; return String(Math.floor(q / 60)).padStart(2, '0') + ':' + String(q % 60).padStart(2, '0'); };
    const guess = m.h === 15 ? a.now[k] : b.mon[k], n = (v) => (v == null ? 'not known' : v.toLocaleString('en-US'));
    const why = b.why[k].map((v, i) => ({ v, name: D.groups[i] })).sort((p, q) => Math.abs(q.v) - Math.abs(p.v)).slice(0, 3), big = Math.max(1, ...why.map((w) => Math.abs(w.v)));
    return {
      tLines: true, tNote: '', tSensors: D.sensors.map((x, i) => ({ v: String(i), n: x })), tDays: D.days.map((x, i) => ({ n: x, on: i === m.day, pick: () => this.set({ day: i }) })),
      tPast: line(0, k - 1 < 0 ? 0 : k - 1), tNext: line(Math.max(0, k - 1), last), tNowX: X(k) / 10 + '%', tX: X(k + off) / 10 + '%', tY: pred == null ? '100%' : Y(pred) / 3 + '%', tLo: hi == null ? '100%' : Y(hi) / 3 + '%', tH: hi == null ? '0%' : (Y(lo) - Y(hi)) / 3 + '%',
      tTop: Math.round(top / 1.12).toLocaleString('en-US'), tClock: clock(k), tAt: clock(k + off) + ' to ' + clock(k + off + 1), tPred: n(pred), tRange: pred == null ? 'not known' : n(lo) + ' to ' + n(hi), tAct: n(act),
      tOff: pred == null || act == null ? 'not known' : n(Math.abs(pred - act)), tGuess: guess == null || act == null ? 'not known' : n(Math.abs(guess - act)), tGuessName: m.h === 15 ? 'Assuming nothing changes' : 'Using the 4-week average',
      tWhy: why.map((w) => ({ n: w.name, v: (w.v >= 0 ? '+' : '\u2212') + Math.abs(w.v).toLocaleString('en-US'), w: Math.abs(w.v) / big * 100 + '%', c: w.v >= 0 ? '#22d3ee' : '#8f95ab' }))
    };
  }

  demoVals() {
    const m = this.dm, d = this.demo[0], ready = !!(d && d.videos), i = this.state.sel, pp = m.people.find((x) => x.id === m.who);
    const tg = (list, key) => list.map(([v, n]) => ({ n, on: m[key] === v, pick: () => this.set({ [key]: v }) }));
    return {
      yReady: ready, yNote: ready ? '' : d === 'bad' ? 'The practice videos could not be loaded here.' : 'Loading the practice videos', yNot: !ready,
      yTabs: tg([['plan', 'Plan a playlist'], ['like', 'Find similar videos']], 'yTab'), yPlan: m.yTab === 'plan', yLike: m.yTab === 'like',
      topic: m.topic, onTopic: (e) => this.set({ topic: e.target.value, seed: '' }), topics: ['Linear algebra', 'Machine learning', 'Python basics', 'Guitar chords', 'Pasta cooking', 'Indian history'].map((n) => ({ n })),
      yTotals: tg([[30, '30 min'], [60, '1 hour'], [120, '2 hours']], 'total'), yCaps: tg([[10, '10 min'], [20, '20 min'], [0, 'No limit']], 'cap'),
      seed: m.seed, onSeed: (e) => this.set({ seed: e.target.value }), seedList: ready ? this.seeds(d).map((v) => ({ v: v.id, n: v.title.split(' | ')[1] })) : [],
      plan: this.plan, similar: this.similar, yHas: !!m.ask, yEmpty: !m.ask, ask: m.ask, tool: m.tool, sum: m.sum, yOut: m.out, wait: m.wait, end: m.end, hasEnd: !!m.end,
      yes: () => this.set({ wait: false, end: 'Confirmed. The real server would now create a private playlist. This demo stops here.' }), nope: () => this.set({ wait: false, end: 'Cancelled. Nothing was created.' }),
      ...(i === 1 ? this.trafficVals() : { tLines: false, tNote: '', tSensors: [], tDays: [], tWhy: [] }),
      tHs: tg([[15, '15 minutes'], [60, '60 minutes']], 'h'), tSensor: String(m.sensor), onSensor: (e) => this.set({ sensor: Number(e.target.value) }), tK: m.k, onK: (e) => this.set({ k: Number(e.target.value) }),
      roles: tg([['customer', 'Customer'], ['admin', 'Admin']], 'role'), isCust: m.role === 'customer', isAdm: m.role === 'admin', whos: tg(m.people.map((p) => [p.id, p.name]), 'who'), bal: this.cash(pp.bal), pname: pp.name,
      amt: m.amt, onAmt: (e) => this.set({ amt: e.target.value, msg: '' }), bmsg: m.msg, hasMsg: !!m.msg, dep: () => this.bank('dep'), wd: () => this.bank('wd'), loan: () => this.bank('loan'), card: () => this.bank('card'),
      waiting: m.reqs.filter((r) => r.status === 'Pending').map((r) => ({ t: m.people.find((p) => p.id === r.customerId).name + ' asks for a ' + (r.type === 'Loan' ? 'loan' : 'credit card') + ' of ' + this.cash(r.amount), ok: () => this.decide(r, true), no: () => this.decide(r, false) })), noWait: !m.reqs.some((r) => r.status === 'Pending'),
      seeAll: () => this.look('customerDetails'), seeDep: () => this.look('deposits'), seeWd: () => this.look('withdrawals'), log: m.log, noLog: !m.log.length
    };
  }
}
