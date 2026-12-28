// Landing page: a laptop opens, turns and goes dark; its phone then moves to the middle and comes apart. In daylight the laptop closes.
const { clamp, smooth, calm, within, progress } = Scroll, root = document.getElementById("publicLanding"), $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)], off = () => root.classList.contains("hidden");
const open = $("#open"), close = $("#close"), mid = $(".mid"), nav = $(".nav"), told = $$("[data-s]"), LAST = 12, stage = $(".scene"), rig3 = $(".rig"), lays = $$(".lay"), parts = $$(".part"), DEEP = 6, SPLIT = 6, mix = (a, b, t) => a + (b - a) * t;

// Words that light up while you read.
const text = $(".read span"), words = text.textContent.split(" ");
text.replaceChildren(...words.flatMap(w => { const i = document.createElement("i"); i.textContent = w; return [i, " "]; })); const lit = [...text.children], read = $(".read");
const seen = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { seen.unobserve(e.target); e.target.classList.add("in"); const d = e.target.querySelector("[data-from]"); if (d && !calm) { let n = +d.dataset.from; const to = +d.textContent; d.textContent = n; const t = setInterval(() => { d.textContent = --n; if (n <= to) clearInterval(t); }, 110); } } }, { threshold: .45 });
$$(".t").forEach(t => seen.observe(t));

Scroll.stops(() => off() ? null : [...Array.from({ length: LAST + 1 }, (_, i) => within(open, i / LAST)), [within(read, 0), mid.getBoundingClientRect().bottom + scrollY - innerHeight], within(close, 0), [within(close, 1), document.documentElement.scrollHeight]]);

// Where we are: 0 to 5 the laptop, 6 to 12 the phone, 13 to 14 while closing.
const where = () => close.getBoundingClientRect().top < innerHeight ? 13 + progress(close) : progress(open) * LAST;
let draw = () => {}, was = "";
let wasOff = false;
Scroll.on((y, ms) => {
  if (off()) { if (!wasOff) document.documentElement.style.background = ""; wasOff = true; return; } wasOff = false;
  const x = where(), key = x.toFixed(4) + innerWidth + innerHeight;
  if (key !== was) { was = key; for (const e of told) { const d = x - e.dataset.s, o = 1 - smooth(.12, .34, Math.abs(d)); e.style.setProperty("--o", o.toFixed(3)); e.style.setProperty("--d", d.toFixed(3)); e.classList.toggle("on", o > .01); } }
  const r = progress(read) * 1.25 * lit.length; lit.forEach((w, i) => w.style.setProperty("--o", .16 + .84 * clamp(r - i)));
  if (x > SPLIT - 1 && x < SPLIT + 6.9 || rig3.classList.contains("on")) take(x, ms);
  draw(x, ms);
});

