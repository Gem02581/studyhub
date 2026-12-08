    function escapeHtml(str) {
      return String(str || "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[m]));
    }

    // String argument inside an inline handler: HTML-decoding yields a valid JS literal.
    function jsArg(value) { return escapeHtml(JSON.stringify(String(value ?? ""))); }
    // Subject / class codes come from rows any student can write.
    // Poloha hodin na časové ose dne v procentech od začátku první do konce poslední.
function dayRailSegments(lessons, nowMinutes) {
  if (!lessons.length) return { segments: [], now: null };
  const from = lessons[0].start;
  const span = Math.max(1, lessons[lessons.length - 1].end - from);
  const pct = minutes => ((minutes - from) / span) * 100;
  const now = nowMinutes === null ? null : pct(nowMinutes);
  return {
    segments: lessons.map(lesson => ({
      lesson,
      left: pct(lesson.start),
      width: pct(lesson.end) - pct(lesson.start),
      state: nowMinutes === null ? "next" : nowMinutes >= lesson.end ? "past" : nowMinutes >= lesson.start ? "now" : "next"
    })),
    now: now !== null && now >= 0 && now <= 100 ? now : null
  };
}

function safeCode(value) { return String(value ?? "").replace(/[^\p{L}\p{N} _.\-]/gu, "").slice(0, 24); }
    // Only inline raster images and plain https URLs may reach an <img src>.
    function safeImageUrl(value) {
      const url = String(value ?? "");
      return /^(data:image\/(png|jpe?g|gif|webp|avif|bmp|heic);base64,[A-Za-z0-9+\/=]+|https:\/\/[^\s"'<>\\]+)$/i.test(url) ? url : "";
    }
