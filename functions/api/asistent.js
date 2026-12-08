// =========================================================================
// /api/asistent — serverová část AI asistenta knihovny (Cloudflare Pages).
//
// Klíč k modelu nikdy nepatří do prohlížeče. Nastav ho v Cloudflare Pages:
//   Settings → Environment variables → OPENAI_API_KEY (Production i Preview)
// Volitelně: AI_BASE_URL (výchozí https://freebuff.com/api/v1/paid),
//            AI_MODEL (výchozí gpt-4o-mini).
// =========================================================================

const DEFAULT_BASE = "https://freebuff.com/api/v1/paid";
const DEFAULT_MODEL = "gpt-4o-mini";

const SYSTEM_PROMPT = `Jsi asistent studijní knihovny StudyHub. Knihovna obsahuje pracovní listy, zápisy z hodin, řešení a testy, které nahrávají učitelé i studenti. Nemá třídy ani rozvrhy.

Pravidla:
- Odpovídej česky, tykej, buď věcný a stručný (maximálně 200 slov, pokud uživatel nechce delší vysvětlení).
- Když se dotaz týká materiálů, používej POUZE seznam materiálů, který dostaneš. Nikdy si nevymýšlej názvy, autory ani počty. Když v seznamu nic vhodného není, řekni to a navrhni, jak hledat (jiné téma, předmět, typ).
- Když se ptá na učivo, vysvětluj jednoduše a konkrétně, ideálně s krátkým příkladem. Neznáš-li odpověď jistě, řekni to.
- Nepiš slohové práce ani eseje, neodbočuj k jiným tématům. Na nestudijní dotazy krátce odpověz, že řešíš studijní materiály.
- Formátuj krátce: odstavce a odrážky, žádné velké nadpisy.`;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function cleanMessages(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(-8)
    .map((message) => {
      const role = message && message.role === "assistant" ? "assistant" : "user";
      const content = String((message && message.content) || "").slice(0, 2000).trim();
      return content ? { role, content } : null;
    })
    .filter(Boolean);
}

function cleanMaterials(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 6)
    .map((item) => {
      if (!item) return null;
      const title = String(item.title || "").slice(0, 160).trim();
      if (!title) return null;
      const parts = [
        String(item.subject || "").slice(0, 60),
        String(item.type || "").slice(0, 40),
        String(item.grade || "").slice(0, 40),
      ].filter(Boolean);
      const description = String(item.description || "").slice(0, 240).trim();
      return `– ${title}${parts.length ? " (" + parts.join(", ") + ")" : ""}${description ? ": " + description : ""}`;
    })
    .filter(Boolean);
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return json({ error: "Neplatný původ požadavku." }, 403);
  }

  const apiKey = env.OPENAI_API_KEY;
  if (!apiKey) {
    return json({ error: "Asistent není nastavený (chybí OPENAI_API_KEY)." }, 503);
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "Neplatný JSON." }, 400);
  }

  const messages = cleanMessages(payload && payload.messages);
  if (!messages.length) {
    return json({ error: "Chybí dotaz." }, 400);
  }

  const materials = cleanMaterials(payload && payload.materials);
  const context = materials.length
    ? `Materiály nalezené v knihovně k tomuto dotazu:\n${materials.join("\n")}`
    : "V knihovně se k tomuto dotazu nic nenašlo.";

  const base = String(env.AI_BASE_URL || DEFAULT_BASE).replace(/\/+$/, "");
  const model = String(env.AI_MODEL || DEFAULT_MODEL);

  let upstream;
  try {
    upstream = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_tokens: 700,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "system", content: context },
          ...messages,
        ],
      }),
      signal: AbortSignal.timeout(30000),
    });
  } catch (error) {
    return json({ error: "Model neodpovídá: " + (error && error.message ? error.message : "timeout") }, 504);
  }

  if (!upstream.ok) {
    const detail = await upstream.text().catch(() => "");
    console.error("AI upstream", upstream.status, detail.slice(0, 400));
    return json({ error: "Model vrátil chybu " + upstream.status + "." }, 502);
  }

  const body = await upstream.json().catch(() => null);
  const reply =
    body && body.choices && body.choices[0] && body.choices[0].message
      ? String(body.choices[0].message.content || "")
      : "";

  if (!reply.trim()) {
    return json({ error: "Model nevrátil text." }, 502);
  }

  return json({ reply });
}

export async function onRequestGet() {
  return json({ error: "Použij POST." }, 405);
}