// ---------- the phone comes apart ----------
for (const p of parts) p.innerHTML = `<img src="/assets/img/telefon/${p.dataset.src}.webp" alt="">`.repeat(DEEP);
let px = 0, py = 0, tx = 0, ty = 0, unit = -1; if (!calm) addEventListener("pointermove", e => { if (e.pointerType !== "touch") { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; } }, { passive: true });
const scaleOf = () => innerWidth > 820 ? Math.min(innerHeight / 800, innerWidth / 1180) : Math.min(innerHeight / 1130, innerWidth / 420);
// The modelled phone ends its way exactly where the paper one stands; SWAP is the moment they change places.
const SWAP = SPLIT - .42;
// Which layer is held up to the reader in each scene (0 back, 1 inside, 2 tests, 3 notes, 4 timetable, 5 chat, 6 glass).
const HELD = [, , 5, 4, 3, 2, 1];
// Pose: x, y, z in px, tilt x, tilt y, turn, distance along the layer's own axis, opacity.
const pose = (i, s, wide) => {
  if (s < 0) return [0, 0, 0, 0, 0, 0, (i - 6) * 4, 1];
  if (s === 0) return [0, wide ? 0 : 0, 0, 6, -24, 4, (i - 6) * 4, 1];
  if (s === 1) return [0, wide ? 10 : 20, -240, 60, 0, -36, (i - 3) * (wide ? 118 : 104), 1];
  // The insides lie open, their parts lifted out one above another; the violet back lies under them.
  if (s === 6 && i < 2) return [wide ? 10 : 10, wide ? 80 : 70, wide ? -150 : -260, 52, 0, 36, i ? 0 : -86, 1];
  const h = HELD[s]; if (i === h) return [0, 0, 0, 0, 0, 0, 0, 1];
  return i > h ? [wide ? 1500 : 900, -700, 300, 40, 0, 40 + i * 12, 0, 0] : [wide ? -40 : 0, wide ? 470 : 400, -500, 66, 0, -36, (i - h) * 90, i === 1 ? 1 : .9];
};
function take(at, ms) {
  const x = at - SPLIT, wide = innerWidth > 820, u = scaleOf(), on = at >= SWAP && at <= LAST; rig3.classList.toggle("on", on); if (u !== unit) stage.style.setProperty("--u", unit = u); if (!on) return;
  // It starts to lean and float only after it has taken over.
  const alive = smooth(SWAP - SPLIT + .04, 0, x), float = calm ? 0 : Math.sin(ms / 1400) * alive, s = Math.min(5, Math.floor(x)); px += (tx - px) * .06; py += (ty - py) * .06; stage.style.setProperty("--shine", alive.toFixed(3));
  const open = 1 - smooth(.12, .78, Math.abs(x - 6)); parts.forEach((p, k) => { const lift = open * (+p.dataset.lift + (calm ? 0 : Math.sin(ms / 1100 + k * 1.3) * 5)); [...p.children].forEach((e, d) => e.style.transform = `translateZ(${(lift + (d - DEEP + 1) * 2.2 * Math.min(1, open * 4)).toFixed(1)}px)`); });
  lays.forEach((l, i) => {
    // Each layer starts a little after the one above it.
    const f = s < 0 ? clamp((x + .4) / .4) : clamp((x - s - .1 - (s && s < 6 ? 6 - i : 3) * .035) / .62), t = f * f * f * (f * (f * 6 - 15) + 10), a = pose(i, s, wide), b = pose(i, s + 1, wide), v = a.map((q, k) => mix(q, b[k], t)), up = s < 0 ? 0 : Math.sin(t * Math.PI) * 60;
    l.style.transform = `scale(${u}) translate3d(${v[0]}px,${v[1] - up + float * 5}px,${v[2]}px) rotateX(${v[3] - py * 7 * alive}deg) rotateY(${v[4] + px * 12 * alive}deg) rotateZ(${v[5]}deg) translateZ(${v[6]}px)`; l.style.opacity = v[7]; l.style.visibility = v[7] < .01 ? "hidden" : "";
  });
  if (wide) for (const e of told) { const y = parseFloat(e.style.getPropertyValue("--y")); if (y) e.style.top = `calc(50% + ${y * u}px - .7em)`; } else for (const e of $$(".tip")) e.style.top = "";
}

