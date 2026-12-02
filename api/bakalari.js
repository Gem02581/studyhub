const SUPABASE_URL = "https://rtbhjckvepkmxwlwrsld.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ0YmhqY2t2ZXBrbXh3bHdyc2xkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIwMDcxODIsImV4cCI6MjEwNzU4MzE4Mn0.7jSEYV_e-jFoWgPI9_VGrNSyjTXKtf89s111KK0EbPc";
const ALLOWED_SCHOOL_DOMAIN = "@spselit.cz";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    // 1. Ověření Supabase session tokenu
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token) {
      return res.status(401).json({ error: "Chybí přihlašovací token. Přihlas se znovu." });
    }

    const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`
      }
    });
    const userData = userRes.ok ? await userRes.json() : null;
    const userEmail = (userData?.email || "").toLowerCase();

    if (!userRes.ok || !userEmail.endsWith(ALLOWED_SCHOOL_DOMAIN)) {
      return res.status(401).json({ error: "Neplatná relace nebo nepovolený školní účet." });
    }

    // 2. Kontrola přihlašovacích údajů k Bakalářům
    const rawUrl = process.env.BAKA_URL;
    const username = process.env.BAKA_USER;
    const password = process.env.BAKA_PASS;

    if (!rawUrl || !username || !password) {
      return res.status(500).json({
        error: "V Vercel Environment Variables chybí BAKA_URL, BAKA_USER nebo BAKA_PASS."
      });
    }

    const baseUrl = rawUrl
      .trim()
      .replace(/\/(Timetable|login|next).*$/i, "")
      .replace(/\/+$/, "");

    // 3. Přihlášení do Bakalářů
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
      return res.status(502).json({
        error: `Bakaláři nevrátili JSON (HTTP ${tokenRes.status}).`
      });
    }

    if (!tokenData.access_token) {
      return res.status(401).json({
        error: tokenData.error_description || "Neplatné přihlášení do Bakalářů."
      });
    }

    // 4. Stažení rozvrhu pro tento a příští týden (+7 dní)
    const nextWeekDate = new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0];
    const bakaHeaders = { Authorization: `Bearer ${tokenData.access_token}` };

    const [thisWeekRes, nextWeekRes] = await Promise.all([
      fetch(`${baseUrl}/api/3/timetable/actual`, { headers: bakaHeaders }),
      fetch(`${baseUrl}/api/3/timetable/actual?date=${nextWeekDate}`, { headers: bakaHeaders })
    ]);

    if (!thisWeekRes.ok || !nextWeekRes.ok) {
  const errA = await thisWeekRes.text();
  const errB = await nextWeekRes.text();
  return res.status(502).json({
    error: `Bakaláři vrátili chybu (HTTP ${thisWeekRes.status} / ${nextWeekRes.status}): ${errA.slice(0, 120) || errB.slice(0, 120)}`
  });
}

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

    return res.status(200).json({ changes });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Neočekávaná chyba serveru." });
  }
}
