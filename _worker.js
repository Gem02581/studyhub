// StudyHub – serverová část pro Cloudflare Pages (`_worker.js`).
//
// Jediná úloha: stáhnout rozvrhy z veřejných Bakalářů školy a vrátit je jako
// JSON na /api/rozvrhy. Dělá se to tady, protože Bakaláři neposílají CORS
// hlavičky a prohlížeč by je načíst nemohl.
//
// Odpověď má tvar, který appka už zná:
//   { ok, generatedAt, schedules, actual: { weekStart, weekLabel, schedules, details, changes }, subjectNames }

const BASE = "https://baka.spselitdobruska.cz/Timetable/Public/";

// Kódy tříd v Bakalářích (select #selectedClass na /Timetable/Public/).
const CLASS_IDS = {
  S1E: "2E",
  S2E: "2A",
  S3E: "27",
  S4E: "24",
  T1A: "2F",
  T1B: "2G",
  T2A: "2B",
  T2B: "2C",
  T3A: "28",
  T3B: "29",
  T4A: "25",
  T4B: "26"
};

const DAYS = ["Po", "Út", "St", "Čt", "Pá"];
const SLOTS = 9;
// Výchozí hodnota, když by rozvrh skupiny neuváděl.
const GROUPS = ["P1", "P2"];

// Třída se dělí na dvě nebo čtyři skupiny (u některých předmětů je málo vybavení,
// takže část třídy má v tu hodinu jiný předmět v jiné učebně). Skupiny se čtou
// z rozvrhu – jsou to názvy P1, P2, P3, P4.
function classGroupsOf(data) {
  const names = new Set();
  for (const day of (data && data.Days) || []) {
    for (const hour of day.Hours || []) {
      for (const atom of atomsOf(hour)) {
        for (const name of groupsOf(atom)) {
          if (/^P\d+$/.test(name)) names.add(name);
        }
      }
    }
  }
  const list = [...names].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
  return list.length ? list : GROUPS;
}

// Čerstvá data 15 minut, záloha pro případ výpadku Bakalářů 7 dní.
// Verze cache – při změně tvaru odpovědi se musí zvýšit, jinak by edge
// ještě 15 minut vydával stará data.
const CACHE_VERSION = "v3";
const TTL_FRESH = 900;
const TTL_STALE = 604800;

function extractTimetableData(html) {
  const marker = "const timetableData = ";
  const start = html.indexOf(marker);
  if (start < 0) throw new Error("timetableData nebylo v odpovědi nalezeno");
  const from = start + marker.length;
  const end = html.indexOf("};", from);
  if (end < 0) throw new Error("timetableData je neúplné");
  return JSON.parse(html.slice(from, end + 1));
}

function isRemoved(atom) {
  return String((atom && atom.Type) || "") === "removed";
}

function atomsOf(hour) {
  return (Array.isArray(hour && hour.Atoms) ? hour.Atoms : []).filter(atom => atom && !isRemoved(atom));
}

function groupsOf(atom) {
  return String(atom.GroupsNames || "")
    .split(/[,;]/)
    .map(part => part.trim())
    .filter(Boolean);
}

// 1. hodina bez skupiny platí pro celou třídu, 2. vlastní skupina,
// 3. hodina v jiných skupinách (S1/S2/S3 u praxe) se zobrazí celé třídě.
function pickSubject(hour, group, classGroups) {
  const atoms = atomsOf(hour);
  const shared = atoms.find(atom => groupsOf(atom).length === 0);
  if (shared) return shared;
  const own = atoms.find(atom => groupsOf(atom).includes(group));
  if (own) return own;
  // Hodiny v jiných skupinách (třeba praxe Sk1/Sk2/Sk3) platí pro celou třídu.
  const classWide = atoms.find(atom => !groupsOf(atom).some(name => (classGroups || GROUPS).includes(name)));
  return classWide || null;
}

function clock(value) {
  const parts = String(value || "").split(":");
  if (parts.length < 2) return "";
  return `${parts[0].padStart(2, "0")}:${parts[1]}`;
}

function slotOf(hour, starts) {
  const byBegin = starts.indexOf(clock(hour.Begin));
  if (byBegin >= 0) return byBegin;
  if (Number.isFinite(hour.Index) && hour.Index >= 3) return hour.Index - 3;
  return -1;
}

function normTeacher(value) {
  return String(value || "")
    .split(",")
    .map(part => part.trim())
    .filter(Boolean)
    .sort()
    .join(",");
}

