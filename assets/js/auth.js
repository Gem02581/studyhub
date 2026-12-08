
    // ============================================================================
    // REGISTRACE & PŘIHLÁŠENÍ
    // ============================================================================
    document.getElementById("registerForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!checkRateLimit()) return;
      const name = document.getElementById("regName").value.trim();
      const email = document.getElementById("regEmail").value.trim().toLowerCase();
      const password = document.getElementById("regPass").value;
      const chosenClass = String(document.getElementById("regClass").value || activeClass).toUpperCase();
      const btn = document.getElementById("regSubmitBtn");
      if (hasForbiddenSqlChars(name) || hasForbiddenSqlChars(email)) { recordFailedAttempt(); return showAuthError("Nepovolené znaky."); }
      if (!email.endsWith(ALLOWED_SCHOOL_DOMAIN)) { recordFailedAttempt(); return showAuthError("Použij školní e-mail končící na " + ALLOWED_SCHOOL_DOMAIN); }
      if (CLASS_CODES.includes(chosenClass)) {
        activeClass = chosenClass;
        try { localStorage.setItem("studyhub_class_v1", chosenClass); } catch (e) {}
      }
      if (!sb) return showAuthError("Chyba: Supabase klient není načten.");
      btn.textContent = "Ověřuji..."; btn.disabled = true;
      try {
        const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name: name, class_code: chosenClass }, emailRedirectTo: location.origin + location.pathname } });
        btn.textContent = "Vytvořit školní účet"; btn.disabled = false;
        if (error) {
          const detail = String(error.message || "");
          // Překročený limit odesílání (Supabase pustí jen pár e-mailů za hodinu,
          // Resend 100 za den) – student to nemá jak ovlivnit.
          if (/rate limit|too many|email rate/i.test(detail)) {
            console.warn("[StudyHub] Registrace: překročen limit ověřovacích e-mailů.", detail);
            return showAuthError("Ověřovacích e-mailů se právě poslalo příliš mnoho. Zkus to za hodinu znovu, nebo nám napiš přes Návrhy a účet ti založíme ručně.");
          }
          // Chyba SMTP (nepodařilo se odeslat potvrzovací e-mail) není chyba studenta –
          // nepočítá se do limitu pokusů a hlásí se česky bez anglické hlášky Supabase.
          if (/confirmation email|error sending|smtp|email.*(fail|error)/i.test(detail)) {
            console.error("[StudyHub] Registrace: potvrzovací e-mail se nepodařilo odeslat.", detail);
            return showAuthError("Registraci teď nejde dokončit: potvrzovací e-mail se nepodařilo odeslat. Zkus to za chvíli znovu, nebo nám napiš přes Návrhy a účet ti založíme ručně.");
          }
          recordFailedAttempt();
          if (/already registered|already been registered|user already/i.test(detail)) return showAuthError("Tento e-mail už existuje! Přepni na Přihlášení.");
          return showAuthError("Registrace zamítnuta: " + detail);
        }
        if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) { recordFailedAttempt(); return showAuthError("Tento e-mail už existuje! Přepni na Přihlášení."); }
        resetFailedAttempts();
        if (data?.session) await verifyAndSetSession(data.session);
        else showAuthSuccess("Účet vytvořen! Zkontroluj svůj školní e-mail.");
      } catch (err) { btn.textContent = "Vytvořit školní účet"; btn.disabled = false; showAuthError("Chyba serveru."); }
    });

    document.getElementById("loginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!checkRateLimit()) return;
      const email = document.getElementById("loginEmail").value.trim().toLowerCase();
      const password = document.getElementById("loginPass").value;
      const btn = document.getElementById("loginSubmitBtn");
      if (hasForbiddenSqlChars(email) || !email.endsWith(ALLOWED_SCHOOL_DOMAIN)) { recordFailedAttempt(); return showAuthError("Použij platný školní e-mail."); }
      if (!sb) return showAuthError("Chyba spojení se serverem.");
      btn.textContent = "Ověřuji heslo..."; btn.disabled = true;
      try {
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        btn.textContent = "Přihlásit se"; btn.disabled = false;
        if (error || !data?.session) {
          if (/not confirmed/i.test(error?.message || "")) {
            const key = "studyhub_confirm_resend";
            const last = Number(localStorage.getItem(key) || 0);
            let extra = "";
            if (Date.now() - last > 60000) {
              try {
                const sent = await sb.auth.resend({ type: "signup", email, options: { emailRedirectTo: location.origin + location.pathname } });
                if (!sent?.error) { localStorage.setItem(key, String(Date.now())); extra = " Poslali jsme ti nový potvrzovací odkaz."; }
              } catch (e) {}
            }
            return showAuthError("E-mail ještě není potvrzený – otevři odkaz z mailu a přihlas se znovu." + extra);
          }
          recordFailedAttempt(); return showAuthError("Nesprávný e-mail nebo heslo.");
        }
        resetFailedAttempts();
        await verifyAndSetSession(data.session);
      } catch (err) { btn.textContent = "Přihlásit se"; btn.disabled = false; recordFailedAttempt(); showAuthError("Chyba serveru."); }
    });

    // Zapomenuté heslo: Supabase pošle odkaz, ten se vrací s type=recovery
    // a dočasnou session – v té se dá nastavit nové heslo.
    // Obnova hesla nesmí být nástroj na spamování cizích schránek: jedno
    // odeslání za minutu, max. 5 za půl hodiny v jednom prohlížeči. Odpověď
    // je vždy stejná, takže se z ní nedá zjistit, jestli účet existuje.
    function passwordResetCooldownMessage() {
      const now = Date.now();
      let log = [];
      try { log = JSON.parse(localStorage.getItem("studyhub_reset_log") || "[]"); } catch (e) { log = []; }
      log = log.filter(ts => now - ts < 30 * 60 * 1000);
      if (log.length) {
        const waited = now - log[log.length - 1];
        if (waited < 60000) return "Počkej ještě " + Math.ceil((60000 - waited) / 1000) + " s, než pošleš další odkaz.";
      }
      if (log.length >= 5) return "Za půl hodiny už jsi vyžádal 5 odkazů. Zkus to později.";
      return "";
    }
    function rememberPasswordReset() {
      const now = Date.now();
      let log = [];
      try { log = JSON.parse(localStorage.getItem("studyhub_reset_log") || "[]"); } catch (e) { log = []; }
      log = log.filter(ts => now - ts < 30 * 60 * 1000).concat(now);
      localStorage.setItem("studyhub_reset_log", JSON.stringify(log));
    }

    document.getElementById("resetRequestForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("resetEmail").value.trim().toLowerCase();
      const btn = document.getElementById("resetSubmitBtn");
      if (hasForbiddenSqlChars(email) || !email.endsWith(ALLOWED_SCHOOL_DOMAIN)) return showAuthError("Použij platný školní e-mail.");
      if (!sb) return showAuthError("Chyba spojení se serverem.");
      const cooldown = passwordResetCooldownMessage();
      if (cooldown) return showAuthError("⏳ " + cooldown);
      btn.textContent = "Posílám odkaz..."; btn.disabled = true;
      try {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
        btn.textContent = "Poslat odkaz"; btn.disabled = false;
        if (error) {
          const detail = String(error.message || "");
          console.warn("[StudyHub] Obnova hesla: odkaz se nepodařilo odeslat.", detail);
          if (/rate limit|too many|email rate/i.test(detail)) return showAuthError("Odkazů se právě poslalo příliš mnoho. Zkus to za hodinu znovu.");
          if (/confirmation email|error sending|smtp|email.*(fail|error)/i.test(detail)) return showAuthError("E-mail se nepodařilo odeslat. Zkus to za chvíli znovu.");
          return showAuthError("Odkaz se nepovedlo poslat. Zkus to za chvíli znovu.");
        }
        rememberPasswordReset();
        document.getElementById("resetCodeEmail").value = email;
        window.openAuthModal("code");
        showAuthSuccess("Poslali jsme ti e-mail s odkazem i kódem. Když odkaz neprojde, opiš sem kód z mailu.");
      } catch (err) { btn.textContent = "Poslat odkaz"; btn.disabled = false; showAuthError("Chyba serveru."); }
    });

    (function () {
      const codeInput = document.getElementById("resetCodeToken");
      if (!codeInput) return;
      codeInput.addEventListener("input", () => {
        const digits = codeInput.value.replace(/\D+/g, "").slice(0, 10);
        if (codeInput.value !== digits) codeInput.value = digits;
      });
    })();

    document.getElementById("resetCodeForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!checkRateLimit()) return;
      const email = document.getElementById("resetCodeEmail").value.trim().toLowerCase();
      const token = document.getElementById("resetCodeToken").value.replace(/\s+/g, "");
      const btn = document.getElementById("resetCodeSubmitBtn");
      if (hasForbiddenSqlChars(email) || !email.endsWith(ALLOWED_SCHOOL_DOMAIN)) return showAuthError("Použij platný školní e-mail.");
      if (!/^\d{6,10}$/.test(token)) return showAuthError("Kód z mailu je jen z číslic (6–10 znaků). Zkontroluj ho prosím.");
      if (!sb) return showAuthError("Chyba spojení se serverem.");
      btn.textContent = "Ověřuji kód..."; btn.disabled = true;
      try {
        const { data, error } = await sb.auth.verifyOtp({ email, token, type: "recovery" });
        btn.textContent = "Ověřit kód"; btn.disabled = false;
        if (error || !data?.session) {
          const detail = String(error?.message || "");
          console.warn("[StudyHub] Obnova hesla: verifyOtp selhal.", error?.code || "", detail, "email:", email, "délka kódu:", token.length);
          if (/rate limit|too many|security purposes/i.test(detail)) return showAuthError("Zkoušíš to moc rychle. Zkus to za minutu.");
          recordFailedAttempt();
          if (/expired/i.test(detail)) return showAuthError("Kódu vypršela platnost. Nech si poslat nový e-mail a použij kód z něj.");
          return showAuthError("Kód nesedí. Opiš ho z nejnovějšího mailu (server: " + (detail || "bez odpovědi") + ").");
        }
        resetFailedAttempts();
        document.getElementById("resetCodeToken").value = "";
        window.openAuthModal("newpass");
        showAuthSuccess("Kód je v pořádku. Nastav si nové heslo.");
      } catch (err) { btn.textContent = "Ověřit kód"; btn.disabled = false; recordFailedAttempt(); showAuthError("Chyba serveru."); }
    });

    document.getElementById("resetPasswordForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const pass = document.getElementById("resetNewPass").value;
      const pass2 = document.getElementById("resetNewPass2").value;
      const btn = document.getElementById("resetSubmitNewBtn");
      if (pass.length < 6) return showAuthError("Heslo musí mít aspoň 6 znaků.");
      if (pass !== pass2) return showAuthError("Hesla se neshodují.");
      if (!sb) return showAuthError("Chyba spojení se serverem.");
      btn.textContent = "Ukládám..."; btn.disabled = true;
      try {
        const { data, error } = await sb.auth.updateUser({ password: pass });
        btn.textContent = "Uložit nové heslo"; btn.disabled = false;
        if (error) {
          const detail = String(error.message || "");
          if (/different from the old|same password/i.test(detail)) return showAuthError("Tohle heslo už používáš – zvol jiné.");
          if (/session|jwt|expired|not authenticated/i.test(detail)) return showAuthError("Odkaz už neplatí. Nech si poslat nový přes „Zapomněl jsi heslo?“.");
          return showAuthError("Heslo se nepovedlo uložit. Zkus to za chvíli znovu.");
        }
        document.getElementById("resetNewPass").value = "";
        document.getElementById("resetNewPass2").value = "";
        showAuthSuccess("Nové heslo je uložené. Přihlašuju tě...");
        const { data: sessionData } = await sb.auth.getSession();
        if (sessionData?.session && data?.user) await verifyAndSetSession(sessionData.session);
        else window.openAuthModal("login");
      } catch (err) { btn.textContent = "Uložit nové heslo"; btn.disabled = false; showAuthError("Chyba serveru."); }
    });

    async function verifyAndSetSession(session) {
      if (!sb || !session?.access_token) return;
      const { data, error } = await sb.auth.getUser();
      if (error || !data?.user) {
        currentUser = null;
        document.getElementById("publicLanding").classList.remove("hidden");
        document.getElementById("appShell").classList.add("hidden");
        window.openAuthModal("login");
        return;
      }
      const sessionEmail = String(data.user.email || "").toLowerCase();
      if (!sessionEmail.endsWith(ALLOWED_SCHOOL_DOMAIN)) {
        try { await sb.auth.signOut(); } catch (e) {}
        currentUser = null;
        document.getElementById("publicLanding").classList.remove("hidden");
        document.getElementById("appShell").classList.add("hidden");
        window.openAuthModal("login");
        showAuthError("Přihlásit se můžeš jen školním účtem " + ALLOWED_SCHOOL_DOMAIN + ".");
        return;
      }
      const rawName = data.user.user_metadata?.full_name || data.user.email.split("@")[0];
      const cleanName = String(rawName).replace(/[;\-'"<>\\]/g, "").trim() || data.user.email.split("@")[0];
      currentUser = { id: data.user.id, email: data.user.email.toLowerCase(), name: cleanName };
      activeAppView = "home";

      document.getElementById("publicLanding").classList.add("hidden");
      document.getElementById("appShell").classList.remove("hidden");
      document.getElementById("mobileChatToggle").classList.remove("hidden");
      window.closeAuthModal();
      document.getElementById("adminNavBtn").classList.toggle("hidden", !isAdmin());
      document.getElementById("adminImpersonateBar").classList.toggle("hidden", !isAdmin());

      await window.loadAllFromSupabase();
      applyProfileClass();
      await ensureMyProfileAndCheckTimeBadges(false);
      // Badge se ukládají jen do profilu – nemá smysl kvůli tomu stahovat znovu vše.
      await refreshTables(["profiles"]);
      initRealtimeChannel();

      // Chat se kontroluje přírůstkově každých 10 s a jen když je stránka vidět.
      if (chatPollingTimer) clearInterval(chatPollingTimer);
      chatPollingTimer = setInterval(chatPollTick, 10000);
      // Otevřený odkaz vede na svou stránku i po přihlášení.
      applyRouteFromLocation();
    }

    // Potvrzení e-mailu se do stránky vrací buď jako tokeny v adrese (hash),
    // nebo jako chyba. Školní antispam odkazy často otevře dřív než student,
    // čímž se jednorázový token spotřebuje – místo prázdné stránky to musí
    // říct česky a nabídnout nové potvrzení.
    function readAuthRedirectInfo() {
      const fromHash = new URLSearchParams(String(location.hash || "").replace(/^#/, ""));
      const fromQuery = new URLSearchParams(String(location.search || "").replace(/^\?/, ""));
      const read = key => fromHash.get(key) || fromQuery.get(key) || "";
      return {
        errorCode: read("error_code") || read("error"),
        description: read("error_description"),
        type: read("type"),
        hasSession: Boolean(read("access_token") || read("refresh_token") || read("code"))
      };
    }

    function cleanAuthUrl() {
      if (!/(access_token|refresh_token|error|error_code|error_description|token_type|expires_in|expires_at|provider_token|code)=/.test(location.hash + location.search)) return;
      const url = new URL(location.href);
      ["error", "error_code", "error_description", "access_token", "refresh_token", "expires_in", "expires_at", "token_type", "provider_token", "code"].forEach(key => url.searchParams.delete(key));
      url.hash = "";
      history.replaceState(history.state, "", url.toString());
    }

    // Počká, až supabase-js z adresy sestaví session (po kliknutí na odkaz).
    function waitForAuthSession(timeoutMs) {
      return new Promise(resolve => {
        let done = false;
        let subscription = null;
        const finish = session => {
          if (done) return;
          done = true;
          try { subscription?.unsubscribe?.(); } catch (e) {}
          resolve(session || null);
        };
        const { data } = sb.auth.onAuthStateChange((event, session) => {
          if (session && ["SIGNED_IN", "INITIAL_SESSION", "TOKEN_REFRESHED", "USER_UPDATED"].includes(event)) finish(session);
        });
        subscription = data?.subscription || null;
        setTimeout(() => finish(null), timeoutMs);
      });
    }

    async function initAuthSession() {
      if (!sb) return;
      const redirect = readAuthRedirectInfo();
      const { data } = await sb.auth.getSession();
      let session = data?.session || null;

      if (redirect.errorCode) {
        cleanAuthUrl();
        window.openAuthModal("login");
        const spent = /expired|invalid|used|denied/i.test(redirect.errorCode + " " + redirect.description);
        if (redirect.type === "recovery") {
          showAuthError(spent
            ? "Odkaz pro nové heslo už neplatí – nejčastěji ho mezitím otevřel školní filtr. Nech si poslat nový a otevři ho hned po doručení."
            : "Obnovu hesla se nepovedlo dokončit. Nech si poslat nový odkaz a otevři ho hned po doručení.");
          return;
        }
        showAuthError(spent
          ? "Odkaz z e-mailu už neplatí – nejčastěji ho mezitím otevřel školní filtr, který tím účet stejně potvrdil. Zkus se přihlásit heslem; když účet potvrzený není, StudyHub potvrzení pošle znovu."
          : "Potvrzení e-mailu se nepovedlo dokončit. Zkus se přihlásit heslem, případně potvrzení pošleme znovu.");
        return;
      }

      if (!session && redirect.hasSession) {
        // Když session z adresy sama nevznikla, složíme ji z tokenů ručně.
        const raw = new URLSearchParams(String(location.hash || "").replace(/^#/, ""));
        const accessToken = raw.get("access_token") || "";
        const refreshToken = raw.get("refresh_token") || "";
        if (accessToken && refreshToken) {
          const { data: setData, error: setError } = await sb.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
          if (!setError && setData?.session) session = setData.session;
        }
        if (!session) session = await waitForAuthSession(2500);
      }

      if (session) {
        cleanAuthUrl();
        if (redirect.type === "recovery") {
          window.openAuthModal("newpass");
          showAuthSuccess("Odkaz je v pořádku. Nastav si nové heslo.");
          return;
        }
        await verifyAndSetSession(session);
        return;
      }

      if (redirect.hasSession) {
        cleanAuthUrl();
        window.openAuthModal("login");
        showAuthError(redirect.type === "recovery"
          ? "Odkaz pro nové heslo se nepovedlo dokončit. Nech si poslat nový a otevři ho hned po doručení."
          : "Přihlášení z odkazu se nepovedlo dokončit. Zkus se přihlásit heslem, případně potvrzení pošleme znovu.");
      }

      cleanAuthUrl();
    }

    window.logout = async function() {
      if (chatPollingTimer) clearInterval(chatPollingTimer);
      if (lessonStatusTimer) clearInterval(lessonStatusTimer);
      lessonStatusTimer = null;
      lastLessonAnnouncement = null;
      if (realtimeChannel && sb) { try { sb.removeChannel(realtimeChannel); } catch (e) {} }
      if (sb) { try { await sb.auth.signOut(); } catch (e) {} }
      currentUser = null;
      activeAppView = "home";
      // Po odhlášení zpátky na úvodní adresu.
      try { history.replaceState({}, "", "/"); } catch (e) {}
      window.closeAppNav();
      document.getElementById("appShell").classList.add("hidden");
      document.getElementById("publicLanding").classList.remove("hidden");
      document.getElementById("mobileChatToggle").classList.add("hidden");
      window.closeAuthModal();
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
