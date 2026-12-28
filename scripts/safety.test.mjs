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
