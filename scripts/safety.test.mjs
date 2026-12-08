// The helpers that keep user-written rows from running as code, and the split scripts' syntax.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";

const dir = new URL("../assets/js/", import.meta.url);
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
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  for (const [, path] of html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css)\?v=\d+)"/g)) {
    assert.ok(sw.includes(path), `sw.js does not precache ${path}`);
  }
});