function detailRow(day, group, starts, classGroups) {
  const row = new Array(SLOTS).fill(null);
  // O prázdninách a svátcích je den prázdný a Bakaláři k němu dají jen název volna.
  const dayOff = String((day && day.DayOff && day.DayOffName) || "").trim();
  const removed = new Array(SLOTS).fill(dayOff && dayOff[0].toUpperCase() + dayOff.slice(1));
  for (const hour of (day && day.Hours) || []) {
    const slot = slotOf(hour, starts);
    if (slot < 0 || slot >= SLOTS) continue;
    for (const atom of (hour && hour.Atoms) || []) {
      if (!isRemoved(atom)) continue;
      const info = String(atom.ChangeInfo || "").trim();
      if (info) removed[slot] = info;
    }
    const atom = pickSubject(hour, group, classGroups);
    if (!atom) continue;
    const code = String(atom.SubjectAbbrev || "").trim();
    if (!code) continue;
    row[slot] = {
      code,
      teacher: String(atom.Teacher || "").trim(),
      room: String(atom.Room || "").trim(),
      badge: String(atom.BadgeChar || "").trim(),
      info: String(atom.ChangeInfo || "").trim()
    };
  }
  return { row, removed };
}

function diffRow(permanent, actual, removed) {
  const changes = {};
  for (let slot = 0; slot < SLOTS; slot += 1) {
    const before = permanent[slot];
    const now = actual[slot];
    if (!before && !now) continue;
    const sameLesson = before && now
      && before.code === now.code
      && before.room === now.room
      && normTeacher(before.teacher) === normTeacher(now.teacher);
    if (sameLesson && !now.info) continue;

    let kind;
    let info;
    if (!now) {
      kind = "odpadlo";
      info = removed[slot] || `Odpadá: ${before.code}`;
    } else if (!before) {
      kind = "suplovani";
      info = now.info || `Přidáno do rozvrhu: ${now.code}, ${now.teacher}, ${now.room}`;
    } else if (now.info) {
      kind = now.badge === "M" ? "zmena_mistnosti" : "suplovani";
      info = now.info;
    } else if (now.code !== before.code) {
      kind = "suplovani";
      info = `Suplování: ${now.code} (${before.code})`;
    } else if (now.room !== before.room) {
      kind = "zmena_mistnosti";
      info = `Změna místnosti: ${now.room} (${before.room})`;
    } else {
      kind = "suplovani";
      info = `Změna učitele: ${now.teacher} (${before.teacher})`;
    }

    changes[slot] = {
      kind,
      info,
      from: before ? before.code : "",
      to: now ? now.code : "",
      teacher: now ? now.teacher : "",
      room: now ? now.room : ""
    };
  }
  return changes;
}

function isoDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

// Bakaláři posílají u dnů jen "30.11." bez roku – doplní se podle aktuálního data.
function weekFor(days, nowMs) {
  const first = days && days[0];
  const match = String((first && first.Date) || "").match(/(\d{1,2})\.(\d{1,2})\./);
  if (!match) return { weekStart: "", weekLabel: "" };
  const day = Number(match[1]);
  const month = Number(match[2]);
  const now = new Date(nowMs);
  let year = now.getFullYear();
  const guess = new Date(year, month - 1, day);
  if (guess - now > 200 * 86400000) year -= 1;
  else if (now - guess > 200 * 86400000) year += 1;
  const monday = new Date(year, month - 1, day);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const friday = new Date(monday);
  friday.setDate(monday.getDate() + 4);
  return {
    weekStart: isoDate(monday),
    weekLabel: `${monday.getDate()}. ${monday.getMonth() + 1}. – ${friday.getDate()}. ${friday.getMonth() + 1}.`
  };
}

