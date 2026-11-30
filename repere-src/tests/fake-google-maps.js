// Fausse API Google Maps pour les tests de bout en bout (injectée avant le chargement de l'appli).
// Elle simule un quartier en grille de panoramas espacés de 10 m, avec quelques pièges :
//  - le panorama central n'a pas de lien vers l'est (le contrôleur doit passer par getPanorama) ;
//  - setPano remet le cap de la caméra sur celui du lien (pire cas : le contrôleur doit le restaurer).
(() => {
  const R = 6371008.8;
  const rad = (d) => (d * Math.PI) / 180;
  const deg = (r) => (r * 180) / Math.PI;

  class LatLng {
    constructor(a, b) {
      if (typeof a === 'object') {
        this._lat = typeof a.lat === 'function' ? a.lat() : a.lat;
        this._lng = typeof a.lng === 'function' ? a.lng() : a.lng;
      } else {
        this._lat = a;
        this._lng = b;
      }
    }
    lat() { return this._lat; }
    lng() { return this._lng; }
    toJSON() { return { lat: this._lat, lng: this._lng }; }
    equals(o) { return o && o.lat() === this._lat && o.lng() === this._lng; }
  }
  const toLL = (p) => (p instanceof LatLng ? p : new LatLng(p));

  const spherical = {
    computeOffset(from, distance, heading) {
      from = toLL(from);
      const d = distance / R, h = rad(heading), la = rad(from.lat()), lo = rad(from.lng());
      const la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(h));
      const lo2 = lo + Math.atan2(Math.sin(h) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(la2));
      return new LatLng(deg(la2), deg(lo2));
    },
    computeHeading(a, b) {
      a = toLL(a); b = toLL(b);
      const la1 = rad(a.lat()), la2 = rad(b.lat()), dl = rad(b.lng() - a.lng());
      const y = Math.sin(dl) * Math.cos(la2);
      const x = Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dl);
      const h = deg(Math.atan2(y, x));
      return h > 180 ? h - 360 : h; // comme Google : [-180, 180)
    },
    computeDistanceBetween(a, b) {
      a = toLL(a); b = toLL(b);
      const la1 = rad(a.lat()), la2 = rad(b.lat());
      const dla = la2 - la1, dlo = rad(b.lng() - a.lng());
      const s = Math.sin(dla / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dlo / 2) ** 2;
      return 2 * R * Math.asin(Math.sqrt(s));
    },
  };

  // ---------- Le monde simulé ----------
  const nodes = new Map(); // id -> { id, latLng, links: [{pano, heading}] }
  let gridCount = 0;
  const SIZE = 9, SPACING = 10;

  function createGrid(center) {
    const g = gridCount++;
    const half = Math.floor(SIZE / 2);
    const id = (x, y) => `g${g}_${x}_${y}`;
    for (let x = -half; x <= half; x++) {
      for (let y = -half; y <= half; y++) {
        const east = spherical.computeOffset(center, x * SPACING, 90);
        nodes.set(id(x, y), { id: id(x, y), latLng: spherical.computeOffset(east, y * SPACING, 0), links: [] });
      }
    }
    for (let x = -half; x <= half; x++) {
      for (let y = -half; y <= half; y++) {
        const n = nodes.get(id(x, y));
        for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
          const m = nodes.get(id(x + dx, y + dy));
          if (!m) continue;
          if (x === 0 && y === 0 && dx === 1) continue; // piège : pas de lien vers l'est au centre
          let h = spherical.computeHeading(n.latLng, m.latLng);
          if (h < 0) h += 360;
          n.links.push({ pano: m.id, heading: h, description: '' });
        }
      }
    }
    return nodes.get(id(0, 0));
  }

  function nearest(location, radius) {
    let best = null, bestD = Infinity;
    for (const n of nodes.values()) {
      const d = spherical.computeDistanceBetween(location, n.latLng);
      if (d < bestD) { best = n; bestD = d; }
    }
    return best && bestD <= radius ? best : null;
  }

  const fake = (window.__fake = { requests: [], setPanoCalls: [], nodes, panorama: null, map: null });

  // ---------- Événements ----------
  class MVC {
    constructor() { this.__l = {}; }
    addListener(name, fn) {
      (this.__l[name] ||= new Set()).add(fn);
      return { remove: () => this.__l[name]?.delete(fn) };
    }
    __emit(name, ...args) { for (const fn of [...(this.__l[name] || [])]) fn(...args); }
  }

  class StreetViewPanorama extends MVC {
    constructor(div, opts = {}) {
      super();
      this.div = div;
      this.opts = opts;
      this.pov = { heading: 0, pitch: 0, ...(opts.pov || {}) };
      this.node = null;
      fake.panorama = this;
      div.style.background = 'linear-gradient(#5b8fc7, #a9c6e8 55%, #6b6b6b 55%, #3d3d3d)';
      div.style.color = '#fff';
      div.style.font = '16px monospace';
      div.style.display = 'grid';
      div.style.placeItems = 'center';
      if (opts.pano) this.setPano(opts.pano);
    }
    render() {
      this.div.textContent = this.node
        ? `FAUX STREET VIEW · ${this.node.id} · cap ${Math.round(this.pov.heading)}°`
        : '';
    }
    setPano(id) {
      fake.setPanoCalls.push(id);
      const n = nodes.get(id);
      if (!n) return;
      const prev = this.node;
      setTimeout(() => {
        this.node = n;
        // Pire cas : la caméra se tourne vers le cap du déplacement.
        if (prev) {
          const link = prev.links.find((l) => l.pano === id);
          if (link) this.pov = { ...this.pov, heading: link.heading };
          this.__emit('pov_changed');
        }
        this.__emit('pano_changed');
        this.__emit('position_changed');
        this.__emit('links_changed');
        this.__emit('status_changed');
        this.render();
      }, 40);
    }
    getPano() { return this.node ? this.node.id : null; }
    getPosition() { return this.node ? this.node.latLng : null; }
    getLinks() { return this.node ? this.node.links.map((l) => ({ ...l })) : []; }
    getPov() { return { ...this.pov }; }
    setPov(p) {
      let h = p.heading % 360;
      if (h < 0) h += 360;
      this.pov = { heading: h, pitch: p.pitch ?? 0 };
      this.__emit('pov_changed');
      this.render();
    }
    getStatus() { return this.node ? 'OK' : 'ZERO_RESULTS'; }
    setOptions(o) { Object.assign(this.opts, o); }
    setVisible() {}
  }

  class StreetViewService {
    getPanorama(req) {
      fake.requests.push({ ...req, location: toLL(req.location).toJSON() });
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          const loc = toLL(req.location);
          let n = nearest(loc, req.radius ?? 50);
          // Une grande recherche (tirage d'un lieu au hasard) « trouve » un nouveau quartier.
          if (!n && (req.radius ?? 50) >= 100) n = createGrid(loc);
          if (!n) {
            const e = new Error('ZERO_RESULTS');
            e.code = 'ZERO_RESULTS';
            reject(e);
            return;
          }
          resolve({ data: { location: { pano: n.id, latLng: n.latLng, description: '' }, links: n.links } });
        }, 15);
      });
    }
  }

  // ---------- Carte (mini-carte) ----------
  class Data extends MVC {
    constructor() { super(); this.features = []; }
    addGeoJson(g) {
      const fs = (g.features || [g]).map((f) => ({ f, getProperty: (k) => f.properties?.[k], getId: () => f.id }));
      this.features.push(...fs);
      return fs;
    }
    setStyle() {}
    overrideStyle() {}
    revertStyle() {}
    forEach(fn) { this.features.forEach(fn); }
    remove() {}
  }
  class FakeMap extends MVC {
    constructor(div, opts = {}) {
      super();
      this.div = div;
      this.opts = opts;
      this.center = opts.center ? toLL(opts.center) : new LatLng(0, 0);
      this.zoom = opts.zoom ?? 2;
      this.data = new Data();
      fake.map = this;
      div.style.background = '#24344d';
      div.dataset.fakeMap = '1';
    }
    setCenter(c) { this.center = toLL(c); }
    getCenter() { return this.center; }
    panTo(c) { this.center = toLL(c); }
    setZoom(z) { this.zoom = z; }
    getZoom() { return this.zoom; }
    fitBounds() {}
    setOptions(o) { Object.assign(this.opts, o); }
    __click(lat, lng) { this.__emit('click', { latLng: new LatLng(lat, lng) }); }
  }
  class Marker extends MVC {
    constructor(o = {}) { super(); this.o = o; }
    setPosition(p) { this.o.position = p; }
    getPosition() { return this.o.position ? toLL(this.o.position) : null; }
    setMap(m) { this.o.map = m; }
    setIcon(i) { this.o.icon = i; }
    setOptions(o) { Object.assign(this.o, o); }
  }
  class Polyline extends Marker {
    setPath(p) { this.o.path = p; }
  }
  class LatLngBounds {
    constructor() { this.pts = []; }
    extend(p) { this.pts.push(toLL(p)); return this; }
  }

  window.google = {
    maps: {
      LatLng,
      LatLngBounds,
      Map: FakeMap,
      Marker,
      Polyline,
      StreetViewPanorama,
      StreetViewService,
      StreetViewPreference: { NEAREST: 'nearest', BEST: 'best' },
      StreetViewSource: { DEFAULT: 'default', OUTDOOR: 'outdoor', GOOGLE: 'google' },
      StreetViewStatus: { OK: 'OK', ZERO_RESULTS: 'ZERO_RESULTS', UNKNOWN_ERROR: 'UNKNOWN_ERROR' },
      SymbolPath: { CIRCLE: 0, FORWARD_CLOSED_ARROW: 1 },
      ControlPosition: {},
      geometry: { spherical },
      event: { clearInstanceListeners() {} },
    },
  };
})();
