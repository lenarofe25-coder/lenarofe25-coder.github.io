// Faux fournisseur d'images (remplace Mapillary) pour les tests de bout en bout.
// Injecté avant le chargement de l'appli via window.__repereProvider (voir src/streetview/provider.ts).
// Il simule un quartier en grille d'images espacées de 10 m, avec deux pièges :
//  - l'image centrale n'a pas de lien vers l'est (le contrôleur doit chercher une image autour) ;
//  - chaque déplacement tourne la caméra vers le cap du lien (pire cas : le contrôleur doit la remettre).
(() => {
  const R = 6371008.8;
  const rad = (d) => (d * Math.PI) / 180;
  const deg = (r) => (r * 180) / Math.PI;

  const offset = (from, distance, heading) => {
    const d = distance / R, h = rad(heading), la = rad(from.lat), lo = rad(from.lng);
    const la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(h));
    const lo2 = lo + Math.atan2(Math.sin(h) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(la2));
    return { lat: deg(la2), lng: deg(lo2) };
  };
  const headingTo = (a, b) => {
    const la1 = rad(a.lat), la2 = rad(b.lat), dl = rad(b.lng - a.lng);
    const h = deg(Math.atan2(Math.sin(dl) * Math.cos(la2), Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dl)));
    return (h + 360) % 360;
  };
  const distance = (a, b) => {
    const dla = rad(b.lat - a.lat), dlo = rad(b.lng - a.lng);
    const s = Math.sin(dla / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dlo / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(s));
  };

  // ---------- Le monde simulé ----------
  const nodes = new Map(); // id -> { id, lat, lng, links: [{ id, heading }] }
  let gridCount = 0;
  const SIZE = 9, SPACING = 10;

  function createGrid(center) {
    const g = gridCount++;
    const half = Math.floor(SIZE / 2);
    const id = (x, y) => `g${g}_${x}_${y}`;
    for (let x = -half; x <= half; x++) {
      for (let y = -half; y <= half; y++) {
        const p = offset(offset(center, x * SPACING, 90), y * SPACING, 0);
        nodes.set(id(x, y), { id: id(x, y), ...p, links: [] });
      }
    }
    for (let x = -half; x <= half; x++) {
      for (let y = -half; y <= half; y++) {
        const n = nodes.get(id(x, y));
        for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
          const m = nodes.get(id(x + dx, y + dy));
          if (!m) continue;
          if (x === 0 && y === 0 && dx === 1) continue; // piège : pas de lien vers l'est au centre
          n.links.push({ id: m.id, heading: headingTo(n, m) });
        }
      }
    }
    return nodes.get(id(0, 0));
  }

  const fake = (window.__fake = { requests: [], moveCalls: [], nodes, view: null });

  class FakeView {
    constructor(container, imageId, heading) {
      this.el = container;
      this.node = nodes.get(imageId) ?? null;
      this.pov = { heading, pitch: 0 };
      this.povCbs = new Set();
      this.imageCbs = new Set();
      fake.view = this;
      Object.assign(container.style, {
        background: 'linear-gradient(#5b8fc7, #a9c6e8 55%, #6b6b6b 55%, #3d3d3d)',
        color: '#fff', font: '16px monospace', display: 'grid', placeItems: 'center',
      });
      this.render();
    }
    render() {
      this.el.textContent = this.node ? `FAUSSE IMAGE 360° · ${this.node.id} · cap ${Math.round(this.pov.heading)}°` : '';
    }
    getImageId() { return this.node ? this.node.id : null; }
    getPosition() { return this.node ? { lat: this.node.lat, lng: this.node.lng } : null; }
    getLinks() { return this.node ? this.node.links.map((l) => ({ ...l })) : []; }
    getPov() { return { ...this.pov }; }
    setPov(p) {
      this.pov = { heading: ((p.heading % 360) + 360) % 360, pitch: p.pitch ?? 0 };
      this.povCbs.forEach((cb) => cb({ ...this.pov }));
      this.render();
    }
    moveTo(id) {
      fake.moveCalls.push(id);
      const n = nodes.get(id);
      if (!n) return Promise.resolve(false);
      const prev = this.node;
      return new Promise((resolve) => {
        setTimeout(() => {
          this.node = n;
          // Pire cas : la caméra se tourne vers le cap du déplacement.
          const link = prev?.links.find((l) => l.id === id);
          if (link) {
            this.pov = { ...this.pov, heading: link.heading };
            this.povCbs.forEach((cb) => cb({ ...this.pov }));
          }
          this.imageCbs.forEach((cb) => cb(id));
          this.render();
          resolve(true);
        }, 40);
      });
    }
    onPovChange(cb) { this.povCbs.add(cb); return () => this.povCbs.delete(cb); }
    onImageChange(cb) { this.imageCbs.add(cb); return () => this.imageCbs.delete(cb); }
    destroy() { this.povCbs.clear(); this.imageCbs.clear(); this.el.textContent = ''; }
  }

  window.__repereProvider = {
    name: 'Faux fournisseur',
    isConfigured: () => true,
    createView: (container, { imageId, heading }) =>
      new Promise((resolve) => setTimeout(() => resolve(new FakeView(container, imageId, heading)), 20)),
    searchImages: ([w, s, e, n], limit = 20) => {
      const center = { lat: (s + n) / 2, lng: (w + e) / 2 };
      const halfSize = Math.round(distance({ lat: s, lng: center.lng }, { lat: n, lng: center.lng }) / 2);
      fake.requests.push({ bbox: [w, s, e, n], center, halfSize, limit });
      return new Promise((resolve) => {
        setTimeout(() => {
          let hits = [...nodes.values()].filter((p) => p.lng >= w && p.lng <= e && p.lat >= s && p.lat <= n);
          // Une grande recherche (tirage d'un lieu au hasard) « trouve » un nouveau quartier.
          if (!hits.length && halfSize >= 200) hits = [createGrid(center)];
          resolve(hits.slice(0, limit).map((p) => ({ id: p.id, lat: p.lat, lng: p.lng })));
        }, 15);
      });
    },
  };
})();