async function load(kind, id) {
  const res = await fetch(`${BASE}${kind}/Class/${encodeURIComponent(id)}`, {
    headers: {
      "User-Agent": "StudyHub timetable sync (+https://studyhub.work)",
      "Accept": "text/html"
    }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return extractTimetableData(await res.text());
}

// Týden se dá použít, když v něm jsou hodiny, nebo když škola hlásí volno.
// Prázdný týden bez vysvětlení znamená, že ho škola ještě nezveřejnila.
function isPublished(week) {
  return Boolean(week) && (week.Days || []).some(day => day.DayOff || (day.Hours || []).some(hour => atomsOf(hour).length));
}

function compareWeek(permanent, week, classGroups, starts) {
  const schedules = {}, details = {}, changes = {};
  classGroups.forEach(group => {
    schedules[group] = {};
    details[group] = {};
    changes[group] = {};
    DAYS.forEach((dayName, index) => {
      const usual = detailRow((permanent.Days || [])[index], group, starts, classGroups).row;
      const now = detailRow((week.Days || [])[index], group, starts, classGroups);
      schedules[group][dayName] = now.row.map(item => (item ? item.code : ""));
      details[group][dayName] = now.row.map(item => (item ? [item.teacher, item.room] : null));
      changes[group][dayName] = diffRow(usual, now.row, now.removed);
    });
  });
  return { schedules, details, changes };
}

async function fetchClass(code, id, nowMs) {
  const permanent = await load("Permanent", id);
  const starts = (permanent.Hours || []).slice(0, SLOTS).map(hour => clock(hour.BeginTime));

  const names = {};
  for (const day of [...(permanent.Days || [])]) {
    for (const hour of day.Hours || []) {
      for (const atom of atomsOf(hour)) {
        const abbrev = String(atom.SubjectAbbrev || "").trim();
        const text = String(atom.SubjectText || "").trim();
        if (abbrev && text) names[abbrev] = text;
      }
    }
  }

  const classGroups = classGroupsOf(permanent);
  const schedule = {};
  classGroups.forEach(group => {
    schedule[group] = {};
    DAYS.forEach((dayName, index) => {
      schedule[group][dayName] = detailRow((permanent.Days || [])[index], group, starts, classGroups).row.map(item => (item ? item.code : ""));
    });
  });

  // Příští týden je potřeba od pátku do neděle a o prázdninách, jinak by v pondělí chybělo suplování.
  const week = async kind => {
    const data = await load(kind, id).catch(() => null);
    return isPublished(data) ? { ...weekFor(data.Days, nowMs), ...compareWeek(permanent, data, classGroups, starts), off: data.Days.every(day => day.DayOff) } : null;
  };
  const actual = await week("Actual");
  const weekend = [5, 6, 0].includes(new Date(nowMs).getUTCDay());
  const next = weekend || !actual || actual.off ? await week("Next") : null;

  return { code, schedule, names, weeks: [actual, next] };
}

// Jeden týden všech tříd. Bere se jen od tříd, které hlásí stejné pondělí.
function mergeWeek(results, index) {
  const out = { weekStart: "", weekLabel: "", schedules: {}, details: {}, changes: {} };
  for (const result of results) {
    const week = !result.failed && result.weeks[index];
    if (!week || !week.weekStart || (out.weekStart && out.weekStart !== week.weekStart)) continue;
    out.weekStart = week.weekStart;
    out.weekLabel = week.weekLabel;
    for (const key of ["schedules", "details", "changes"]) out[key][result.code] = week[key];
  }
  return out;
}

async function buildPayload(nowMs) {
  const entries = Object.entries(CLASS_IDS);
  const results = await Promise.all(entries.map(async ([code, id]) => {
    try {
      return await fetchClass(code, id, nowMs);
    } catch (error) {
      return { code, failed: true, reason: String(error && error.message || error) };
    }
  }));

  const schedules = {};
  const subjectNames = {};
  const failed = [];

  for (const result of results) {
    if (result.failed) {
      failed.push({ code: result.code, reason: result.reason });
      continue;
    }
    schedules[result.code] = result.schedule;
    Object.assign(subjectNames, result.names);
  }

  if (!Object.keys(schedules).length) throw new Error("Bakaláři nevrátily ani jednu třídu");

  return {
    ok: true,
    generatedAt: new Date(nowMs).toISOString(),
    partial: failed.length ? failed : undefined,
    schedules,
    actual: { ...mergeWeek(results, 0), next: mergeWeek(results, 1) },
    subjectNames
  };
}

function jsonResponse(body, headers, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
      ...headers
    }
  });
}

// Limit požadavků na IP proti zahlcení API a Bakalářů.
// Počítadlo v paměti isolate nestačilo (Cloudflare jich při zátěži pustí víc),
// takže se počet drží ve sdílené edge cache, kterou vidí všechny instance
// v dané lokalitě. Je to best-effort, ne náhrada DDoS ochrany Cloudflare.
const RATE_WINDOW_MS = 60000;
// 240 za minutu zvládne i celá třída za jedním školním NATem najednou.
const RATE_MAX = 240;
const rateHits = new Map();

function isRateLimitedLocal(ip) {
  const bucket = Math.floor(Date.now() / RATE_WINDOW_MS);
  const key = `${ip}|${bucket}`;
  const count = (rateHits.get(key) || 0) + 1;
  rateHits.set(key, count);
  if (rateHits.size > 4000) {
    for (const oldKey of rateHits.keys()) {
      if (!oldKey.endsWith(`|${bucket}`)) rateHits.delete(oldKey);
    }
  }
  return count > RATE_MAX;
}

