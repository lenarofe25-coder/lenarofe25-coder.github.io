/* Elsa & Eitan · invitation de mariage */
(() => {
  "use strict";

  // ---- Infos de l'événement : tout se modifie ici ----
  const EVENT = {
    title: "Mariage d'Elsa & Eitan",
    // Heure provisoire (19h, heure de Paris) : à remplacer quand les horaires seront connus.
    start: "2027-07-12T19:00:00+02:00",
    end: "2027-07-13T02:00:00+02:00",
    place: "InterContinental Paris Le Grand",
    address: "2 Rue Scribe, 75009 Paris, France",
    lat: 48.8713,
    lng: 2.3309,
  };

  const $ = (s) => document.querySelector(s);
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------------- Musique ----------------
  const music = $("#music");
  const musicBtn = $("#musicBtn");
  let fadeTimer;
  function fadeTo(target, ms = 1800) {
    clearInterval(fadeTimer);
    const start = music.volume, t0 = performance.now();
    fadeTimer = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      music.volume = start + (target - start) * k;
      if (k === 1) { clearInterval(fadeTimer); if (target === 0) music.pause(); }
    }, 40);
  }
  function playMusic() {
    music.volume = 0;
    const p = music.play();
    if (p) p.catch(() => setMusicState(false));
    fadeTo(0.85);
    setMusicState(true);
  }
  function setMusicState(on) {
    musicBtn.setAttribute("aria-pressed", String(on));
    musicBtn.setAttribute("aria-label", on ? "Couper la musique" : "Lancer la musique");
  }
  musicBtn.addEventListener("click", () => {
    if (music.paused) playMusic(); else { fadeTo(0, 600); setMusicState(false); }
  });
  // On coupe le son quand la page passe en arrière-plan, on le reprend au retour.
  let wasPlaying = false;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { wasPlaying = !music.paused; music.pause(); }
    else if (wasPlaying) music.play().catch(() => {});
  });

  // ---------------- Enveloppe ----------------
  // Déroulé : sceau (0 s) → rabat (0,15 s) → la carte sort (0,6 s → 1,8 s) → reste 1 s → fondu (2,8 s).
  const opening = $("#opening");
  const hero = $("#hero");
  const video = $("#heroVideo");
  const OPEN_FADE = reduceMotion ? 50 : 2800;
  let opened = false;

  function finishHero() {
    if (!hero || hero.classList.contains("is-done")) return;
    hero.classList.add("is-done");
    petals.start();
  }

  function openInvitation() {
    if (opened) return;
    opened = true;
    playMusic();
    musicBtn.hidden = false;
    opening.classList.add("is-open");
    // La vidéo est lancée tout de suite (geste de l'utilisateur, lecture autorisée sur iPhone) puis mise
    // en pause : elle repart au moment où l'enveloppe s'efface, pour qu'on voie bien la salle se dessiner.
    if (video) video.play().then(() => { video.pause(); video.currentTime = 0; }, finishHero);
    setTimeout(() => {
      opening.classList.add("is-gone");
      document.body.classList.remove("is-locked");
      if (video) video.play().catch(finishHero);
      document.dispatchEvent(new CustomEvent("invitation:open"));
    }, OPEN_FADE);
    setTimeout(() => opening.remove(), OPEN_FADE + 1200);
  }
  $("#openBtn").addEventListener("click", openInvitation);
  if (video) {
    video.addEventListener("ended", finishHero);
    video.addEventListener("error", finishHero);
    $("#skipBtn").addEventListener("click", () => { video.pause(); finishHero(); });
  }

  // ---------------- Version classique : les prénoms s'effacent, la salle s'assombrit sous le texte ----------------
  const heroText = $("#heroText"), heroDim = $("#heroDim"), heroVeil = $("#heroVeil"), scene = $(".scene");
  if (heroText && heroDim && scene) {
    const cue = $(".scroll-cue");
    const backdrop = $(".scene .hero__backdrop");
    const texts = [...scene.querySelectorAll(".glass")];
    let ticking = false;
    const onScroll = () => {
      ticking = false;
      const vh = innerHeight;
      // 1) les prénoms s'effacent dès qu'on commence à descendre
      const k = Math.min(1, Math.max(0, scrollY / (vh * 0.55)));
      heroText.style.opacity = (1 - k).toFixed(3);
      if (cue) cue.style.visibility = k > 0.05 ? "hidden" : "";
      // 2) la salle s'assombrit seulement quand un bloc de texte est devant
      let v = 0;
      for (const el of texts) {
        const r = el.getBoundingClientRect();
        const overlap = Math.min(r.bottom, vh) - Math.max(r.top, 0);
        if (overlap > 0) v = Math.max(v, Math.min(1, overlap / (Math.min(r.height, vh) * 0.6)));
      }
      heroDim.style.opacity = v.toFixed(3);
      // 3) à la fin, la salle se fond dans le papier avant de laisser place au formulaire (pas de coupure)
      const end = scene.getBoundingClientRect().bottom;
      const f = Math.min(1, Math.max(0, (vh * 1.3 - end) / (vh * 0.3)));
      heroVeil.style.opacity = f.toFixed(3);
      if (backdrop) backdrop.style.opacity = (0.55 * (1 - f)).toFixed(3);
    };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    addEventListener("resize", onScroll);
    onScroll();
  }

  // ---------------- Menu du bas ----------------
  const tabs = [...document.querySelectorAll(".tabbar__item[data-target]")];
  tabs.forEach((a) => a.addEventListener("click", (e) => {
    const el = $(a.dataset.target);
    if (!el) return;
    e.preventDefault();
    if (a.dataset.target === "#rsvp") {
      // on arrive juste au-dessus du titre « Votre réponse »
      const title = el.querySelector(".title") || el;
      const y = title.getBoundingClientRect().top + scrollY - 80;
      window.scrollTo({ top: y, behavior: reduceMotion ? "auto" : "smooth" });
    } else {
      (el.querySelector(".card") || el).scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    }
  }));
  // l'icône de la partie affichée s'allume
  const sections = tabs.map((a) => $(a.dataset.target));
  let navTick = false;
  function updateTabs() {
    navTick = false;
    const mid = innerHeight * 0.5;
    let current = -1;
    sections.forEach((sec, i) => { if (sec && sec.getBoundingClientRect().top < mid) current = i; });
    // avant la date et le lieu (les prénoms) : rien d'allumé ; après le formulaire : « Réponse »
    if (current === 1 && sections[1].getBoundingClientRect().bottom < mid * 0.2 && sections[2].getBoundingClientRect().top > mid) current = -1;
    tabs.forEach((a, i) => a.classList.toggle("is-active", i === current));
  }
  addEventListener("scroll", () => { if (!navTick) { navTick = true; requestAnimationFrame(updateTabs); } }, { passive: true });
  updateTabs();

  // ---------------- Apparition au défilement ----------------
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } });
  }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

  // ---------------- Compte à rebours ----------------
  const target = new Date(EVENT.start).getTime();
  const cells = {};
  document.querySelectorAll("#countdown [data-k]").forEach((b) => (cells[b.dataset.k] = b));
  const pad = (n, l = 2) => String(n).padStart(l, "0");
  function tick() {
    let diff = Math.max(0, target - Date.now());
    const d = Math.floor(diff / 864e5); diff -= d * 864e5;
    const h = Math.floor(diff / 36e5); diff -= h * 36e5;
    const m = Math.floor(diff / 6e4); diff -= m * 6e4;
    const s = Math.floor(diff / 1e3);
    cells.d.textContent = d; cells.h.textContent = pad(h); cells.m.textContent = pad(m); cells.s.textContent = pad(s);
  }
  tick(); setInterval(tick, 1000);

  // ---------------- Itinéraires & calendrier ----------------
  const q = encodeURIComponent(EVENT.place + ", " + EVENT.address);
  const links = {
    ".js-maps": `https://www.google.com/maps/search/?api=1&query=${q}`,
    ".js-waze": `https://waze.com/ul?ll=${EVENT.lat},${EVENT.lng}&navigate=yes`,
    ".js-apple": `https://maps.apple.com/?q=${encodeURIComponent(EVENT.place)}&address=${encodeURIComponent(EVENT.address)}&ll=${EVENT.lat},${EVENT.lng}`,
  };
  for (const [sel, href] of Object.entries(links)) document.querySelectorAll(sel).forEach((a) => (a.href = href));

  const utc = (iso) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  $("#gcalLink").href = "https://calendar.google.com/calendar/render?action=TEMPLATE"
    + `&text=${encodeURIComponent(EVENT.title)}`
    + `&dates=${utc(EVENT.start)}/${utc(EVENT.end)}`
    + `&location=${encodeURIComponent(EVENT.place + ", " + EVENT.address)}`
    + `&details=${encodeURIComponent("Nous avons hâte de célébrer ce jour avec vous !")}`;

  $("#icsBtn").addEventListener("click", () => {
    const ics = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Elsa & Eitan//Mariage//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      "UID:mariage-elsa-eitan-20270712@invitation",
      `DTSTAMP:${utc(new Date().toISOString())}`,
      `DTSTART:${utc(EVENT.start)}`, `DTEND:${utc(EVENT.end)}`,
      `SUMMARY:${EVENT.title}`,
      `LOCATION:${(EVENT.place + ", " + EVENT.address).replace(/,/g, "\\,")}`,
      "DESCRIPTION:Nous avons hâte de célébrer ce jour avec vous !",
      "END:VEVENT", "END:VCALENDAR",
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "mariage-elsa-eitan.ics" });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  });

  // ---------------- Réponse (formulaire Netlify) ----------------
  const form = $("#rsvpForm");
  const status = $("#formStatus");
  const guests = $("#guestsField");
  form.addEventListener("change", (e) => {
    if (e.target.name === "presence") guests.hidden = e.target.value.startsWith("Non");
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    status.className = "form-status";
    status.textContent = "Envoi en cours…";
    const btn = form.querySelector("[type=submit]");
    btn.disabled = true;
    const data = new FormData(form);
    if (data.get("presence")?.startsWith("Non")) data.set("personnes", "0");
    const body = new URLSearchParams(data).toString();
    const sheetUrl = (window.INVITATION_CONFIG || {}).SHEET_URL;
    // 1) Google Sheets (liste des présents / absents) si configuré ; 2) Netlify Forms en copie de secours.
    const toSheet = sheetUrl
      ? fetch(sheetUrl, { method: "POST", mode: "no-cors", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body })
          .then(() => true, () => false)
      : Promise.resolve(false);
    const toNetlify = fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body })
      .then((r) => r.ok, () => false);
    try {
      const [okSheet, okNetlify] = await Promise.all([toSheet, toNetlify]);
      if (!okSheet && !okNetlify) throw new Error("envoi");
      const yes = !data.get("presence").startsWith("Non");
      form.classList.add("is-sent");
      form.querySelector(".recap")?.setAttribute("aria-hidden", "false");
      status.className = "form-status is-ok";
      status.textContent = yes ? "Merci ! Nous avons hâte de vous voir." : "Merci pour votre réponse, vous nous manquerez.";
      if (yes) petals.burst();
    } catch {
      status.className = "form-status is-err";
      status.textContent = "L’envoi n’a pas fonctionné. Réessayez dans un instant.";
      btn.disabled = false;
    }
  });

  // ---------------- Pétales de rose ----------------
  const petals = (() => {
    const cv = $("#petals");
    const ctx = cv.getContext("2d");
    const colors = ["#a3242c", "#b8323b", "#8e1b22", "#c9444c", "#f3ebe0"];
    let W, H, dpr, list = [], running = false, last = 0;
    function size() {
      dpr = Math.min(2, devicePixelRatio || 1);
      W = innerWidth; H = innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function make(y) {
      return {
        x: Math.random() * W, y: y ?? -20 - Math.random() * H * 0.3,
        r: 4 + Math.random() * 4, rot: Math.random() * 6.28, vr: (Math.random() - .5) * .04,
        vy: .35 + Math.random() * .55, sway: Math.random() * 6.28, vs: .01 + Math.random() * .02,
        flip: Math.random() * 6.28, c: colors[Math.random() * colors.length | 0], a: .45 + Math.random() * .3,
      };
    }
    function draw(p) {
      ctx.save();
      ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.scale(1, Math.abs(Math.cos(p.flip)) * .7 + .3);
      ctx.globalAlpha = p.a; ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.moveTo(0, -p.r * 1.3);
      ctx.bezierCurveTo(p.r * 1.1, -p.r * .9, p.r * .8, p.r * .8, 0, p.r);
      ctx.bezierCurveTo(-p.r * .8, p.r * .8, -p.r * 1.1, -p.r * .9, 0, -p.r * 1.3);
      ctx.fill();
      ctx.restore();
    }
    function frame(t) {
      if (!running) return;
      const dt = Math.min(3, (t - last) / 16.7 || 1); last = t;
      ctx.clearRect(0, 0, W, H);
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.sway += p.vs * dt; p.flip += .03 * dt; p.rot += p.vr * dt;
        p.y += p.vy * dt; p.x += Math.sin(p.sway) * .6 * dt;
        if (p.y > H + 20) { if (p.burst) list.splice(i, 1); else Object.assign(p, make()); continue; }
        draw(p);
      }
      requestAnimationFrame(frame);
    }
    addEventListener("resize", size);
    size();
    return {
      start() {
        if (running || reduceMotion) return;
        const n = W < 700 ? 10 : 18;
        for (let i = 0; i < n; i++) list.push(make(-Math.random() * H));
        running = true; requestAnimationFrame(frame);
      },
      burst() {
        if (reduceMotion) return;
        for (let i = 0; i < 40; i++) list.push({ ...make(-Math.random() * 200), vy: 1 + Math.random() * 1.5, burst: true });
        if (!running) { running = true; requestAnimationFrame(frame); }
      },
    };
  })();
  window.__petals = petals;
})();
