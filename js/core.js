/* Which page is showing, the typed intro and the parser race. */
const PLACES = { '': ['home', 'intro'], about: ['me', 'intro'], experience: ['exp', 'intro'], projects: ['proj', 'intro'] };
const placeNow = () => PLACES[location.hash.slice(1)] || PLACES[''];

/* Loads data/<name>.js the first time it is needed. */
function siteData(name) {
  window.SITE_DATA = window.SITE_DATA || {};
  if (SITE_DATA[name]) return Promise.resolve(SITE_DATA[name]);
  return new Promise((done, fail) => {
    const tag = document.createElement('script');
    tag.src = 'data/' + name + '.js';
    tag.onload = () => done(SITE_DATA[name]);
    tag.onerror = fail;
    document.head.append(tag);
  });
}

class Core extends View {
  state = { page: this.props.page, sel: 0, query: '', tick: 0, tab: this.props.tab, typing: false, n: 0, full: '', ghost: '', race: 'idle', hits: 0, ms: 0, target: '', opts: [], miss: false };

  page = this.state.page;

  /* Gives each page its own address, so links, refresh and the Back button work. */
  remember(page, tab) {
    const spot = Object.keys(PLACES).find((k) => PLACES[k][0] === page && PLACES[k][1] === tab) || '';
    if (location.hash.slice(1) !== spot) history.pushState(null, '', spot ? '#' + spot : location.pathname + location.search);
  }

  go(page, tab = 'intro', fromHistory = false) {
    if (!fromHistory) this.remember(page, tab);
    if (page === this.page) { this.setState({ tab, typing: false }); return; }
    const prev = this.page;
    cancelAnimationFrame(this.gr);
    for (const b of this.b || []) for (const p of b.p) { p.fx = p.x; p.fy = p.y; }
    this.prev = prev; this.page = page; this.from = { ...this.pres }; this.q = 0; this.opening = 0;
    if (page === 'exp') this.ta = null;
    if (page === 'proj') this.load(this.state.sel);
    this.setState({ page, tab, typing: false, race: 'idle', ghost: prev });
    window.scrollTo(0, 0);
    requestAnimationFrame(() => this.rebuild());
  }

  goHome = () => this.go('home');

  goExp = () => this.go('exp');

  goAbout = () => this.go('me');

  goProj = () => this.go('proj');

  setIntro = (el) => { this.intro = el; };

  type() {
    if (this.dead) return;
    if (this.page !== 'home') return;
    if (!this.intro) { this.tr = requestAnimationFrame(() => this.type()); return; }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const full = this.intro.textContent.trim().slice(1, -1);
    this.setState({ typing: true, n: 0, full });
    let t0 = 0;
    const step = (now) => {
      if (this.dead || !this.state.typing) return;
      t0 = t0 || now + 700;
      const n = Math.min(full.length, Math.max(0, Math.floor((now - t0) / 26)));
      if (n >= full.length) { this.setState({ typing: false }); return; }
      if (n !== this.state.n) this.setState({ n });
      this.tr = requestAnimationFrame(step);
    };
    this.tr = requestAnimationFrame(step);
  }

  deal(prev) {
    const tags = ['PMID', 'AbstractText', 'Author', 'Journal', 'PubDate', 'Keyword', 'MeshHeading', 'ArticleTitle'];
    for (let i = tags.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [tags[i], tags[j]] = [tags[j], tags[i]]; }
    const opts = tags.slice(0, 6), pool = opts.filter((o) => o !== prev);
    return { opts, target: pool[Math.floor(Math.random() * pool.length)] };
  }

  startRace = () => {
    cancelAnimationFrame(this.gr);
    this.t0 = performance.now();
    this.setState({ race: 'run', hits: 0, ms: 0, miss: false, ...this.deal('') });
    const step = (now) => {
      if (this.dead || this.state.race !== 'run') return;
      if (now - this.t0 - this.state.ms > 60) this.setState({ ms: now - this.t0 });
      this.gr = requestAnimationFrame(step);
    };
    this.gr = requestAnimationFrame(step);
  };

  hit(tag) {
    const s = this.state;
    if (s.race !== 'run') return;
    if (tag !== s.target) { this.setState({ hits: Math.max(0, s.hits - 1), miss: true }); return; }
    if (s.hits + 1 >= 15) { cancelAnimationFrame(this.gr); this.setState({ race: 'done', hits: 15, ms: performance.now() - this.t0, miss: false }); return; }
    this.setState({ hits: s.hits + 1, miss: false, ...this.deal(tag) });
  }

  raceVals() {
    const s = this.state, t = s.ms / 1000, pc = (v) => (Math.min(1, v) * 100).toFixed(1) + '%', sec = (v) => v.toFixed(1) + ' s';
    let headline = 'Three lanes, one record', detail = 'Tap the tag you are asked for. A wrong tap costs you a field.';
    if (s.race === 'done') {
      if (t < 4.5) { headline = 'You beat both parsers in ' + sec(t); detail = 'That should not be possible. Nicely done.'; }
      else if (t < 30) { headline = 'You beat DOM/XPath by ' + sec(30 - t); detail = 'You finished in ' + sec(t) + '. SAX was still ' + (t / 4.5).toFixed(1) + ' times faster than you.'; }
      else { headline = 'Both parsers got there first'; detail = 'You finished in ' + sec(t) + '. DOM/XPath took 30.0 s and SAX took 4.5 s.'; }
    }
    return {
      running: s.race === 'run', notRunning: s.race !== 'run', startRace: this.startRace, headline, detail,
      cta: s.race === 'done' ? 'Race again' : 'Start the race',
      target: '<' + s.target + '>', tally: s.hits + ' of 15 fields', hint: s.miss ? 'Wrong tag, so you lost a field.' : 'Tap the matching tag.',
      opts: s.opts.map((o) => ({ label: '<' + o + '>', pick: () => this.hit(o) })),
      youW: pc(s.hits / 15), youT: sec(t), saxW: pc(t / 4.5), saxT: sec(Math.min(t, 4.5)), domW: pc(t / 30), domT: sec(Math.min(t, 30))
    };
  }
}