async function countSharedHit(ip) {
  const bucket = Math.floor(Date.now() / RATE_WINDOW_MS);
  const key = new Request(`https://studyhub.work/__rate/${bucket}/${encodeURIComponent(ip)}`);
  let seen = 0;
  try {
    const cached = await caches.default.match(key);
    if (cached) seen = Number(await cached.text()) || 0;
  } catch (error) {}
  seen += 1;
  try {
    await caches.default.put(key, new Response(String(seen), {
      headers: { "cache-control": `public, max-age=${Math.ceil(RATE_WINDOW_MS / 1000) * 2}` }
    }));
  } catch (error) {}
  return seen;
}

// Souběžné požadavky sdílí jedno stažení z Bakalářů/žádná stampede.
let inFlightBuild = null;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/rozvrhy" && url.pathname !== "/api/rozvrhy/") {
      // Appka má skutečné adresy (/informace, /hledat, /predmet/mat, /rozvrh).
      // Statické soubory se servírují normálně; když cesta neexistuje a jde
      // o načtení stránky v prohlížeči, vrátí se shell index.html a routu
      // dopočítá JavaScript. API a soubory s příponou zůstávají nedotčené.
      const response = await env.ASSETS.fetch(request);
      const wantsShell = request.method === "GET"
        && response.status === 404
        && !url.pathname.includes(".")
        && String(request.headers.get("accept") || "").includes("text/html");
      if (!wantsShell) return response;
      const shellUrl = new URL(request.url);
      shellUrl.pathname = "/index.html";
      shellUrl.search = "";
      const shell = await env.ASSETS.fetch(new Request(shellUrl.toString(), request));
      if (!shell.ok) return response;
      const headers = new Headers(shell.headers);
      headers.set("content-type", "text/html; charset=utf-8");
      headers.set("cache-control", "no-cache");
      return new Response(shell.body, { status: 200, headers });
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      return jsonResponse({ ok: false, error: "Použij GET." }, { "cache-control": "no-store" }, 405);
    }

    const clientIp = request.headers.get("cf-connecting-ip") || "neznama";
    const sharedHits = await countSharedHit(clientIp);
    // Diagnostika: kolikátý požadavek z téhle IP v této minutě to je.
    const rateHeaders = { "x-studyhub-rl": `${sharedHits}/${RATE_MAX}` };
    if (isRateLimitedLocal(clientIp) || sharedHits > RATE_MAX) {
      return jsonResponse(
        { ok: false, error: "Příliš mnoho požadavků. Zkus to za minutu." },
        { "cache-control": "no-store", "retry-after": "60", ...rateHeaders },
        429
      );
    }

    // Do Bakalářů se nesahá při každém načtení stránky – 15 minut to drží edge cache.
    const cache = caches.default;
    const freshKey = new Request(`${url.origin}/__rozvrhy/${CACHE_VERSION}/fresh`, { method: "GET" });
    const staleKey = new Request(`${url.origin}/__rozvrhy/${CACHE_VERSION}/last`, { method: "GET" });

    const fresh = await cache.match(freshKey);
    if (fresh) return new Response(fresh.body, { headers: { ...Object.fromEntries(fresh.headers), "cache-control": "no-store", ...rateHeaders } });

    try {
      if (!inFlightBuild) {
        const job = buildPayload(Date.now()).then(payload => JSON.stringify(payload));
        inFlightBuild = job;
        const clear = () => { if (inFlightBuild === job) inFlightBuild = null; };
        job.then(clear, clear);
      }
      const body = await inFlightBuild;
      const common = {
        "content-type": "application/json; charset=utf-8",
        "access-control-allow-origin": "*"
      };
      await cache.put(freshKey, new Response(body, { headers: { ...common, "cache-control": `public, max-age=${TTL_FRESH}` } }));
      await cache.put(staleKey, new Response(body, { headers: { ...common, "cache-control": `public, max-age=${TTL_STALE}` } }));
      return new Response(body, { headers: { ...common, "cache-control": "no-store", "x-studyhub-source": "bakalari", ...rateHeaders } });
    } catch (error) {
      const stale = await cache.match(staleKey);
      if (stale) {
        return new Response(stale.body, {
          headers: {
            ...Object.fromEntries(stale.headers),
            "cache-control": "no-store",
            "x-studyhub-source": "stale",
            "x-studyhub-error": String(error && error.message || error)
          }
        });
      }
      return jsonResponse(
        { ok: false, error: "Rozvrhy se teď nepovedlo stáhnout.", detail: String(error && error.message || error) },
        { "cache-control": "no-store" }
      );
    }
  }
};
