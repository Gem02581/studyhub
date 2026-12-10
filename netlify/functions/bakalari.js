// netlify/functions/bakalari.js
exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method Not Allowed" }) };
  }

  try {
    const rawUrl = process.env.BAKA_URL;
    const username = process.env.BAKA_USER;
    const password = process.env.BAKA_PASS;

    if (!rawUrl || !username || !password) {
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "V Netlify Environment variables chybí BAKA_URL, BAKA_USER nebo BAKA_PASS." })
      };
    }

    const baseUrl = rawUrl.trim().replace(/\/(Timetable|login|next).*$/i, "").replace(/\/+$/, "");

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
    } catch {
      return { statusCode: 502, body: JSON.stringify({ error: `Bakaláři nevrátili JSON (HTTP ${tokenRes.status}).` }) };
    }

    if (!tokenData.access_token) {
      return { statusCode: 401, body: JSON.stringify({ error: tokenData.error_description || "Neplatné přihlášení v Netlify Variables." }) };
    }

    // 2. Stažení rozvrhu pro TENTO týden i PŘÍŠTÍ týden (+7 dní)
    const nextWeekDate = new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0];
    const [thisWeekRes, nextWeekRes] = await Promise.all([
      fetch(`${baseUrl}/api/3/timetable/actual`, { headers: { Authorization: `Bearer ${tokenData.access_token}` } }),
      fetch(`${baseUrl}/api/3/timetable/actual?date=${nextWeekDate}`, { headers: { Authorization: `Bearer ${tokenData.access_token}` } })
    ]);

    const timetables = [await thisWeekRes.json(), await nextWeekRes.json()];
    const changes = [];
    const seen = new Set();

    for (const tt of timetables) {
      const subjectsMap = {};
      for (const s of (tt.Subjects || [])) {
        subjectsMap[s.Id] = s.Abbrev || s.Name || "T2A";
      }

      for (const day of (tt.Days || [])) {
        const dateStr = (day.Date || "").split("T")[0];
        for (const atom of (day.Atoms || [])) {
          if (atom.Change && atom.Change.Description) {
            const desc = atom.Change.Description.trim();
            const subj = subjectsMap[atom.SubjectId] || "T2A";
            const key = `${dateStr}|${subj}|${desc}`;
            if (seen.has(key)) continue;
            seen.add(key);

            const type = /odpad|zruš|removed|vyjmut/i.test(desc)
              ? "odpadlo"
              : /místnost|učebn|room/i.test(desc)
              ? "zmena_mistnosti"
              : "suplovani";

            changes.push({ type, subject: subj, date: dateStr, info: desc });
          }
        }
      }
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ changes })
    };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
