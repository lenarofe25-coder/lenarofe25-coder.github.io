/* Version immersive : la salle se dessine au rythme du défilement (séquence d'images sur un canvas). */
(() => {
  "use strict";
  const COUNT = 97;                       // images assets/salle/001.webp → 097.webp (5 images/s, nettes, agrandies par IA)
  const src = (i) => `assets/salle/${String(i + 1).padStart(3, "0")}.webp`;
  const canvas = document.getElementById("stage");
  const veil = document.getElementById("veil");
  const shade = document.getElementById("shade");
  const texts = [...document.querySelectorAll(".glass")];
  const ctx = canvas.getContext("2d");
  const frames = new Array(COUNT);

  // Chargement progressif : une image sur 8 d'abord (aperçu immédiat), puis le reste.
  const order = [];
  for (let step of [8, 4, 2, 1]) for (let i = 0; i < COUNT; i += step) if (!order.includes(i)) order.push(i);
  let next = 0;
  function loadMore() {
    while (next < order.length && loadMore.active < 6) {
      const i = order[next++];
      const img = new Image();
      loadMore.active++;
      img.onload = img.onerror = () => { loadMore.active--; if (img.naturalWidth) frames[i] = img; dirty = true; loadMore(); };
      img.src = src(i);
    }
  }
  loadMore.active = 0;
  loadMore();

  // Image la plus proche déjà chargée
  function nearest(i) {
    for (let d = 0; d < COUNT; d++) {
      if (frames[i - d]) return frames[i - d];
      if (frames[i + d]) return frames[i + d];
    }
    return null;
  }

  let W = 0, H = 0;
  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.round(r.width * dpr); H = Math.round(r.height * dpr);
    canvas.width = W; canvas.height = H;
    dirty = true;
  }

  function cover(img, alpha) {
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    const w = img.naturalWidth * s, h = img.naturalHeight * s;
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, (W - w) / 2, (H - h) * 0.6, w, h);
  }

  // Fin de l'animation : quand la section « couple » a fini de défiler.
  let scrubEnd = 1;
  function measure() {
    const c = document.getElementById("couple");
    scrubEnd = Math.max(1, c.offsetTop + c.offsetHeight - innerHeight);
  }

  let shown = 0, dirty = true;
  function target() { return Math.min(1, Math.max(0, scrollY / scrubEnd)); }

  function draw(p) {
    const f = p * (COUNT - 1);
    const i = Math.floor(f), k = f - i;
    const a = nearest(i), b = frames[Math.min(COUNT - 1, i + 1)];
    if (!a) return;
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#fbf7ef"; ctx.fillRect(0, 0, W, H);
    cover(a, 1);
    if (b && k > 0.02) cover(b, k);       // fondu entre deux images : mouvement continu
    ctx.globalAlpha = 1;
    // Voile clair après l'animation pour que le formulaire reste lisible
    const after = Math.max(0, (scrollY - scrubEnd) / (innerHeight * 0.8));
    veil.style.opacity = Math.min(1, after).toFixed(3);
  }

  // L'illustration s'assombrit doucement quand un bloc de texte passe devant, puis s'éclaircit.
  let shadeNow = 0;
  function updateShade() {
    const vh = innerHeight;
    let v = 0;
    for (const el of texts) {
      const r = el.getBoundingClientRect();
      const overlap = Math.min(r.bottom, vh) - Math.max(r.top, 0);
      if (overlap > 0) v = Math.max(v, Math.min(1, overlap / (Math.min(r.height, vh) * 0.6)));
    }
    shadeNow += (v - shadeNow) * 0.15;
    shade.style.opacity = shadeNow.toFixed(3);
  }

  function frame() {
    updateShade();
    const t = target();
    // Petite inertie : l'image suit le doigt en douceur, sans à-coups.
    const d = t - shown;
    if (Math.abs(d) > 0.0004 || dirty) {
      shown += Math.abs(d) < 0.0004 ? d : d * 0.14;
      draw(shown);
      dirty = false;
    }
    requestAnimationFrame(frame);
  }

  addEventListener("resize", () => { resize(); measure(); });
  addEventListener("load", measure);
  resize(); measure();
  requestAnimationFrame(frame);

  // Après l'enveloppe : la page descend toute seule jusqu'à la date et au lieu (la salle se dessine en chemin).
  // Le moindre geste de l'invité (toucher, molette, clavier) arrête la descente.
  function autoScroll() {
    const card = document.querySelector("#invitation .card");
    if (!card) return;
    const r = card.getBoundingClientRect();
    const to = Math.max(0, r.top + scrollY + r.height / 2 - innerHeight / 2);
    const from = scrollY, dur = 3800;
    if (to <= from) return;
    const t0 = performance.now();
    let stop = false;
    const cancel = () => { stop = true; };
    const evs = ["touchstart", "wheel", "keydown", "mousedown"];
    evs.forEach((e) => addEventListener(e, cancel, { passive: true, once: true }));
    const ease = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
    (function step(now) {
      if (stop) return;
      const k = Math.min(1, (now - t0) / dur);
      window.scrollTo({ top: from + (to - from) * ease(k), behavior: "instant" });
      if (k < 1) requestAnimationFrame(step);
      else evs.forEach((e) => removeEventListener(e, cancel));
    })(t0);
  }

  document.addEventListener("invitation:open", () => {
    document.body.classList.add("is-opened");
    measure();
    if (window.__petals) window.__petals.start();
    // les prénoms apparaissent pendant que la page commence déjà à descendre vers « Plus que »
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) setTimeout(autoScroll, 700);
  });
})();
