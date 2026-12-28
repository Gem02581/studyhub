// The second reveal, with sound. The old page fills the screen and falls apart piece by piece, the camera does not move and nothing hints at a laptop.
// Only when the last piece is gone does the dark screen catch the light; the lid snaps shut and opens on the new landing page, which grows until it is the real one.
// The hits share their times with the soundtrack (sounds/reveal.mp3): change one, change both.
export const END = 11.2, pause = 3.2, sound = "/sounds/reveal.mp3", silence = [[7.3, 7.7]];
// The collapse is written in its own units and played slower; everything after "clear" is in seconds of the film.
const SLOW = 4 / 2.25, CUE = { tear: .28, slip: .385, drop: .5, hit: .62, rip: .8, swing: .94, knock: 1.08, thud: 1.24, chat: 1.45, hero: 1.52, nav: 1.58, brand: 1.88, hang: 1.8, tick: 2, clear: 4, close: 6.45, shut: 7.3, open: 7.7 };
const clamp = x => Math.min(1, Math.max(0, x)), mix = (a, b, t) => a + (b - a) * t, part = (a, b, t) => clamp((t - a) / (b - a)), soft = x => x * x * x * (x * (x * 6 - 15) + 10), out = x => 1 - (1 - x) ** 3, rad = Math.PI / 180;
const wobble = (s, speed, fade) => s > 0 ? Math.sin(s * speed) * Math.exp(-s * fade) : 0;
let P = {}, H = 0, fresh = null, glint = null;

