// Stáhne rozvrhy z veřejného rozhraní Bakalářů školy a zapíše
// assets/timetables.js (window.STUDYHUB_SCHEDULES, STUDYHUB_ACTUAL,
// STUDYHUB_SUBJECT_NAMES).
//
// Spuštění: bun scripts/fetch-timetables.mjs
// Bakaláři neposílají CORS hlavičky, proto se data nedají načítat přímo
// z prohlížeče – tento skript je vygeneruje před nasazením.
//
// Stálý rozvrh = /Permanent/, aktuální týden se změnami (suplování, odpadá,
// změna učebny) = /Actual/.

import { writeFileSync } from "node:fs";

const BASE = "https://baka.spselitdobruska.cz/Timetable/Public/";

// Kódy tříd v Bakalářích (select #selectedClass na /Timetable/Public/).
const CLASS_IDS = {
  T1A: "2F",
  T2A: "2B",
  T3A: "28",
  S1E: "2E",
  S2E: "2A",
  S3E: "27"
};

const DAYS = ["Po", "Út", "St", "Čt", "Pá"];
const SLOTS = 9;
const GROUPS = ["P1", "P2"];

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

// Vybere předmět pro jednu hodinu a skupinu.
// 1. hodina bez skupiny platí pro celou třídu
// 2. hodina se stejnou skupinou (P1/P2)
// 3. hodina v jiných skupinách (S1/S2/S3 u praxe) – zobrazí se celé třídě
function pickSubject(hour, group) {
  const atoms = atomsOf(hour);
  const shared = atoms.find(atom => groupsOf(atom).length === 0);
  if (shared) return shared;
  const own = atoms.find(atom => groupsOf(atom).includes(group));
  if (own) return own;
  const classWide = atoms.find(atom => !groupsOf(atom).some(name => GROUPS.includes(name)));
  return classWide || null;
}

// "7:45" i "07:45:00" převede na "07:45" pro porovnání.
function clock(value) {
  const parts = String(value || "").split(":");
  if (parts.length < 2) return "";
  return `${parts[0].padStart(2, "0")}:${parts[1]}`;
}

function slotOf(hour, starts) {
  // Bakaláři vynechávají prázdné hodiny, takže se pořadí v poli nedá použít.
  // Hodinu zařadíme podle času začátku, jinak podle Indexu (první hodina = 3).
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

// Vrátí hodiny jednoho dne pro skupinu: kód, učitele a učebnu.
// Zvlášť vrátí poznámky ke zrušeným hodinám ("Přesun na 2.12., 11:25 …").
function detailRow(day, group, starts) {
  const row = new Array(SLOTS).fill(null);
  const removed = new Array(SLOTS).fill("");
  for (const hour of (day && day.Hours) || []) {
    const slot = slotOf(hour, starts);
    if (slot < 0 || slot >= SLOTS) continue;
    for (const atom of (hour && hour.Atoms) || []) {
      if (!isRemoved(atom)) continue;
      const info = String(atom.ChangeInfo || "").trim();
      if (info) removed[slot] = info;
    }
    const atom = pickSubject(hour, group);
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

// Porovná stálý a aktuální rozvrh a vrátí jen hodiny, které se změnily.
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
function weekFor(days) {
  const first = days && days[0];
  const match = String((first && first.Date) || "").match(/(\d{1,2})\.(\d{1,2})\./);
  if (!match) return { weekStart: "", weekLabel: "" };
  const day = Number(match[1]);
  const month = Number(match[2]);
  const now = new Date();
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
    headers: { "User-Agent": "StudyHub timetable sync" }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return extractTimetableData(await res.text());
}

async function fetchClass(code, id) {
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

  let actual = null;
  try {
    actual = await load("Actual", id);
  } catch (error) {
    console.warn(`${code}: aktuální rozvrh se nepodařilo stáhnout (${error.message})`);
  }

  const schedule = { P1: {}, P2: {} };
  const changes = { P1: {}, P2: {} };
  const details = { P1: {}, P2: {} };
  const actualSchedule = { P1: {}, P2: {} };

  DAYS.forEach((dayName, index) => {
    const permanentDay = (permanent.Days || [])[index];
    const actualDay = actual ? (actual.Days || [])[index] : null;
    GROUPS.forEach(group => {
      const { row, removed } = detailRow(permanentDay, group, starts);
      schedule[group][dayName] = row.map(item => (item ? item.code : ""));
      changes[group][dayName] = {};
      details[group][dayName] = row.map(item => (item ? [item.teacher, item.room] : null));

      if (!actualDay) { actualSchedule[group][dayName] = schedule[group][dayName].slice(); return; }
      const actualDetail = detailRow(actualDay, group, starts);
      actualSchedule[group][dayName] = actualDetail.row.map(item => (item ? item.code : ""));
      changes[group][dayName] = diffRow(row, actualDetail.row, actualDetail.removed);
      details[group][dayName] = actualDetail.row.map(item => (item ? [item.teacher, item.room] : null));
    });
  });

  const actualLessons = Object.values(actualSchedule.P1).flat().filter(Boolean).length
    + Object.values(actualSchedule.P2).flat().filter(Boolean).length;
  const changeCount = Object.values(changes.P1).concat(Object.values(changes.P2))
    .reduce((total, day) => total + Object.keys(day).length, 0);

  return { schedule, changes, details, actualSchedule, actualLessons, changeCount, names, week: actual ? weekFor(actual.Days) : null };
}

const schedules = {};
const subjectNames = {};
const actualBlock = { weekStart: "", weekLabel: "", schedules: {}, details: {}, changes: {} };

for (const [code, id] of Object.entries(CLASS_IDS)) {
  const result = await fetchClass(code, id);
  schedules[code] = result.schedule;
  Object.assign(subjectNames, result.names);
  const lessons = Object.values(result.schedule.P1).flat().filter(Boolean).length;
  console.log(`${code} (${id}) – ${lessons} hodin v P1`);

  if (result.week && result.week.weekStart && result.actualLessons > 0) {
    actualBlock.weekStart = result.week.weekStart;
    actualBlock.weekLabel = result.week.weekLabel;
    actualBlock.schedules[code] = result.actualSchedule;
    actualBlock.details[code] = result.details;
    actualBlock.changes[code] = result.changes;
    console.log(`  aktuální týden ${result.week.weekLabel}: ${result.changeCount} změn`);
  }
}

const body = `// Vygenerováno scripts/fetch-timetables.mjs z veřejných rozvrhů školy.
// Datum: ${new Date().toISOString().slice(0, 10)}
// Neupravuj ručně – spusť \`bun scripts/fetch-timetables.mjs\`.
window.STUDYHUB_SCHEDULES = ${JSON.stringify(schedules, null, 2)};
window.STUDYHUB_ACTUAL = ${JSON.stringify(actualBlock, null, 2)};
window.STUDYHUB_SUBJECT_NAMES = ${JSON.stringify(subjectNames, null, 2)};
`;

writeFileSync(new URL("../assets/timetables.js", import.meta.url), body);
console.log(`Zapsáno assets/timetables.js (${Object.keys(subjectNames).length} předmětů)`);
