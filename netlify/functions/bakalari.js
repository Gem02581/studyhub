// netlify/functions/bakalari.js
exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return { statusCode: 405, body: "Method Not Allowed" };
  try {
    const { url, username, password } = JSON.parse(event.body);
    const baseUrl = url.replace(/\/$/, "");

    // 1. Získání Bakaláři API tokenu
    const tokenRes = await fetch(`${baseUrl}/api/login`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: "ANDR", grant_type: "password", username, password })
    });
    const tokenData = await tokenRes.json();
    if (!tokenData.access_token) {
      return { statusCode: 401, body: JSON.stringify({ error: "Neplatné přihlášení do Bakalářů." }) };
    }

    // 2. Stažení aktuálního rozvrhu včetně změn (suplování, odpadlé hodiny)
    const ttRes = await fetch(`${baseUrl}/api/3/timetable/actual`, {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    });
    const tt = await ttRes.json();

    const changes = [];
    for (const day of (tt.Days || [])) {
      const dateStr = (day.Date || "").split("T")[0];
      for (const atom of (day.Atoms || [])) {
        if (atom.Change && atom.Change.Description) {
          const desc = atom.Change.Description;
          const type = /odpad|zruš|removed/i.test(desc) ? "odpadlo"
            : /místnost|učebn|room/i.test(desc) ? "zmena_mistnosti"
            : "suplovani";
          changes.push({ type, subject: "T2A", date: dateStr, info: desc });
        }
      }
    }

    return { statusCode: 200, body: JSON.stringify({ changes }) };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