export function layout(root, host) {
  const w = innerWidth, h = H = innerHeight, $ = s => root.querySelector(s), all = s => [...root.querySelectorAll(s)], rect = el => el.getBoundingClientRect(), page = $(".old-html"), body = $(".old-body"), shell = $("#appShell");
  Object.assign(host.style, { width: w + "px", height: h + "px" }); page.style.cssText = "position:absolute;inset:0;overflow:clip"; body.style.cssText += ";position:relative;height:100%;min-height:0;margin:0"; $("footer")?.remove(); $("main").style.overflow = "visible";
  const still = document.createElement("style"); still.textContent = ".bare{background:none!important;border-color:transparent!important;box-shadow:none!important;backdrop-filter:none!important}.bare::before,.bare::after{display:none!important}*{animation:none!important;transition:none!important}"; root.append(still);
  $(".study-hero h1 span").style.cssText = "background:linear-gradient(90deg,var(--appearance-accent),var(--appearance-accent-strong) 70%,var(--appearance-accent));-webkit-background-clip:text;background-clip:text"; // lost when the page was saved
  const dark = document.createElement("div"); dark.style.cssText = "position:absolute;inset:0;background:#000;opacity:0"; shell.before(dark); shell.style.cssText += ";position:relative;min-height:0;isolation:isolate";
  const over = document.createElement("div"); over.style.cssText = "position:absolute;inset:0;z-index:30;pointer-events:none"; body.append(over);
  const lift = el => { const r = rect(el), c = [r.left + r.width / 2, r.top + r.height / 2], ew = el.offsetWidth, eh = el.offsetHeight; over.append(el); el.style.cssText += `;position:absolute;margin:0;width:${ew}px;height:${eh}px;left:${c[0] - ew / 2}px;top:${c[1] - eh / 2}px`; return { x: c[0], y: c[1], w: ew, h: eh }; };
  const chat = $("#globalChatSidebar"), hasChat = rect(chat).left < w - 1; if (hasChat) chat.style.height = h - rect(chat).top + "px"; else chat.style.display = "none";

  // The glass tile; phones never showed it, there a glassy button from the header takes its part.
  const art = $(".study-hero-art"), panel = $("#homeAlertsOverview"), pr = rect(panel); const own = art.getClientRects().length > 0, tile = own ? art : $(".app-topbar-actions > :nth-child(2)"); const at = own ? lift(tile) : (() => { const r = rect(tile); tile.style.cssText += ";position:relative;z-index:9"; return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; })();
  // The changes panel is two halves that share a crease, so it can really bend.
  const bent = document.createElement("div"), crease = Math.min(pr.width * .92, Math.max(pr.width * .3, at.x - pr.left)); bent.style.cssText = `position:absolute;left:${pr.left}px;top:${pr.top}px;width:${pr.width}px;height:${pr.height}px;transform-origin:0 0;z-index:3`; over.prepend(bent);
  const halves = [0, 1].map(i => { const c = panel.cloneNode(true); c.style.cssText = `position:absolute;inset:0;margin:0;height:100%;transform-origin:${i ? crease : 0}px 0;clip-path:${i ? `inset(-40px -40px -40px ${crease - .5}px)` : `inset(-40px ${pr.width - crease - .5}px -40px -40px)`}`; bent.append(c); return c; }); panel.style.visibility = "hidden";
  const exams = $("#homeExamsOverview"), table = $("#homeLessonOverview"), boxes = all("#quickDashboardGrid > div").map(el => el.children.length === 1 ? el.firstElementChild : el), hero = $(".study-hero"); exams.style.cssText += ";position:relative;z-index:4"; table.style.cssText += ";position:relative;z-index:2"; hero.style.cssText += ";position:relative;z-index:6"; for (const b of boxes) b.style.position = "relative";
  // The bar behind the navigation is a piece too.
  const top = $(".app-topbar"), bar = document.createElement("div"); bar.className = "app-topbar"; bar.style.cssText = "position:absolute;inset:0;z-index:-1;padding:0;margin:0;min-height:0;height:auto"; top.prepend(bar); top.classList.add("bare"); top.style.isolation = "isolate"; bar.nextElementSibling;
  const nav = [...all(".app-topbar-actions > *"), $(".app-topbar-status"), ...all(".app-topbar-nav > *")].filter(el => el !== tile && el.getClientRects().length && rect(el).left < w).sort((a, b) => rect(b).left - rect(a).left), badge = $(".landing-brand-mark"), name = badge.nextElementSibling;
  for (const el of [...nav, badge, name]) el.style.position = "relative"; badge.style.zIndex = 5; name.style.display = getComputedStyle(name).display === "none" ? "none" : "inline-block"; for (const el of nav) if (getComputedStyle(el).display === "inline") el.style.display = "inline-block";
  const dot = hasChat ? chat.querySelector("span.rounded-full") : $(".study-hero-eyebrow");
  // The strip that jumps sideways is a copy of the page seen through a slit.
  const tr = rect($(".study-hero h1")), slit = Math.round(tr.top + tr.height * .3), strip = page.cloneNode(true); strip.style.cssText += `;visibility:hidden;z-index:50;clip-path:inset(${slit}px 0 ${h - slit - 44}px)`; page.after(strip);
  const r1 = boxes.map(rect), tr2 = rect(table), er = rect(exams);
  P = { dark, tile, own, at, pr, bent, halves, crease, chat: hasChat && chat, dot, strip, exams, er, table, tr2, boxes, r1, hero, nav, badge, name, bar, gone: new Set() };
}

