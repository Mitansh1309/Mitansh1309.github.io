/* Everything index.html can show or call, and the start of the site. */
class App extends Demos {
  values() {
    return {
      setIntro: this.setIntro, 
      setRoot: this.setRoot, setCv: this.setCv, setHStage: this.setHStage,
      setMHero: this.setMHero, setMStage: this.setMStage, setPHero: this.setPHero, ...this.fileVals(), ...(this.state.page === 'proj' || this.state.ghost === 'proj' ? this.demoVals() : {}),
      p0On: this.state.sel === 0, p0Pick: this.picks[0], p0Ref: this.boxRefs[0], p1On: this.state.sel === 1, p1Pick: this.picks[1], p1Ref: this.boxRefs[1], p2On: this.state.sel === 2, p2Pick: this.picks[2], p2Ref: this.boxRefs[2], goHome: this.goHome, goExp: this.goExp, goAbout: this.goAbout, goProj: this.goProj, setHero: this.setHero, setStage: this.setStage, homePage: this.state.page === 'home' || this.state.ghost === 'home', expPage: this.state.page === 'exp' || this.state.ghost === 'exp',
      projPage: this.state.page === 'proj' || this.state.ghost === 'proj', projGhost: this.state.page !== 'proj',
      projPos: this.state.page === 'proj' ? 'relative' : 'absolute', projPE: this.state.page === 'proj' ? 'auto' : 'none',
      mePage: this.state.page === 'me' || this.state.ghost === 'me', meGhost: this.state.page !== 'me',
      mePos: this.state.page === 'me' ? 'relative' : 'absolute', mePE: this.state.page === 'me' ? 'auto' : 'none',
      homeGhost: this.state.page !== 'home', expGhost: this.state.page !== 'exp',
      homePos: this.state.page === 'home' ? 'relative' : 'absolute', expPos: this.state.page === 'exp' ? 'relative' : 'absolute',
      homePE: this.state.page === 'home' ? 'auto' : 'none', expPE: this.state.page === 'exp' ? 'auto' : 'none', ...this.raceVals()
    };
  }

  mounted() {
    if (this.page === 'proj') this.load(this.state.sel);
    this.assemble();
    this.start();
    addEventListener('popstate', () => { const [page, tab] = placeNow(); this.go(page, tab, true); });
  }
}

history.scrollRestoration = 'manual';
const [page, tab] = placeNow();
new App({ page, tab }).mount(document.getElementById('site'), document.body);
