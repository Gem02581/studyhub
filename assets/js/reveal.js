// One-time reveal for people who knew the old StudyHub. After they sign in they see the old page once more, exactly as it was;
// it falls apart, turns out to have been on a laptop, the lid shuts and opens on the new site, and the landing page then plays by itself.
// The film with sound is in modules/reveal-film.js. The first film, without sound, is in here: preview address #odhaleni, and the fallback if the other fails to load.
// Everything on screen is a function of one number, the time in seconds (see at()).
(() => {
  const SINCE = "2026-12-28"; // the day the new design goes live: only accounts made before it get the reveal
  const SEEN = "studyhub_reveal_seen", html = document.documentElement, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = x => Math.min(1, Math.max(0, x)), mix = (a, b, t) => a + (b - a) * t, part = (a, b, t) => clamp((t - a) / (b - a)), soft = x => x * x * x * (x * (x * 6 - 15) + 10), out = x => 1 - (1 - x) ** 4;
  const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const due = user => !calm && !read(SEEN) && String(user?.created_at || "9") < SINCE && !/^\/(predmet|hledat|rozvrh|informace)\b/.test(location.pathname) && !/(access_token|error|code)=/.test(location.hash + location.search);

  let film = null, sound = null, box = null, host = null, page = null, frame = 0, waiting = 0, stopTour = null, playing = false;
  const book = new Promise(done => window.notebook ? done(window.notebook) : addEventListener("notebook", () => done(window.notebook), { once: true }));
  const block = event => { if (event.type === "keydown" && ["Tab", "Enter", " "].includes(event.key)) return; if (event.key === "Escape") return leave(); event.preventDefault(); };
  const INPUT = ["wheel", "touchmove", "keydown"];

  // The old page covers everything at once, so the new one is not given away while the account is being checked.
  function cover() {
    if (box) return; html.classList.add("is-reveal");
    box = document.createElement("div"); box.id = "reveal"; box.className = "is-solid";
    box.innerHTML = '<div id="rvPage" aria-hidden="true" inert></div><p id="rvTitle">Nový StudyHub.</p><button id="rvSkip" type="button">Přeskočit</button>';
    host = box.firstChild; document.body.prepend(box); box.lastChild.addEventListener("click", leave); for (const e of INPUT) addEventListener(e, block, { passive: false });
    const date = new Date().toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "long", year: "numeric" }), cls = /^[A-Z]\d[A-Z]$/.test(read("studyhub_class_v1") || "") ? read("studyhub_class_v1") : "T2A";
    const text = fetch("/assets/old-home.html?v=20261238").then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }); const second = location.hash === "#odhaleni" ? null : import("/assets/modules/reveal-film.js?v=20261238").catch(() => null); page = Promise.all([text, second]).then(([t, f]) => { film = f; const root = host.attachShadow({ mode: "open" }); root.innerHTML = t.replaceAll("{{T}}", cls).replaceAll("{{D}}", date); (film?.layout || layout)(root, host); return root; });
    page.catch(() => {});
  }
  function uncover() {
    cancelAnimationFrame(frame); clearTimeout(waiting); frame = 0; playing = false; for (const e of INPUT) removeEventListener(e, block); removeEventListener("resize", finish);
    film?.clean(window.notebook); box?.remove(); document.getElementById("rvFlood")?.remove(); box = host = page = null; html.classList.remove("is-reveal"); html.style.removeProperty("--rv-in"); html.style.removeProperty("--rv-r"); html.style.background = "";
    if (window.notebook?.held) { window.notebook.held = false; window.notebook.wake(); }
  }
  // Skipping goes straight to the app.
  function leave() { stopTour?.(); sound?.stop(); uncover(); history.replaceState({ ...history.state, landing: false }, ""); showLanding(false); }
  let finish = () => {};

  // ---------- the old page, cut into pieces ----------
  const W = () => innerWidth, small = () => innerWidth <= 820 || innerWidth < innerHeight * 1.05;
  let pieces = [], dark = null, last = null, first = null, size = null, cut = null;
  function layout(root) {
    const w = W(), $ = s => root.querySelector(s), hero = $(".study-hero"), title = $(".study-hero h1");
    Object.assign(host.style, { width: w + "px", height: innerHeight + "px" }); $(".old-html").style.cssText = "position:relative;height:100%"; $(".old-body").style.cssText += ";position:relative;height:100%;min-height:0;margin:0";
    const chat = $("#globalChatSidebar"); if (chat.getBoundingClientRect().left >= w - 1) chat.style.display = "none"; else chat.style.height = innerHeight - chat.getBoundingClientRect().top + "px";
    // The panel behind the headline becomes a piece of its own, so the headline can outlive it.
    const back = document.createElement("div"); back.className = "study-hero"; back.style.cssText = `position:absolute;inset:-1px;margin:0;min-height:0;justify-content:flex-end;z-index:0`; back.append($(".study-hero-art")); hero.prepend(back);
    const bare = document.createElement("style"); bare.textContent = ".rv-bare{background:none!important;border-color:transparent!important;box-shadow:none!important;overflow:visible!important}.rv-bare::before,.rv-bare::after{display:none!important}.study-hero-content{position:relative;z-index:1}*{animation:none!important;transition:none!important}"; root.append(bare); hero.classList.add("rv-bare");
    const line = document.createElement("b"); line.style.cssText = "display:inline-block;font-weight:inherit"; line.append(title.firstChild); title.prepend(line);
    last = title.querySelector("span"); last.style.cssText = "display:inline-block;background:linear-gradient(90deg,var(--appearance-accent),var(--appearance-accent-strong) 70%,var(--appearance-accent));-webkit-background-clip:text;background-clip:text"; first = $(".study-hero-actions button");
    dark = document.createElement("div"); dark.style.cssText = "position:absolute;inset:0;background:#050506;opacity:0"; $("#appShell").before(dark); $("#appShell").style.position = "relative"; $("#appShell").style.minHeight = "0";
    const all = s => [...root.querySelectorAll(s)];
    pieces = [first, $(".study-hero-actions button:last-child"), ...all(".app-topbar-actions > *").reverse(), $(".app-topbar-status"), ...all(".app-topbar-nav > *").reverse(), $(".study-hero p"), $("#homeAlertsOverview"), $(".study-hero-eyebrow"), chat, $("#homeExamsOverview"), $(".app-topbar-brand"), line, $("#homeLessonOverview"), $(".app-topbar"), back].filter(e => e && e.getClientRects().length).map((el, i) => {
      const rnd = n => { const x = Math.sin((i + 1) * 91.7 + n * 47.3) * 4375.85; return x - Math.floor(x); }, r = el.getBoundingClientRect(); if (getComputedStyle(el).position === "static") el.style.position = "relative";
      return { el, r, layer: el === back ? 0 : i ? 5 : 9, vx: (rnd(1) - .5) * 260 + (r.left + r.width / 2 - w / 2) * .22, vr: (rnd(2) - .5) * (r.width > w * .3 ? 26 : 150), rx: (rnd(3) - .3) * 70, pop: 80 + rnd(4) * 150 };
    });
    $("footer")?.remove();
  }

  // ---------- the page is drawn exactly onto the screen of the 3D laptop (or phone) ----------
  const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  function pin(b, phone, el = host, { w, h } = size) {
    const cw = innerWidth, ch = innerHeight; b.scene.updateMatrixWorld(true);
    const local = phone ? [b.TW / w, 0, 0, 0, 0, -b.TH / h, 0, 0, 0, 0, 0, 0, -b.TW / 2, b.TH / 2, .0446, 1] : [b.SW / w, 0, 0, 0, 0, 0, -b.SH / h, 0, 0, 0, 0, 0, -b.SW / 2, -.002, .115 + b.SH, 1];
    const m = mul(mul(mul(mul([cw / 2, 0, 0, 0, 0, -ch / 2, 0, 0, 0, 0, 1, 0, cw / 2, ch / 2, 0, 1], b.cam.projectionMatrix.elements), b.cam.matrixWorldInverse.elements), (phone ? b.tel : b.lid).matrixWorld.elements), local);
    m[2] = m[6] = m[14] = 0; m[10] = 1; const k = m[15]; el.style.transform = `matrix3d(${m.map((v, i) => i === 10 ? 1 : (v / k).toFixed(9)).join()})`;
    return m[0] * (m[5] * m[15] - m[13] * m[7]) - m[4] * (m[1] * m[15] - m[13] * m[3]) + m[12] * (m[1] * m[7] - m[5] * m[3]) > 0; // does the screen face us?
  }

  // ---------- the film ----------
  const END = 11.2, T = Math.tan(13 * Math.PI / 180), rad = Math.PI / 180;
  function direct(b) {
    const { gl, scene, cam, lap, lid, front, next, tel, chat, glow, rim, shade, legend, word, place, VH, PH } = b, rig = lap.parent, phone = small(), flood = document.createElement("div"), title = box.querySelector("#rvTitle");
    flood.id = "rvFlood"; gl.domElement.before(flood); b.held = true;
    const VW = VH * cam.aspect, a = cam.aspect, w = innerWidth, ratio = phone ? b.TW / b.TH : b.SW / b.SH; size = { w, h: w / ratio }; const tall = Math.max(size.h, innerHeight); host.style.height = tall + "px";
    const shell = host.shadowRoot.querySelector("main"), mid = last.getBoundingClientRect(), grow = Math.min(phone ? 2 : 3, w * (phone ? .74 : .4) / mid.width), away = [w / 2 - mid.left - mid.width / 2, Math.min(size.h, phone ? innerHeight : 1e9) / 2 - mid.top - mid.height / 2];
    for (const p of pieces) { const over = p.r.bottom - size.h; if (over > 0) over >= p.r.height ? p.el.style.visibility = "hidden" : p.el.style.clipPath = `inset(-60px -60px ${over}px)`; }
    const round = Math.round(w * (phone ? .1 / b.TW : .05 / b.SW)) + "px"; for (const el of [...host.shadowRoot.querySelectorAll(".old-html, .old-body"), dark]) el.style.borderRadius = round;
    // Poses of the laptop: scale, x, y, tilt, turn, lid.
    const pose = (x, y, wide, high, tilt, turn, open) => [Math.min(wide * VW, high * VH) / 3.2, x * VW, y * VH, tilt, turn, open];
    const zl = lid.position.z + .002, k0 = 18 * T * a / (b.SW + 2 * zl * T * a), full = [k0, 0, (9 - k0 * zl) * T - k0 * (lid.position.y + .115 + b.SH), 0, 0, 90];
    const show = pose(0, -.4, .74, 1.18, 9, -13, 104), late = pose(0, -.4, .78, 1.24, 8, 7, 104), shut = phone ? pose(0, -.1, .74, 9, 36, 22, 0) : pose(0, -.16, .52, .8, 34, 22, 0);
    place(b.pose(0), b.pose(0)[5], b.pose(0)[6]); const home = [rig.scale.x, rig.position.x, rig.position.y, b.pose(0)[4], b.pose(0)[5], b.pose(0)[6]];
    const put = v => { rig.scale.setScalar(v[0]); rig.position.set(v[1], v[2], 0); rig.rotation.set(v[3] * rad, 0, 0); lap.rotation.y = v[4] * rad; lid.rotation.x = -v[5] * rad; }, blend = (p, q, t) => p.map((v, i) => i ? mix(v, q[i], t) : v * (q[i] / v) ** t);
    // The same for the phone: height, y, turn.
    const q0 = 15.6 * T * a / (b.TW + .0892 * T * a), tel0 = [q0, (9 - 1.2 - q0 * .0446) * T - q0 * b.TH / 2, 0], tel1 = [.72 * VH / PH * (1 - 1.2 / 9), .02 * VH, -16], tel2 = [tel1[0] * 1.03, tel1[1], 9];
    front.map = null; front.color.set(0); next.visible = false; chat.color.set(0); chat.map = null; front.needsUpdate = chat.needsUpdate = true; let lit = false;
    // One button lets go first; its fall shakes the rest loose.
    const START = 3.1, HIT = 4.05, order = pieces.map((p, i) => i ? HIT + .06 + i / (pieces.length - 1) * 1.05 : START), G = tall * 4.4;

    return function at(t) {
      const back = soft(part(.9, 3, t)), drift = soft(part(2.4, 6.6, t)), shutting = part(6.9, 7.6, t) ** 2.4, turnUp = soft(part(6.9, 8, t)), opening = part(8.5, 10.3, t), wake = out(part(8.55, 10.1, t));
      box.classList.toggle("is-solid", t < 0); const jolt = [HIT, 7.6].reduce((s, h) => s + (t > h ? Math.sin((t - h) * 46) * Math.exp(-(t - h) * 8) : 0), 0) * .012 * VH;
      // Laptop.
      let v = blend(full, blend(show, late, drift), back); if (turnUp > 0) { v = blend(v, shut, turnUp); v[5] = mix(104, 0, shutting); } if (phone) { v = [...shut]; v[2] += (1 - out(part(7.3, 8.3, t))) * -1.1 * VH; }
      if (opening > 0) { v = blend(shut, home, soft(opening)); v[5] = home[5] * wake + Math.sin(wake * Math.PI) * 9; }
      v[2] += phone && t < 7.3 ? 0 : jolt; put(v); lap.visible = !phone || t > 7.2;
      // Phone.
      tel.visible = phone && t < 8; if (tel.visible) { if (chat.map) { chat.map = null; chat.color.set(0); chat.needsUpdate = true; } const s = tel0.map((x, i) => mix(x, mix(tel1[i], tel2[i], drift), back)), drop = part(6.9, 7.9, t); tel.scale.setScalar(s[0]); tel.position.set(0, s[1] + jolt - drop * drop * 1.5 * VH, 1.2); tel.rotation.set(0, s[2] * rad, drop * -.5); }
      // Light.
      const day = soft(part(8.9, 10.2, t)), seep = Math.sin(Math.PI * part(8.5, 10.2, t)); if (opening > 0 && !lit) { lit = true; front.map = b.shot(0); front.color.set(0xffffff); front.needsUpdate = true; }
      scene.environmentIntensity = mix(.2 * back, 1, day); rim.intensity = 1.1 * back * (1 - day); glow.intensity = 5 * seep * (1 - day); shade.opacity = .5 * day; legend.opacity = mix(.9, .72, day); word.opacity = v[5] < 60 ? 1 : 0;
      flood.style.opacity = opening > 0 ? 1 : 0; html.style.setProperty("--rv-r", (Math.max(0, soft(part(8.7, 10.1, t)) * 1.25) * Math.hypot(w, innerHeight)).toFixed(1)); html.style.background = t >= END ? "#f5f5f7" : "#07090f";
      gl.render(scene, cam);
      // The old page.
      const seen = phone ? t < 7.9 : v[5] > 24 && t < 8; host.style.visibility = seen ? "" : "hidden";
      if (seen) {
        pin(b, phone); host.style.clipPath = t < START ? `inset(0 0 ${((tall - size.h) * soft(part(.9, 1.7, t))).toFixed(1)}px round calc(${back.toFixed(3)} * ${round}))` : "none"; if (t >= START) { shell.style.overflow = "visible"; host.style.height = size.h + "px"; }
        dark.style.opacity = soft(part(HIT + .2, 5.7, t));
        pieces.forEach((p, i) => {
          const s = t - order[i]; if (s <= 0) return; if (p.gone) return; const st = p.el.style; let x = 0, y = 0, rz = 0, rx = 0, f = s; st.zIndex = p.layer;
          if (!i) { const hang = Math.min(s, .62); st.transformOrigin = "8% 20%"; rz = 78 * (1 - Math.exp(-hang * 5.2) * Math.cos(hang * 11)); f = s - .5; }
          if (f > 0) { x = p.vx * f; y = i ? G * f * f / 2 - p.pop * f : G * f * f / 2; if (i) { rz = p.vr * f; rx = p.rx * f; } else rz += 60 * f; }
          st.transform = `perspective(1500px) translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${(f > 0 ? 160 * f : 0).toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`; if (f > 1.6) { p.gone = true; st.visibility = "hidden"; }
        });
        // "Ne víc." is the last thing left of the old page.
        const c = soft(part(5.5, 6.4, t)); last.style.transform = c ? `translate(${(away[0] * c).toFixed(1)}px,${(away[1] * c).toFixed(1)}px) scale(${mix(1, grow, c).toFixed(4)})` : "";
      }
      const say = soft(part(8.7, 9.4, t)) * (1 - soft(part(10.3, 10.8, t))); title.style.opacity = say; title.style.translate = `0 ${(soft(part(10.3, 10.8, t)) * -40).toFixed(1)}px`;
      html.style.setProperty("--rv-in", soft(part(10.6, END, t)).toFixed(3));
    };
  }

  // ---------- sound: one mixed track; while it plays, the picture follows its clock ----------
  async function listen(film) {
    const ctx = new AudioContext(), out = ctx.createGain(); out.connect(ctx.destination); const data = await fetch(film.sound).then(r => r.arrayBuffer()).then(d => ctx.decodeAudioData(d));
    let node = null, zero = 0; const late = () => ctx.outputLatency || ctx.baseLatency || 0;
    return { ctx, get on() { return Boolean(node) && ctx.state === "running"; }, get t() { return ctx.currentTime - zero - late(); },
      play(t) {
        node?.stop(); const at = ctx.currentTime + .02; zero = at - t - late(); node = ctx.createBufferSource(); node.buffer = data; const g = ctx.createGain(); node.connect(g).connect(out); zero = at - t;
        for (const [a, b] of film.silence) { g.gain.setValueAtTime(0, Math.max(at, zero + a)); g.gain.setValueAtTime(1, Math.max(at, zero + b)); } node.start(at, t);
      },
      mute(off) { out.gain.setTargetAtTime(off ? 0 : 1, ctx.currentTime, .02); }, stop() { out.gain.setTargetAtTime(0, ctx.currentTime, .03); setTimeout(() => ctx.close().catch(() => {}), 300); } };
  }
  // Browsers allow sound only after a click or a key. Someone who has not touched the page yet sees the old site stand still until they do, at most a few seconds.
  async function touched(ctx) {
    ctx.resume().catch(() => {}); await new Promise(r => setTimeout(r, 80)); if (ctx.state === "running") return;
    const skip = box?.querySelector("#rvSkip"), preview = location.hash === "#odhaleni2"; if (skip) { skip.hidden = !preview; if (preview) skip.textContent = "Klikni a spusť se zvukem"; }
    await new Promise(done => { const go = () => { for (const e of ["pointerup", "keydown"]) removeEventListener(e, hit, true); clearTimeout(limit); done(); }, hit = async () => { await ctx.resume().catch(() => {}); go(); }, limit = preview ? 0 : setTimeout(go, 4000); for (const e of ["pointerup", "keydown"]) addEventListener(e, hit, true); });
    if (skip) { skip.hidden = false; skip.textContent = "Přeskočit"; }
  }

  async function run() {
    const slow = new Promise((_, no) => { waiting = setTimeout(() => no(new Error("too slow")), 9000); });
    try {
      const [b] = await Promise.race([Promise.all([book, page]), slow]); await Promise.race([b.ready, slow]); if (!box) return; clearTimeout(waiting);
      b.wake(); if (film?.sound) { sound = await Promise.race([listen(film).catch(() => null), new Promise(r => setTimeout(r, 4000, null))]); if (sound) await touched(sound.ctx); if (!box) return; }
      const at = film ? film.direct(b, { box, host, pin, place: b.place }) : direct(b), last = film?.END || END;
      // Let the browser paint everything once, the stop button too, before the clock starts.
      if (film) { const stop = document.createElement("i"); stop.id = "rvStop"; stop.style.opacity = .001; stop.textContent = "Zastavit"; box.append(stop); at(0); await new Promise(r => setTimeout(r, 350)); if (!box) return; stop.remove(); }
      try { localStorage.setItem(SEEN, "1"); } catch {}
      const end = finish = () => { at(last); uncover(); tour(film?.pause); }; addEventListener("resize", finish, { once: true });
      let t = 0, was = performance.now(); if (window.revealFrame) { window.revealFrame(at); return; }
      if (film) { const wake = e => { if (e.type === "pointermove" && !e.movementX && !e.movementY) return; for (const n of WAKE) removeEventListener(n, wake); box?.classList.remove("is-quiet"); }, WAKE = ["pointermove", "pointerdown", "keydown"]; // the browser also reports a move when the page changes under a still mouse
        box.classList.add("is-quiet"); setTimeout(() => { for (const n of WAKE) addEventListener(n, wake); }, 250); }
      if (sound) {
        const button = document.createElement("button"), label = () => { button.textContent = muted ? "Zapnout zvuk" : "Vypnout zvuk"; }; let muted = sound.ctx.state !== "running"; button.id = "rvSound"; button.type = "button"; label(); box.append(button); if (!muted) sound.play(0);
        button.addEventListener("click", async () => { muted = !muted; label(); if (!sound.on) { await sound.ctx.resume(); sound.play(t); } sound.mute(muted); }); was = performance.now();
      }
      frame = requestAnimationFrame(function tick(now) { t += Math.min(.05, Math.max(0, now - was) / 1000); was = now; if (sound?.on) { const off = sound.t - t; t = Math.max(0, Math.abs(off) > .06 ? sound.t : t + off * .15); } if (t >= last) return end(); at(t); frame = requestAnimationFrame(tick); });
    } catch (e) { console.warn("Reveal is not available", e); if (box) leave(); }
  }

  // ---------- the landing page plays by itself until someone touches it ----------
  function tour(pause = 1.6) {
    const $ = s => document.querySelector("#publicLanding " + s), { within } = Scroll, open = $("#open"), LAST = 12, mid = $(".mid"), close = $("#close");
    // Each step: where to, how long the way takes, how long to stay.
    const steps = [...Array.from({ length: LAST }, (_, i) => [() => within(open, (i + 1) / LAST), 1.7, i === 11 ? 1.8 : 1.35]), [() => within($(".read"), 0), 1.6, .1], [() => mid.getBoundingClientRect().bottom + scrollY - innerHeight, 9, .6], [() => within(close, 0), 1.5, .4], [() => within(close, 1), 2, 0]];
    const total = steps.reduce((s, x) => s + x[1] + x[2], 0) + pause, stop = document.createElement("button"); stop.id = "rvStop"; stop.type = "button"; stop.textContent = "Zastavit"; document.body.append(stop);
    let id = 0, i = 0, t = -pause, spent = 0, was = performance.now(), from = scrollY, moved = scrollY; window.noGlide = true;
    const halt = event => { if (event?.type === "keydown" && ["Tab", "Shift"].includes(event.key)) return; cancelAnimationFrame(id); window.noGlide = false; stop.remove(); for (const e of [...INPUT, "pointerdown"]) removeEventListener(e, halt); stopTour = null; }; stopTour = halt;
    for (const e of [...INPUT, "pointerdown"]) addEventListener(e, halt, { passive: true });
    id = requestAnimationFrame(function tick(now) {
      if (html.classList.contains("is-reveal") || $("#open").getClientRects().length === 0) return halt();
      const dt = Math.min(.05, Math.max(0, now - was) / 1000); was = now; t += dt; spent += dt; stop.style.setProperty("--p", clamp(spent / total).toFixed(3));
      const [to, way, stay] = steps[i]; if (t >= 0) { const x = clamp(t / way); scrollTo({ top: moved = mix(from, to(), way > 5 ? x : x * x * (3 - 2 * x)), behavior: "instant" }); }
      if (t >= way + stay) { from = scrollY; t = 0; if (++i === steps.length) return halt(); }
      id = requestAnimationFrame(tick);
    });
  }

  // Called by auth.js once the account is verified; force plays it again (the preview uses it).
  window.reveal = {
    play(user, force) { if (calm || !force && !due(user)) return uncover(); cover(); clearTimeout(waiting); playing = true; history.pushState({ ...history.state, landing: true }, ""); showLanding(true); run(); },
    cancel() { if (!playing) uncover(); }
  };
  if (/^#odhaleni2?$/.test(location.hash) && !calm) { cover(); waiting = setTimeout(uncover, 8000); } // the preview
  // Someone who is still signed in: the session kept by Supabase says since when.
  try {
    const key = Object.keys(localStorage).find(k => /^sb-.+-auth-token$/.test(k));
    if (key && due(JSON.parse(localStorage.getItem(key))?.user)) { cover(); waiting = setTimeout(uncover, 8000); }
  } catch {}
})();
