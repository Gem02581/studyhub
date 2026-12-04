// Stáhne stálé rozvrhy z veřejného rozhraní Bakalářů školy a zapíše
// assets/timetables.js (window.STUDYHUB_SCHEDULES + STUDYHUB_SUBJECT_NAMES).
//
// Spuštění: bun scripts/fetch-timetables.mjs
// Bakaláři neposílají CORS hlavičky, proto se data nedají načítat přímo
// z prohlížeče – tento skript je vygeneruje před nasazením.

import { writeFileSync } from "node:fs";

const BASE = "https://baka.spselitdobruska.cz/Timetable/Public/Permanent/Class/";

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

function atomsOf(hour) {
  return Array.isArray(hour && hour.Atoms) ? hour.Atoms : [];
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

function subjectRow(day, group, starts) {
  const row = new Array(SLOTS).fill("");
  for (const hour of (day && day.Hours) || []) {
    // Bakaláři vynechávají prázdné hodiny, takže se pořadí v poli nedá použít.
    // Hodinu zařadíme podle času začátku, jinak podle Indexu (první hodina = 3).
    let slot = starts.indexOf(clock(hour.Begin));
    if (slot < 0 && Number.isFinite(hour.Index)) slot = hour.Index - 3;
    if (slot < 0 || slot >= SLOTS) continue;
    const atom = pickSubject(hour, group);
    row[slot] = atom ? String(atom.SubjectAbbrev || "").trim() : "";
  }
  return row;
}

async function fetchClass(code, id) {
  const res = await fetch(BASE + encodeURIComponent(id), {
    headers: { "User-Agent": "StudyHub timetable sync" }
  });
  if (!res.ok) throw new Error(`${code}: HTTP ${res.status}`);
  const data = extractTimetableData(await res.text());
  const starts = (data.Hours || []).slice(0, SLOTS).map(hour => clock(hour.BeginTime));

  const names = {};
  for (const day of data.Days || []) {
    for (const hour of day.Hours || []) {
      for (const atom of atomsOf(hour)) {
        const abbrev = String(atom.SubjectAbbrev || "").trim();
        const text = String(atom.SubjectText || "").trim();
        if (abbrev && text) names[abbrev] = text;
      }
    }
  }

  const byGroup = {};
  for (const group of GROUPS) {
    const schedule = {};
    DAYS.forEach((dayName, index) => {
      schedule[dayName] = subjectRow((data.Days || [])[index], group, starts);
    });
    byGroup[group] = schedule;
  }
  return { byGroup, names };
}

const schedules = {};
const subjectNames = {};
for (const [code, id] of Object.entries(CLASS_IDS)) {
  const { byGroup, names } = await fetchClass(code, id);
  schedules[code] = byGroup;
  Object.assign(subjectNames, names);
  const lessons = Object.values(byGroup.P1).flat().filter(Boolean).length;
  console.log(`${code} (${id}) – ${lessons} hodin v P1`);
}

const body = `// Vygenerováno scripts/fetch-timetables.mjs z veřejných rozvrhů školy.
// Datum: ${new Date().toISOString().slice(0, 10)}
// Neupravuj ručně – spusť \`bun scripts/fetch-timetables.mjs\`.
window.STUDYHUB_SCHEDULES = ${JSON.stringify(schedules, null, 2)};
window.STUDYHUB_SUBJECT_NAMES = ${JSON.stringify(subjectNames, null, 2)};
`;

writeFileSync(new URL("../assets/timetables.js", import.meta.url), body);
console.log(`Zapsáno assets/timetables.js (${Object.keys(subjectNames).length} předmětů)`);
