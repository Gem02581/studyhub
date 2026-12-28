#!/usr/bin/env bun
// RLS smoke test – ověří, co dokáže anonymní klíč (ten, který je veřejně v assets/js/config.js).
// Použití:
//   bun scripts/rls-smoke-test.mjs            # jen čtecí kontroly proti produkci
//   bun scripts/rls-smoke-test.mjs --write    # + zkušební zápisy (jen proti TEST/branch DB!)
//
// Čtecí kontroly jsou bezpečné: nic nezapisují ani nemažou.
// Zápisové kontroly zkusí vložit označený řádek do note_likes a hned ho smazat;
// na produkci je nespouštěj, pokud nechceš do DB opravdu zapsat.

import { readFileSync } from "node:fs";

const config = readFileSync(new URL("../assets/js/config.js", import.meta.url), "utf8");
const url = (config.match(/const SUPABASE_URL = "([^"]+)"/) || [])[1];
const anon = (config.match(/const SUPABASE_ANON_KEY = "([^"]+)"/) || [])[1];
if (!url || !anon) throw new Error("V assets/js/config.js chybí SUPABASE_URL nebo SUPABASE_ANON_KEY.");

const writeMode = process.argv.includes("--write");
const headers = { apikey: anon, Authorization: "Bearer " + anon, "Content-Type": "application/json" };

let failed = 0;
const results = [];

function record(status, name, expectation, detail) {
  const ok = status === "OK";
  if (status === "FAIL") failed++;
  results.push({ status, name, expectation, detail });
}

async function req(method, path, body, prefer) {
  const res = await fetch(url + "/rest/v1/" + path, {
    method,
    headers: prefer ? { ...headers, Prefer: prefer } : headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: res.status, data };
}

async function expectNoRows(name, path, why) {
  const { status, data } = await req("GET", path);
  if (status === 401 || status === 403) {
    record("OK", name, "401/403", "anonymní klíč nemá přístup (HTTP " + status + ")");
  } else if (Array.isArray(data) && data.length === 0) {
    record("OK", name, "0 řádků", "tabulka je pro anonymní klíč prázdná");
  } else if (Array.isArray(data)) {
    record("FAIL", name, "0 řádků", data.length + " řádků venku – " + why + " (" + JSON.stringify(data[0]).slice(0, 120) + ")");
  } else if (status >= 400) {
    record("OK", name, "chyba", "HTTP " + status + ": " + String(data && (data.message || data)).slice(0, 100));
  } else {
    record("WARN", name, "0 řádků", "nečekaná odpověď HTTP " + status);
  }
}

console.log("RLS smoke test → " + url);
console.log("Režim: " + (writeMode ? "čtení + zkušební zápisy" : "jen čtení") + "\n");

// 1) Sdílený AI klíč v tabulce notes – nesmí být čitelný anonymně.
await expectNoRows(
  "notes: řádek __CONFIG__ (AI klíč)",
  "notes?subject=eq.__CONFIG__&select=title,content&limit=1",
  "kdokoli s anon klíčem by viděl AI klíč"
);

// 2) Osobní údaje nezletilých – e-maily a přezdívky.
await expectNoRows(
  "profiles: e-maily studentů",
  "profiles?select=email,display_name&limit=1",
  "anonymně jde stáhnout seznam studentů"
);

await expectNoRows("admins: seznam správců", "admins?select=email&limit=1", "anonymně jde zjistit, na koho útočit");

// 3) Nepovinné: co je anonymně čitelné (jen informace, ne chyba).
for (const table of ["notes", "exams", "qa", "suggestions", "note_likes", "schedule_alerts"]) {
  const { status, data } = await req("GET", table + "?select=id&limit=1");
  if (status === 200) {
    const n = Array.isArray(data) ? data.length : 0;
    record("INFO", table + ": anonymní čtení", "?", n === 0 ? "povoleno, ale 0 řádků" : "povoleno a vrací data");
  } else {
    record("INFO", table + ": anonymní čtení", "?", "HTTP " + status);
  }
}

// 4) Zápisy – jen na vyžádání a jen proti testovací DB.
if (writeMode) {
  const marker = "rls-smoke-" + Date.now();
  const { status, data } = await req(
    "POST",
    "note_likes",
    { note_id: marker, user_email: marker + "@spselit.cz" },
    "return=representation"
  );
  if (status === 201) {
    record("FAIL", "note_likes: anonymní INSERT", "403", "anon může vložit lajk (řádek " + marker + ")");
    const id = Array.isArray(data) && data[0] && data[0].id;
    if (id) {
      const del = await req("DELETE", "note_likes?id=eq." + id);
      record(del.status < 300 ? "INFO" : "WARN", "note_likes: úklid testovacího řádku", "smazáno", "HTTP " + del.status);
    }
  } else {
    record("OK", "note_likes: anonymní INSERT", "403", "HTTP " + status);
  }
  for (const [table, payload] of [["qa", { topic: marker }], ["notes", { title: marker }]]) {
    const res = await req("POST", table, payload);
    record(res.status === 201 ? "FAIL" : "OK", table + ": anonymní INSERT", "403", "HTTP " + res.status);
  }
}

const pad = (s, n) => String(s).padEnd(n).slice(0, n);
console.log(pad("STAV", 6) + pad("KONTROLA", 46) + "DETAIL");
console.log("-".repeat(110));
results.forEach(r => console.log(pad(r.status, 6) + pad(r.name, 46) + r.detail));
console.log("-".repeat(110));
console.log(failed === 0 ? "Bez kritických nálezů." : failed + " kritických nálezů – oprav RLS politiky v supabase/*.sql.");
process.exit(failed === 0 ? 0 : 1);
