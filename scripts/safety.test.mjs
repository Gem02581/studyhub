// The helpers that keep user-written rows from running as code, and the split scripts' syntax.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";
import { execFileSync } from "node:child_process";

const dir = new URL("../assets/js/", import.meta.url), modules = new URL("../assets/modules/", import.meta.url);
const read = name => readFileSync(new URL(name, dir), "utf8");
const { jsArg, safeCode, safeImageUrl } = vm.runInNewContext(read("util.js") + ";({ jsArg, safeCode, safeImageUrl })");
const decode = s => s.replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

test("jsArg survives HTML decoding as one string literal", () => {
  for (const value of [`'); alert(1);//`, `"); alert(1);//`, `O'Brien`, `</script>`, `a\\`, "&#039;"]) {
    assert.equal(vm.runInNewContext(decode(jsArg(value))), value);
    assert.doesNotMatch(jsArg(value), /["'<>]/);
  }
});

test("safeCode drops markup", () => {
  assert.equal(safeCode(`<img src=x onerror=1>`), "img srcx onerror1");
  assert.equal(safeCode("ČJL"), "ČJL");
});

test("safeImageUrl allows only raster data URLs and https", () => {
  assert.ok(safeImageUrl("data:image/png;base64,AAAA"));
  assert.ok(safeImageUrl("https://x.supabase.co/storage/v1/object/sign/a/b.jpg?token=ab.cd"));
  for (const bad of [`x" onerror="alert(1)`, "javascript:alert(1)", "data:image/svg+xml;base64,AAAA", `https://a" onerror="b`]) {
    assert.equal(safeImageUrl(bad), "");
  }
});

test("every script parses and every precached file exists", () => {
  for (const name of readdirSync(dir)) new vm.Script(read(name), { filename: name });
  for (const name of readdirSync(modules)) execFileSync(process.execPath, ["--input-type=module", "--check"], { input: readFileSync(new URL(name, modules)) });
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  for (const [, path] of html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css)\?v=\d+)"/g)) {
    assert.ok(sw.includes(path), `sw.js does not precache ${path}`);
  }
});

test("outside scripts are pinned and allowed by the CSP", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const headers = readFileSync(new URL("../_headers", import.meta.url), "utf8");
  const scriptSrc = headers.match(/script-src ([^;]+)/)[1].split(" ");
  const tags = html.match(/<script[^>]+src="https:[^>]+>/g);
  assert.ok(tags.length);
  for (const tag of tags) {
    assert.match(tag, /integrity="sha384-[\w+/=]{64}" crossorigin="anonymous"/, tag);
    assert.ok(scriptSrc.some(source => source.endsWith("/") && tag.includes(`"${source}`)), `CSP blocks ${tag}`);
  }
  const dynamic = [dir, modules].flatMap(from => readdirSync(from).map(name => readFileSync(new URL(name, from), "utf8"))).flatMap(code => code.match(/https:\/\/cdn\.jsdelivr\.net\/npm\/[^"]+\.js/g) || []);
  for (const url of dynamic) assert.ok(scriptSrc.some(source => source.endsWith("/") && url.startsWith(source)), `CSP blocks ${url}`);
});

test("dayRailSegments places lessons to scale and marks now", () => {
  const { dayRailSegments } = vm.runInNewContext(read("util.js") + ";({ dayRailSegments })");
  const day = [{ start: 0, end: 25 }, { start: 50, end: 100 }];
  const { segments, now } = dayRailSegments(day, 60);
  assert.deepEqual([...segments].map(s => [s.left, s.width, s.state]), [[0, 25, "past"], [50, 50, "now"]]);
  assert.equal(now, 60);
  assert.equal(dayRailSegments(day, null).now, null);
  assert.equal(dayRailSegments([], 60).segments.length, 0);
});

test("timetable sync keeps holidays and next week, skips weeks the school has not published", async () => {
  const hour = (n, code) => ({ Begin: "8:00", BeginTime: "8:00", Atoms: [{ SubjectAbbrev: code, SubjectText: code, Teacher: "Ab", Room: "1", GroupsNames: "" }] });
  const week = (dates, day) => ({ Hours: [{ Caption: "1", BeginTime: "8:00", EndTime: "8:45" }], Days: dates.map(Date => ({ Date, Hours: null, ...day })) });
  const now = new Date(), monday = new Date(now); monday.setDate(now.getDate() - (now.getDay() + 6) % 7);
  const dates = add => [0, 1, 2, 3, 4].map(i => { const d = new Date(monday); d.setDate(d.getDate() + add + i); return `${d.getDate()}.${d.getMonth() + 1}.`; });
  const iso = add => { const d = new Date(monday); d.setDate(d.getDate() + add); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const source = readFileSync(new URL("../_worker.js", import.meta.url), "utf8"), real = { fetch: globalThis.fetch, caches: globalThis.caches };
  const ask = async (name, pages) => {
    globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
    globalThis.fetch = async url => new Response(`const timetableData = ${JSON.stringify(pages[String(url).match(/(Permanent|Actual|Next)\/Class/)[1]])};\n`);
    try { const worker = (await import("data:text/javascript," + encodeURIComponent(`${source}\n//${name}`))).default; return await (await worker.fetch(new Request("https://x/api/rozvrhy"), {})).json(); } finally { Object.assign(globalThis, real); }
  };
  const usual = week(dates(0), { Hours: [hour(1, "MAT")] }), off = week(dates(0), { DayOff: true, DayOffName: "vánoční prázdniny" }), next = week(dates(7), { Hours: [hour(1, "FYZ")] });
  const holiday = (await ask("holiday", { Permanent: usual, Actual: off, Next: next })).actual, group = Object.keys(holiday.changes.T2A)[0];
  assert.equal(holiday.weekStart, iso(0));
  assert.deepEqual([holiday.changes.T2A[group].Po[0].kind, holiday.changes.T2A[group].Po[0].info], ["odpadlo", "Vánoční prázdniny"]);
  assert.equal(holiday.next.weekStart, iso(7)); assert.equal(holiday.next.schedules.T2A[group].Po[0], "FYZ");
  const empty = (await ask("empty", { Permanent: usual, Actual: week(dates(0)), Next: week(dates(7)) })).actual;
  assert.equal(empty.weekStart, ""); assert.equal(empty.next.weekStart, "");
});