// ---------- 0.0 to 4.0: the page falls apart ----------
const move = (el, x, y, z = 0, extra = "") => { el.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${z.toFixed(3)}deg)${extra}`; };
const drop = (s, g = 11, v = .3) => s > 0 ? H * (v * s + g * s * s / 2) : 0;
function collapse(t) {
  const { dark, tile, at, pr, bent, halves, crease, chat, dot, strip, exams, table, tr2, boxes, r1, hero, nav, badge, name, bar } = P;
  dot.style.opacity = t > .07 && t < .115 || t > .16 && t < .215 ? .06 : 1;
  const jump = t < CUE.tear ? 0 : t < .306 ? 34 : t < .334 ? -18 : t < .368 ? 11 : 0; strip.style.visibility = jump ? "visible" : "hidden"; strip.style.transform = `translateX(${jump}px)`;
  // The tile slips, catches, lets go, lands on its corner and tumbles away.
  const reach = Math.hypot(at.w, at.h) / 2 * .97, D = pr.top + 6 - reach - at.y, slip = out(part(CUE.slip, .445, t)), away = P.own ? 1 : -1, base = P.own ? 7 : 0; let x = 0, y = slip * at.h * .07, z = base + slip * 5 + wobble(t - .445, 60, 26) * 2;
  if (t > CUE.drop) { const q = part(CUE.drop, CUE.hit, t); y = mix(y, D, q * q); z = mix(base + 5, base > 0 ? 47 : 43, q); }
  if (t > CUE.hit) { const s = t - CUE.hit; x = away * H * .5 * s; y = D + 28 * out(part(0, .05, s)) + H * (-.75 * s + 5.4 * s * s); z += away * 210 * s; } move(tile, x, y, z);
  // The changes panel: dented where it was hit, torn off on the right, swinging on its left corner.
  const s = t - CUE.hit, dent = s > 0 ? 34 * (1 - Math.exp(-s * 60)) * (1 + wobble(s, 44, 12) * .5) : 0, a = Math.asin(Math.min(.5, dent / crease)), rest = Math.max(40, pr.width - crease), hold = -Math.asin(Math.min(.6, dent / rest)), loose = part(CUE.rip, 1.02, t), swing = part(CUE.rip, CUE.swing, t) ** 2 * 7 + (t > CUE.swing ? 26 * (t - CUE.swing) + wobble(t - CUE.swing, 40, 14) * 1.6 : 0), f = t - 1.12;
  halves[0].style.transform = `rotate(${a}rad)`; halves[1].style.transform = `translate(${crease * Math.cos(a) - crease}px,${crease * Math.sin(a)}px) rotate(${mix(hold, .1, out(loose)) + (loose > 0 && loose < 1 ? Math.sin(loose * 9) * .03 : 0)}rad)`; move(bent, f > 0 ? H * .12 * f : 0, drop(f), swing);
  // It hits the card with the tests; the two boxes fly out and knock the timetable down.
  const c = t - CUE.swing, down = t - 1.14; exams.style.transformOrigin = "12% 0"; move(exams, 0, (c > 0 ? 9 * out(part(0, .05, c)) : 0) + drop(down), (c > 0 ? 2.6 * out(part(0, .07, c)) + wobble(c, 38, 11) * .8 : 0) + (down > 0 ? -34 * down : 0));
  boxes.forEach((b, i) => {
    const from = CUE.swing + .01 + i * .03, land = i ? CUE.thud : CUE.knock, turn = i ? 24 : -15, dist = Math.max(24, tr2.top + (i ? 34 : 12) - r1[i].bottom), q = part(from, land, t), s = t - land; b.style.zIndex = 3 + i;
    move(b, (i ? 1 : -1) * (26 * q + (s > 0 ? H * .22 * s : 0)), dist * q * q + (s > 0 ? H * (-.35 * s + 5.6 * s * s) : 0) - (down > 0 ? drop(down) : 0), turn * q + (s > 0 ? turn * 5 * s : 0));
  });
  const k = t - CUE.knock, d = t - CUE.thud; table.style.transformOrigin = "80% 0"; move(table, 0, (k > 0 ? wobble(k, 42, 13) * 7 : 0) + drop(d, 10, .8), (k > 0 ? -1.1 * out(part(0, .05, k)) : 0) + (d > 0 ? 40 * d : 0));
  // The chat peels off from the top, leaning into the page.
  if (chat) { const q = part(CUE.chat, 1.86, t) ** 2, s = t - 1.68; chat.style.transformOrigin = "100% 100%"; chat.style.zIndex = 8; chat.style.transform = `perspective(1400px) translateY(${drop(s, 12, .2).toFixed(1)}px) rotateX(${(-34 * q).toFixed(2)}deg) rotate(${(-40 * q).toFixed(2)}deg)`; }
  const m = t - CUE.hero; hero.style.transformOrigin = "0 0"; move(hero, m > 0 ? -H * .05 * m : 0, drop(m, 11.5, .1), m > 0 ? 5 * out(part(0, .12, m)) + 14 * m : 0);
  nav.forEach((el, i) => { const s = t - CUE.nav - i * .27 / Math.max(1, nav.length - 1); if (s > 0) move(el, H * ((i * 37 % 11) / 11 - .5) * .35 * s, drop(s, 17, -.35), ((i * 53 % 13) / 13 - .5) * 420 * s); });
  const n = t - CUE.brand; if (n > 0) move(name, -H * .05 * n, drop(n, 18, 0), 130 * n); const r = t - 1.84; bar.style.transformOrigin = "100% 0"; move(bar, 0, drop(r, 15, 0), r > 0 ? -16 * r : 0);
  // The red badge hangs by one corner, then goes last.
  const g = t - CUE.hang, l = t - CUE.tick; badge.style.transformOrigin = "12% 12%"; const hang = g > 0 ? 45 * (1 - Math.exp(-Math.min(g, .2) * 9) * Math.cos(Math.min(g, .2) * 26)) : 0; move(badge, 0, l > 0 ? H * (1.4 * l + 12 * l * l) : 0, hang + (l > 0 ? 160 * l : 0));
  dark.style.opacity = soft(part(1.3, 2.05, t));
}

// ---------- 4.0 to 11.2: the laptop ----------
export function direct(b, { box, host, pin, place }) {
  const { gl, scene, cam, lap, lid, front, next, tel, chat, glow, rim, shade, legend, word, VH } = b, rig = lap.parent, w = innerWidth, h = innerHeight, T = Math.tan(13 * rad), view = gl.domElement, ratio = b.SW / b.SH;
  const bw = Math.max(w, h * ratio), bh = bw / ratio, ox = (bw - w) / 2, size = { w: bw, h: bh }; b.held = b.again = true; host.style.height = h + "px";
  // The new landing page as it will stand at the end: its picture is drawn once, larger than the window, its words are a copy of the real ones.
  const land = document.getElementById("publicLanding"), copy = document.createElement("canvas"), words = document.createElement("div"), light = (on) => { scene.environmentIntensity = on ? 1 : 0; glow.intensity = 0; rim.intensity = 0; shade.opacity = on ? .5 : 0; legend.opacity = .72; word.opacity = on ? 1 : 0; };
  fresh = document.createElement("div"); fresh.id = "rvNew"; fresh.inert = true; fresh.setAttribute("aria-hidden", "true"); Object.assign(fresh.style, { width: bw + "px", height: bh + "px" }); words.style.cssText = `left:${ox}px;width:${w}px;height:${h}px`;
  for (const el of [land.querySelector('[data-s="0"]'), land.querySelector(".nav")]) { const c = el.cloneNode(true); c.classList.add("on"); c.classList.remove("dark"); c.style.setProperty("--o", 1); c.style.setProperty("--d", 0); words.append(c); }
  tel.visible = false; lap.visible = true; next.visible = false; front.map = b.shot(0); front.color.set(0xffffff); front.needsUpdate = true; place(b.pose(0), b.pose(0)[5], 2); light(true);
  gl.setSize(bw, bh, false); cam.setViewOffset(w, h, -ox, 0, bw, bh); gl.render(scene, cam); copy.width = view.width; copy.height = view.height; copy.getContext("2d").drawImage(view, 0, 0); cam.clearViewOffset(); gl.setSize(w, view.clientHeight, false); fresh.append(copy, words); view.after(fresh);
  front.map = null; front.color.set(0); front.needsUpdate = true; light(false);
  glint = document.createElement("div"); glint.id = "rvGlint"; glint.innerHTML = "<i><b></b></i><i><b></b></i>"; Object.assign(glint.style, { width: bw + "px", height: bh + "px" }); box.prepend(glint);

  // Poses of the laptop: scale, x, y, tilt, turn, lid. In "full" its screen covers the window exactly.
  const a = bw / h, zl = lid.position.z + .002, k0 = 18 * T * a / (b.SW + 2 * zl * T * a), full = [k0, 0, (9 - k0 * zl) * T - k0 * (lid.position.y + .115 + b.SH), 0, 0, 90], small = w <= 820, VW = VH * cam.aspect, show = [Math.min((small ? .86 : .62) * VW, .98 * VH) / 3.2, 0, (small ? -.16 : -.31) * VH, 17, -11, 104];
  const blend = (p, q, t) => p.map((v, i) => i ? mix(v, q[i], t) : v * (q[i] / v) ** t), put = v => { rig.scale.setScalar(v[0]); rig.position.set(v[1], v[2], 0); rig.rotation.set(v[3] * rad, 0, 0); lap.rotation.y = v[4] * rad; lid.rotation.x = -v[5] * rad; }; let white = false, over = false;
  // Draw every new view once now, while the old page stands still; the first time takes the graphics card a quarter of a second.
  glow.intensity = rim.intensity = scene.environmentIntensity = .2; for (const lidAt of [104, 60, 25, 0]) { put([...show.slice(0, 5), lidAt]); gl.render(scene, cam); } put(full); gl.render(scene, cam); gl.getContext().finish();

  return function at(t) {
    const falling = t < CUE.clear; box.classList.toggle("is-solid", falling); host.style.visibility = falling ? "" : "hidden"; document.documentElement.style.background = t >= END ? "#f5f5f7" : "#07090f"; if (falling) { collapse(t / SLOW); return; }
    if (!over) { over = true; collapse(CUE.clear / SLOW); }
    let v;
    if (t < CUE.open) { v = blend(full, show, soft(part(CUE.clear, 6.75, t))); if (t > CUE.close) v[5] *= (1 - part(CUE.close, CUE.shut, t) ** 2.6); v[2] += t > CUE.shut ? wobble(t - CUE.shut, 75, 42) * .008 * VH : 0; }
    else { v = blend(show, full, soft(part(8.2, END, t))); v[5] = mix(100, 90, soft(part(9, END, t))) * soft(part(CUE.open - .15, 9.9, t)); }
    put(v); const opening = t >= CUE.open; if (opening && !white) { white = true; front.color.set(0xf5f5f7); }
    const spill = Math.sin(Math.PI * part(CUE.open, 11.9, t)); scene.environmentIntensity = .2 * soft(part(4.2, 6, t)); rim.intensity = 1.3 * soft(part(CUE.clear, 5.2, t)); glow.intensity = opening ? 6.5 * spill * soft(part(22, 62, v[5])) : 0; legend.opacity = .85 * part(4.6, 6, t); word.opacity = v[5] < 60 ? 1 : 0; gl.render(scene, cam);
    // A thin reflection runs along the edge of the dark screen before anything else can be seen.
    const shine = t < CUE.close; if (!shine) glint.style.opacity = 0; else { pin(b, false, glint, size); const [across, along] = glint.querySelectorAll("b"); across.style.transform = `translateX(${mix(-100, 300, soft(part(4, 5.5, t))).toFixed(1)}%)`; along.style.transform = `translateY(${mix(-100, 260, soft(part(4.5, 6.2, t))).toFixed(1)}%)`; glint.style.opacity = 1 - part(5.8, 6.4, t); }
    if (opening) { const facing = pin(b, false, fresh, size); fresh.style.opacity = facing && v[5] > 4 ? 1 : .001; fresh.style.borderRadius = `${bw * .0163 * (1 - part(10.6, END, t))}px`; }
  };
}
export function clean(b) { fresh?.remove(); glint?.remove(); fresh = glint = null; if (!b) return; b.cam.clearViewOffset(); b.front.map = b.shot(0); b.front.color.set(0xffffff); b.front.needsUpdate = true; }
