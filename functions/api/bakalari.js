// Cloudflare Pages Function – /api/bakalari
//
// Předěláno z netlify/functions/bakalari.js, aby fungovalo na Cloudflare Pages.
// Proměnné prostředí nastav v Cloudflare → Pages → Settings → Environment variables:
//   BAKA_URL, BAKA_USER, BAKA_PASS
//
// Volá se přes POST /api/bakalari (stejná doména, žádné CORS).

const MAX_CHANGES = 200;

function json(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function detectChangeType(description) {
  const desc = String(description || "");
  if (/odpad|zruš|zrus|removed|vyjmut|cancel/i.test(desc)) return "odpadlo";
  if (/místnost|mistnost|učebn|ucebn|room|kabinet/i.test(desc)) return "zmena_mistnosti";
  return "suplovani";
}

export async function onRequestPost(context) {
  const env = context.env || {};
  const rawUrl = env.BAKA_URL;
  const username = env.BAKA_USER;
  const password = env.BAKA_PASS;

  if (!rawUrl || !username || !password) {
    return json(500, {
      error: "Chybí BAKA_URL, BAKA_USER nebo BAKA_PASS v Cloudflare Environment Variables."
    });
  }

  try {
    const baseUrl = String(rawUrl).trim().replace(/\/(Timetable|login|next).*$/i, "").replace(/\/+$/, "");

    // 1. Přihlášení do Bakalářů
    const tokenRes = await fetch(`${baseUrl}/api/login`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: "ANDR",
        grant_type: "password",
        username,
        password
      })
    });

    const tokenText = await tokenRes.text();
    let tokenData;
    try {
      tokenData = JSON.parse(tokenText);
    } catch (e) {
      return json(502, { error: `Bakaláři nevrátili JSON (HTTP ${tokenRes.status}).` });
    }

    if (!tokenData.access_token) {
      return json(401, { error: tokenData.error_description || "Neplatné přihlášení (BAKA_USER / BAKA_PASS)." });
    }

    // 2. Rozvrh na tento a příští týden
    const nextWeekDate = new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0];
    const headers = { Authorization: `Bearer ${tokenData.access_token}` };
    const [thisWeekRes, nextWeekRes] = await Promise.all([
      fetch(`${baseUrl}/api/3/timetable/actual`, { headers }),
      fetch(`${baseUrl}/api/3/timetable/actual?date=${nextWeekDate}`, { headers })
    ]);

    const timetables = [await thisWeekRes.json(), await nextWeekRes.json()];
    const changes = [];
    const seen = new Set();

    for (const timetable of timetables) {
      const subjectsMap = {};
      for (const subject of timetable.Subjects || []) {
        subjectsMap[subject.Id] = subject.Abbrev || subject.Name || "";
      }

      for (const day of timetable.Days || []) {
        const dateStr = String(day.Date || "").split("T")[0];
        for (const atom of day.Atoms || []) {
          const description = atom.Change && atom.Change.Description ? String(atom.Change.Description).trim() : "";
          if (!description) continue;

          const subject = subjectsMap[atom.SubjectId] || "";
          const key = `${dateStr}|${subject}|${description}`;
          if (seen.has(key)) continue;
          seen.add(key);

          changes.push({
            type: detectChangeType(description),
            subject,
            date: dateStr,
            info: description,
            period: atom.HourId || null,
            room: atom.RoomAbbrev || atom.RoomId || "",
            group: atom.Group || ""
          });

          if (changes.length >= MAX_CHANGES) break;
        }
        if (changes.length >= MAX_CHANGES) break;
      }
    }

    return json(200, { changes });
  } catch (err) {
    return json(500, { error: err && err.message ? err.message : "Neznámá chyba při komunikaci s Bakaláři." });
  }
}

export async function onRequestGet() {
  return json(405, { error: "Method Not Allowed" });
}