try {
  const T = await import("https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.min.js");
  const gl = new T.WebGLRenderer({ canvas: $("#view"), antialias: true, alpha: true }); gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .1, 60), VH = 2 * 9 * Math.tan(13 * Math.PI / 180); cam.position.z = 9;

  // A photo studio made of soft light boxes, reflected in the metal.
  const room = new T.Scene(); room.background = new T.Color(.62, .63, .66); const lamp = (w, h, x, y, z, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k, k, k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  lamp(9, 5, 0, 8, 1, 5); lamp(2, 8, -8, 2, 3, 6); lamp(2, 8, 8, 2, 3, 4); lamp(12, 3, 0, 3, -9, 3); lamp(14, 3, 0, -6, 2, .25);
  const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(room, .03).texture;

  const box = (w, h, r) => { const s = new T.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5); return s; };
  // Rounded slab lying down: its top is at y = 0, its body below.
  const slab = (w, d, h, r, b) => new T.ExtrudeGeometry(box(w - 2 * b, d - 2 * b, Math.max(.001, r - b)), { depth: h - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 5, curveSegments: 14 }).translate(0, 0, b).rotateX(Math.PI / 2);
  const sheet = (w, h, r) => { const g = new T.ShapeGeometry(box(w, h, r), 14), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return g; };
  const paint = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d")); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  const mesh = (g, m, p, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
  const metal = new T.MeshStandardMaterial({ color: 0xc4c6cb, metalness: 1, roughness: .34 }), dark = new T.MeshStandardMaterial({ color: 0x0c0c0e, metalness: .1, roughness: .55 }), glass = new T.MeshStandardMaterial({ color: 0x050506, metalness: .3, roughness: .16 }), flat = (o = {}) => new T.MeshBasicMaterial({ toneMapped: false, transparent: true, ...o });

  const W = 3.2, D = 2.16, H = .085, rig = new T.Group(), lap = new T.Group(), lid = new T.Group(); scene.add(rig); rig.add(lap); lap.add(lid);
  mesh(slab(W, D, H, .15, .016), metal, lap, 0, H);
  mesh(new T.CylinderGeometry(.034, .034, W * .8, 24).rotateZ(Math.PI / 2), dark, lap, 0, H + .004, -D / 2 + .035);
  mesh(slab(.62, .05, .012, .02, .004), dark, lap, 0, H + .002, D / 2 - .02);

  // Czech keyboard. Widths are in key units, 15 to a row.
  const U = .19, KW = 15 * U, KZ = -D / 2 + .2, rows = [["esc:1.5", ..."F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12".split(" "), ":1.5"], [..."; + ě š č ř ž ý á í é = ´".split(" "), "⌫:2"], ["tab:1.5", ..."Q W E R T Z U I O P ú )".split(" "), ":1.5"], ["caps:1.75", ..."A S D F G H J K L ů §".split(" "), "enter:2.25"], ["shift:2.25", ..."Y X C V B N M , . -".split(" "), "shift:2.75"], ["ctrl:1.25", "fn", "alt:1.25", ":6.25", "alt:1.25", "ctrl", "‹", "ˇ", "›"]], keys = [];
  let kz = 0; rows.forEach((r, n) => { const h = n ? 1 : .62; let kx = 0; for (const k of r) { const [t, w = 1] = k.split(":"); keys.push({ t, w: +w, h, x: kx, z: kz }); kx += +w; } kz += h; });
  const KD = kz * U; mesh(sheet(KW + .05, KD + .05, .035).rotateX(-Math.PI / 2), dark, lap, 0, H + .001, KZ + KD / 2);
  const kinds = Map.groupBy ? Map.groupBy(keys, k => k.w + "x" + k.h) : keys.reduce((m, k) => m.set(k.w + "x" + k.h, [...(m.get(k.w + "x" + k.h) || []), k]), new Map()), cap = new T.MeshStandardMaterial({ color: 0x1b1b1e, metalness: 0, roughness: .62 }), at = new T.Matrix4();
  for (const ks of kinds.values()) { const m = new T.InstancedMesh(slab(ks[0].w * U - .022, ks[0].h * U - .022, .018, .024, .004), cap, ks.length); ks.forEach((k, i) => m.setMatrixAt(i, at.makeTranslation(-KW / 2 + (k.x + k.w / 2) * U, H + .019, KZ + (k.z + k.h / 2) * U))); lap.add(m); }
  const legend = flat({ map: paint(2048, Math.round(2048 * kz / 15), c => { const u = 2048 / 15; c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle"; for (const k of keys) { c.font = `500 ${k.t.length > 1 ? 24 : 50}px "Schibsted Grotesk Variable", system-ui, sans-serif`; c.fillText(k.t, (k.x + k.w / 2) * u, (k.z + k.h / 2) * u); } }), depthWrite: false });
  mesh(new T.PlaneGeometry(KW, KD).rotateX(-Math.PI / 2), legend, lap, 0, H + .0205, KZ + KD / 2);
  const pad = metal.clone(); pad.roughness = .46; pad.color.set(0xb5b7bc); mesh(sheet(1.24, .72, .05).rotateX(-Math.PI / 2), dark, lap, 0, H + .0008, .64); mesh(sheet(1.228, .708, .046).rotateX(-Math.PI / 2), pad, lap, 0, H + .0016, .64);

  // The lid turns around its back edge; the screen is on its underside.
  lid.position.set(0, H + .022, -D / 2 + .02); mesh(slab(W, D, .042, .15, .012), metal, lid, 0, .042, D / 2); mesh(sheet(W - .03, D - .03, .135).rotateX(Math.PI / 2), glass, lid, 0, -.0006, D / 2);
  const SW = W - .13, SH = SW / 1.6, screen = sheet(SW, SH, .05).rotateX(Math.PI / 2), front = flat({ color: 0 }), next = flat({ opacity: 0 }); mesh(screen, front, lid, 0, -.0016, .115 + SH / 2); mesh(screen, next, lid, 0, -.0026, .115 + SH / 2).renderOrder = 1;
  const word = new T.MeshStandardMaterial({ color: 0x55565b, metalness: 1, roughness: .12, transparent: true, map: paint(1024, 256, c => { c.fillStyle = "#fff"; c.font = '750 190px "Schibsted Grotesk Variable", system-ui, sans-serif'; c.letterSpacing = "-9px"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("StudyHub", 512, 128); }) });
  mesh(new T.PlaneGeometry(1.2, .3).rotateX(-Math.PI / 2), word, lid, 0, .0432, D / 2);

  const blot = (w, d, r, blur) => paint(512, 512, c => { c.shadowColor = "#000"; c.shadowBlur = blur; c.shadowOffsetX = 2000; c.beginPath(); c.roundRect(256 - w / 2 - 2000, 256 - d / 2, w, d, r); c.fill(); });
  const shade = flat({ map: blot(290, 262, 26, 80), opacity: .5, depthWrite: false }); mesh(new T.PlaneGeometry(W * 1.8, D * 2.02).rotateX(-Math.PI / 2), shade, lap, 0, -.004, .05).renderOrder = -1;

  // The phone stands upright, facing you.
  const tel = new T.Group(), PH = 1.66, PW = .8; rig.parent.add(tel); mesh(slab(PW, PH, .085, .13, .02).rotateX(-Math.PI / 2).translate(0, 0, -.0425), metal, tel); mesh(sheet(PW - .022, PH - .022, .12), glass, tel, 0, 0, .0432); const chat = flat({ color: 0 }); mesh(sheet(PW - .062, PH - .062, .1), chat, tel, 0, 0, .0442);
  const glow = new T.PointLight(0x9cc4ff, 0, 6, 1.6); glow.position.set(0, 1, -.35); lap.add(glow); const rim = new T.DirectionalLight(0xffffff, 0); rim.position.set(-3, 4, -5); scene.add(rim);

  const load = (n, f) => new T.TextureLoader().loadAsync(`/assets/img/obrazovky/${n}.webp`).then(t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = gl.capabilities.getMaxAnisotropy(); f(t); dirty = true; });
  const shots = []; let dirty = true, born = 0, seenAt = "";
  // Scenes: x and y as parts of the window, width as part of the window (and its limit as part of the height), tilt, turn, lid, picture, darkness; then the phone: x, y, height, turn.
  const wide = [[0, -.4, .7, .86, 15, 0, 58, 0, 0, .8, -1.2, .8, -40], [0, -.43, .8, 1.06, 9, 0, 103, 0, 0, .8, -1.2, .8, -40], [.23, -.52, .86, 1.62, 13, -24, 106, 1, 0, .8, -1.2, .8, -40], [-.23, -.52, .86, 1.62, 13, 24, 106, 2, 0, .8, -1.2, .8, -40], [0, -.43, .74, .98, 15, 0, 106, 3, 1, .5, -1.2, .8, -40], [.3, -.36, .6, 1, 11, -30, 106, 3, 1, .06, -.03, .8, 16], ...Array(7).fill([1.25, -.42, .6, 1, 11, -70, 106, 3, 1, 0, 0, .8, 0]), [0, -.44, .74, .98, 13, 0, 104, 0, 0, .8, -1.2, .8, -40], [0, -.21, .5, .74, 40, -24, 0, 0, 0, .8, -1.2, .8, -40]];
  const slim = [[0, -.33, .9, 9, 17, 0, 60, 0, 0, 1, -1.2, .5, -40], [0, -.27, 1.02, 9, 12, 0, 103, 0, 0, 1, -1.2, .5, -40], [.3, -.42, 1.95, 1.3, 13, -20, 106, 1, 0, 1, -1.2, .5, -40], [-.3, -.42, 1.95, 1.3, 13, 20, 106, 2, 0, 1, -1.2, .5, -40], [0, -.3, 1, 9, 16, 0, 106, 3, 1, 1, -1.2, .5, -40], [.28, -.3, 1.05, 9, 12, -26, 106, 3, 1, 0, -.15, .58, 12], ...Array(7).fill([1.9, -.3, 1.05, 9, 12, -60, 106, 3, 1, 0, -.07, .5, 0]), [0, -.27, 1, 9, 12, 0, 104, 0, 0, 1, -1.2, .5, -40], [0, -.24, .86, 9, 40, -20, 0, 0, 0, 1, -1.2, .5, -40]];
  const rad = Math.PI / 180, day = new T.Color("#f5f5f7"), night = new T.Color("#000"), bg = new T.Color();
  // Under a centred headline the laptop shrinks until its top edge clears the words.
  const place = (v, turn, lidTo) => { const VW = VH * cam.aspect, k = Math.min(v[2] * VW, v[3] * VH) / W; rig.position.set(v[0] * VW, v[1] * VH, 0); rig.scale.setScalar(k); rig.rotation.set(v[4] * rad, 0, 0); lap.rotation.y = turn * rad; lid.rotation.x = -lidTo * rad; }, tip = new T.Vector3();
  const edge = v => { place(v, v[5], v[6]); scene.updateMatrixWorld(true); return Math.min(...[-1, 1].map(s => (1 - tip.set(s * W / 2, .042, v[6] ? D : .02).applyMatrix4(lid.matrixWorld).project(cam).y) / 2 * innerHeight)); };
  let S = wide; const fit = () => {
    const small = innerWidth <= 820; S = (small ? slim : wide).map(v => [...v]); cam.updateMatrixWorld();
    for (let i = SPLIT; i <= LAST; i++) S[i][11] = 660 * scaleOf() / innerHeight;
    $$(".say").forEach(e => {
      const v = S[e.dataset.s], top = e.matches(".top"), floor = e.offsetTop + e.offsetHeight + innerHeight * (small ? .075 : .03); if (!top && !small) return;
      for (let n = 0; n < 60 && edge(v) < floor; n++) { v[2] *= .98; v[3] = Math.min(v[3], v[2] * cam.aspect); v[1] = Math.max(v[1] - .003, -.5); }
      for (let n = 0; n < 6; n++) v[1] += Math.max(0, edge(v) - floor) / innerHeight * .8;
      if (!top) v[11] = Math.min(v[11], (innerHeight - floor) / innerHeight), v[10] = -(floor / innerHeight - .5 + v[11] / 2);
    }); dirty = true;
  };
  const size = () => { if (off()) return; gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(innerWidth, $("#view").clientHeight, false); cam.aspect = innerWidth / $("#view").clientHeight; cam.updateProjectionMatrix(); fit(); }; new ResizeObserver(size).observe($("#view")); size();

  draw = (x, ms) => {
    if (window.notebook?.held) { born = window.notebook.again ? 0 : 1; return; } if (!shots[0]) return; born ||= ms; const rise = calm ? 1 : 1 - (1 - clamp((ms - born) / 1700)) ** 4, m = mid.getBoundingClientRect(), now = x.toFixed(4) + rise + (m.top > 40) + (m.top <= 0 && m.bottom >= innerHeight);
    if (now === seenAt && !dirty) return; seenAt = now; dirty = false;
    const i = Math.min(x < 13 ? LAST - 1 : 13, Math.floor(x)), t = i === SPLIT - 1 ? smooth(.1, .56, x - i) : smooth(.14, .86, x - i), v = S[i].map((a, k) => mix(a, S[i + 1][k], t)), VW = VH * cam.aspect, n = v[8];
    bg.lerpColors(day, night, smooth(.3, .75, n)); document.documentElement.style.background = bg.getStyle(); nav.classList.toggle("dark", n > .5 && m.top > 40);
    if (m.top <= 0 && m.bottom >= innerHeight) return;
    place(v, v[5], x < 1 ? mix(2, v[6], rise) : v[6]);
    const a = shots[S[i][7]], b = shots[S[i + 1][7]], swap = smooth(.36, .62, x - i); front.map = a || shots[0]; front.color.set(0xffffff); front.needsUpdate = !front.map; next.map = b || front.map; next.opacity = a === b ? 0 : swap; next.visible = next.opacity > 0;
    if (!front.ready) { front.ready = true; front.needsUpdate = next.needsUpdate = true; }
    scene.environmentIntensity = mix(1, .05, n); glow.intensity = 1.5 * n; rim.intensity = .9 * n; shade.opacity = .5 * (1 - n); legend.opacity = mix(.72, 1, n); word.opacity = v[6] < 60 ? 1 : 0;
    tel.position.set(v[9] * VW, v[10] * VH, 1.2); const q = v[11] * VH / PH * (1 - 1.2 / 9) * (i === SPLIT - 1 ? 1 - .005 * t : 1); tel.scale.setScalar(q); tel.rotation.set(0, v[12] * rad, 0); tel.visible = v[10] > -1 && x < SWAP + .02; lap.visible = x < SPLIT || x > LAST;
    gl.render(scene, cam);
  };
  await document.fonts.load('700 40px "Schibsted Grotesk Variable"').catch(() => {}); fit();
  await load("prehled", t => { shots[0] = t; });
  load("rozvrh", t => { shots[1] = t; }); load("predmet", t => { shots[2] = t; }); load("vecer", t => { shots[3] = t; }); load("telefon", t => { chat.map = t; chat.color.set(0xffffff); chat.needsUpdate = true; });
  window.notebook = { lid, SW, SH, TW: PW - .062, TH: PH - .062, pose: i => S[i], shot: i => shots[i], gl, scene, cam, VH, PH, lap, front, next, tel, chat, glow, rim, shade, legend, word, place, edge, load, wake: () => { load("telefon", t => { chat.map = t; chat.needsUpdate = true; }); size(); } }; dispatchEvent(new Event("notebook"));
} catch (e) { console.warn("3D is not available", e); root.classList.add("flat"); }
