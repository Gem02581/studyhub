// StudyHub – smazání účtu (GDPR) se 30denní lhůtou.
//
// Akce:
//   status  – vrátí, jestli pro přihlášeného existuje žádost o smazání
//   request – založí žádost (účet se smaže po 30 dnech), obsah hned skryje
//   cancel  – zruší žádost a obsah vrátí zpět
//
// Účet správce smazat nejde – StudyHub musí mít vždy jednoho správce.
// Service role klíč dodává Supabase sám, do kódu ani do prohlížeče nepatří.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const ADMIN_EMAILS = ["palickr1@spselit.cz", "admin@spselit.cz", "siftaja1@spselit.cz"];
const RETENTION_DAYS = 30;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" }
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Použij metodu POST." }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return json({ error: "Server nemá nastavené klíče Supabase." }, 500);
  }

  const authHeader = req.headers.get("Authorization") || "";
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } }
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  const user = userData?.user;
  if (userError || !user?.email) return json({ error: "Nejdřív se přihlas." }, 401);

  const email = String(user.email).toLowerCase();

  let action = "status";
  try {
    const body = await req.json();
    if (body && typeof body.action === "string") action = body.action;
  } catch (_) {
    // Prázdné tělo = jen zjištění stavu.
  }

  if (ADMIN_EMAILS.includes(email)) {
    return json(
      {
        error: "Účet správce nejde smazat – StudyHub musí mít vždy alespoň jednoho správce.",
        admin: true
      },
      403
    );
  }

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  if (action === "status") {
    const { data, error } = await admin
      .from("account_deletions")
      .select("email, requested_at, due_at, status")
      .eq("email", email)
      .maybeSingle();
    if (error) return json({ error: "Stav žádosti nejde načíst: " + error.message }, 500);
    return json({ ok: true, request: data || null, retentionDays: RETENTION_DAYS });
  }

  if (action === "cancel") {
    const { error } = await admin
      .from("account_deletions")
      .delete()
      .eq("email", email)
      .eq("status", "pending");
    if (error) return json({ error: "Zrušení žádosti se nepovedlo: " + error.message }, 500);

    for (const table of ["notes", "exams", "qa"]) {
      await admin
        .from(table)
        .update({ deleted_at: null, deleted_by: null })
        .eq("author_email", email)
        .eq("deleted_by", "gdpr-request");
    }
    return json({ ok: true, cancelled: true });
  }

  if (action === "request") {
    const dueAt = new Date(Date.now() + RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();
    const { error } = await admin.from("account_deletions").upsert(
      {
        email,
        requested_at: new Date().toISOString(),
        due_at: dueAt,
        requested_by: email,
        status: "pending"
      },
      { onConflict: "email" }
    );
    if (error) return json({ error: "Žádost se nepovedlo uložit: " + error.message }, 500);

    // Obsah hned zmizí ostatním, samotný účet se smaže až po lhůtě.
    for (const table of ["notes", "exams", "qa"]) {
      await admin
        .from(table)
        .update({ deleted_at: new Date().toISOString(), deleted_by: "gdpr-request" })
        .eq("author_email", email)
        .is("deleted_at", null);
    }

    return json({ ok: true, dueAt, retentionDays: RETENTION_DAYS });
  }

  return json({ error: "Neznámá akce." }, 400);
});
