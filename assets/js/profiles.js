
    // ============================================================================
    // PROFILY, ODZNAKY S POPISY A PROGRESEM
    // ============================================================================
    function getAllKnownStudentEmails() {
      const set = new Set([
        ...Object.keys(state.profiles),
        ...onlineUsers,
        ...state.notes.map(n => String(n.author || "").toLowerCase()),
        ...state.exams.map(e => String(e.author || "").toLowerCase()),
        ...state.qa.map(q => String(q.author || "").toLowerCase()),
        ...state.globalChat.map(c => String(c.author || "").toLowerCase()),
        ...state.suggestions.map(s => String(s.author_email || "").toLowerCase())
      ]);
      return Array.from(set).filter(e => e && e.includes("@")).sort();
    }

    function getDisplayUser(email) {
      const cleanEmail = String(email || "").toLowerCase();
      const prof = state.profiles[cleanEmail] || null;
      const realName = (prof && prof.display_name) ? prof.display_name : (cleanEmail.split("@")[0] || "Student");
      const shownName = (prof && prof.custom_nickname) ? prof.custom_nickname : realName;
      const tag = (prof && prof.custom_tag) ? prof.custom_tag : "";
      const avatar = safeImageUrl(prof && prof.avatar_url);
      const bio = (prof && prof.bio) ? prof.bio : "";
      const specialBadges = (prof && Array.isArray(prof.special_badges)) ? prof.special_badges : [];
      const userIsAdmin = ADMIN_EMAILS.includes(cleanEmail);
      return { email: cleanEmail, name: shownName, realName, tag, avatar, bio, specialBadges, isAdmin: userIsAdmin };
    }

    function renderAvatarCircle(userObj, sizeClass = "w-6 h-6 text-[10px]") {
      if (userObj.avatar) {
        return `<img src="${escapeHtml(userObj.avatar)}" alt="" class="${sizeClass} rounded-full object-cover border border-gray-700 shrink-0" />`;
      }
      const initial = escapeHtml((userObj.name || "?").charAt(0).toUpperCase());
      return `<span class="${sizeClass} rounded-full bg-gray-800 border border-gray-700 inline-flex items-center justify-center font-bold text-gray-200 shrink-0">${initial}</span>`;
    }

    function renderUserInlineBadge(email, clickable = true) {
      const u = getDisplayUser(email);
      const tagHtml = u.tag ? `<span class="ml-1 px-1.5 py-0.5 text-[9px] font-bold rounded bg-purple-600/30 text-purple-300 border border-purple-500/40">${escapeHtml(u.tag)}</span>` : "";
      const adminShield = u.isAdmin ? ' <i class="icon-shield-check ui-icon" aria-hidden="true"></i>' : "";
      const tagName = clickable ? "button" : "span";
      const clickAttr = clickable ? `type="button" onclick="window.openProfileModal(${jsArg(u.email)})" class="inline-flex items-center gap-1 hover:underline cursor-pointer"` : `class="inline-flex items-center gap-1"`;
      return `<${tagName} ${clickAttr}>${renderAvatarCircle(u, "w-4 h-4 text-[9px]")}<span class="font-semibold ${u.isAdmin ? 'text-red-300' : 'text-gray-300'}">${escapeHtml(u.name)}${adminShield}</span>${tagHtml}</${tagName}>`;
    }

    function getUserStatsAndBadges(email) {
      const cleanEmail = String(email || "").toLowerCase();
      const userNotes = state.notes.filter(n => String(n.author).toLowerCase() === cleanEmail);
      const uploadCount = userNotes.length;
      const userNoteIds = new Set(userNotes.map(n => n.id));
      const totalLikesReceived = state.likes.filter(l => userNoteIds.has(l.note_id)).length;
      const prof = getDisplayUser(cleanEmail);

      const allDefs = [
        { unlocked: uploadCount >= 1, name: "Novice Uploader", icon: '<i class="icon-medal ui-icon" aria-hidden="true"></i>', desc: "Nahraj 1. zápis nebo test", progress: `${Math.min(uploadCount, 1)}/1 upload`, color: "bg-amber-900/40 border-amber-700/50 text-amber-300" },
        { unlocked: uploadCount >= 5, name: "Apprentice Uploader", icon: '<i class="icon-medal ui-icon" aria-hidden="true"></i>', desc: "Nahraj 5 zápisů nebo testů", progress: `${Math.min(uploadCount, 5)}/5 uploadů`, color: "bg-slate-800 border-slate-600 text-slate-200" },
        { unlocked: uploadCount >= 10, name: "Experienced Uploader", icon: '<i class="icon-medal ui-icon" aria-hidden="true"></i>', desc: "Nahraj 10 zápisů nebo testů", progress: `${Math.min(uploadCount, 10)}/10 uploadů`, color: "bg-yellow-900/40 border-yellow-600/60 text-yellow-300" },
        { unlocked: uploadCount >= 20, name: "Veteran Uploader", icon: '<i class="icon-medal ui-icon" aria-hidden="true"></i>', desc: "Nahraj 20 zápisů nebo testů", progress: `${Math.min(uploadCount, 20)}/20 uploadů`, color: "bg-orange-900/40 border-orange-500/60 text-orange-300" },
        { unlocked: uploadCount >= 50, name: "Master Archivist", icon: '<i class="icon-book-open ui-icon" aria-hidden="true"></i>', desc: "Nahraj 50 zápisů nebo testů", progress: `${Math.min(uploadCount, 50)}/50 uploadů`, color: "bg-purple-900/40 border-purple-500/60 text-purple-300" },
        { unlocked: uploadCount >= 100, name: "Study Legend", icon: '<i class="icon-crown ui-icon" aria-hidden="true"></i>', desc: "Nahraj 100 zápisů nebo testů", progress: `${Math.min(uploadCount, 100)}/100 uploadů`, color: "bg-red-900/50 border-red-500 text-red-200" },
        { unlocked: totalLikesReceived >= 1, name: "Helpful Hand", icon: '<i class="icon-handshake ui-icon" aria-hidden="true"></i>', desc: "Získej 1. lajk na svých zápisech", progress: `${Math.min(totalLikesReceived, 1)}/1 lajk`, color: "bg-emerald-950/60 border-emerald-700/50 text-emerald-300" },
        { unlocked: totalLikesReceived >= 5, name: "Study Buddy", icon: '<i class="icon-star ui-icon" aria-hidden="true"></i>', desc: "Získej 5 lajků od spolužáků", progress: `${Math.min(totalLikesReceived, 5)}/5 lajků`, color: "bg-teal-950/60 border-teal-600/60 text-teal-300" },
        { unlocked: totalLikesReceived >= 10, name: "Class Lifesaver", icon: '<i class="icon-life-buoy ui-icon" aria-hidden="true"></i>', desc: "Získej 10 lajků od spolužáků", progress: `${Math.min(totalLikesReceived, 10)}/10 lajků`, color: "bg-cyan-950/60 border-cyan-500/60 text-cyan-300" },
        { unlocked: totalLikesReceived >= 20, name: "Exam Savior", icon: '<i class="icon-shield-check ui-icon" aria-hidden="true"></i>', desc: "Získej 20 lajků od spolužáků", progress: `${Math.min(totalLikesReceived, 20)}/20 lajků`, color: "bg-blue-950/60 border-blue-500/60 text-blue-300" },
        { unlocked: totalLikesReceived >= 50, name: "Academic Hero", icon: '<i class="icon-user-round-plus ui-icon" aria-hidden="true"></i>', desc: "Získej 50 lajků od spolužáků", progress: `${Math.min(totalLikesReceived, 50)}/50 lajků`, color: "bg-indigo-950/60 border-indigo-500/60 text-indigo-300" },
        { unlocked: totalLikesReceived >= 100, name: "Patron Saint of Passing", icon: '<i class="icon-smile ui-icon" aria-hidden="true"></i>', desc: "Získej 100 lajků od spolužáků", progress: `${Math.min(totalLikesReceived, 100)}/100 lajků`, color: "bg-pink-950/60 border-pink-500 text-pink-200" },
        { unlocked: prof.specialBadges.includes("night_owl"), name: "Night Owl", icon: '<i class="icon-bird ui-icon" aria-hidden="true"></i>', desc: "Přihlášení nebo nahrání zápisu po 2:00 ráno", progress: "Speciální (2:00–5:00)", color: "bg-violet-950/70 border-violet-500 text-violet-200" },
        { unlocked: prof.specialBadges.includes("first_blood"), name: "First Blood", icon: '<i class="icon-droplet ui-icon" aria-hidden="true"></i>', desc: "Jako první nahraj test v pondělí ráno", progress: "Speciální (Pondělí dopoledne)", color: "bg-red-950/80 border-red-600 text-red-300" }
      ];

      return {
        uploadCount,
        totalLikesReceived,
        unlockedBadges: allDefs.filter(b => b.unlocked),
        lockedBadges: allDefs.filter(b => !b.unlocked),
        userNotes
      };
    }

    async function ensureMyProfileAndCheckTimeBadges(isTestUpload = false) {
      if (!sb || !currentUser) return;
      const email = currentUser.email.toLowerCase();
      const existing = state.profiles[email];
      let special = (existing && Array.isArray(existing.special_badges)) ? [...existing.special_badges] : [];

      const now = new Date();
      const hour = now.getHours();
      const day = now.getDay();

      if (hour >= 2 && hour < 5 && !special.includes("night_owl")) special.push("night_owl");
      if (isTestUpload && day === 1 && hour < 12 && !special.includes("first_blood")) {
        const todayStr = now.toISOString().split("T")[0];
        const earlierTestToday = state.notes.some(n => n.type === "Test" && n.createdAt && n.createdAt.startsWith(todayStr));
        if (!earlierTestToday) special.push("first_blood");
      }

      try {
        if (!existing) {
          await sb.from("profiles").upsert([{ email, display_name: currentUser.name, class_code: activeClass, special_badges: special }], { onConflict: "email" });
        } else if (special.length !== (existing.special_badges || []).length) {
          await sb.from("profiles").update({ special_badges: special }).eq("email", email);
        }
      } catch (e) {}
    }

    // ============================================================================
    // POMOCNÉ FUNKCE
    // ============================================================================
    window.toggleMobileChat = function() {
      const panel = document.getElementById("globalChatSidebar");
      if (!panel) return;
      const closed = panel.classList.toggle("translate-x-full");
      const toggle = document.getElementById("mobileChatToggle");
      toggle.setAttribute("aria-expanded", String(!closed));
      try { localStorage.setItem("studyhub_chat_open", closed ? "0" : "1"); } catch (e) {}
      if (closed) { toggle.focus(); return; }
      // Na mobilu by se jinak hned vysunula klávesnice.
      document.getElementById(window.matchMedia("(pointer: fine)").matches ? "globalChatInput" : "chatCloseButton").focus();
      chatUnreadCount = 0;
      const messages = state.globalChat.filter(isInActiveClass);
      if (messages.length) lastSeenChatId = messages[messages.length - 1].id;
      updateChatUnreadBadge();
      requestAnimationFrame(() => {
        const box = document.getElementById("globalChatMessages");
        if (box) box.scrollTop = box.scrollHeight;
      });
    };

    function parseNoteImages(rawImageData) {
      if (!rawImageData) return [];
      const str = String(rawImageData).trim();
      let list = [str];
      if (str.startsWith("[")) {
        try { const p = JSON.parse(str); list = Array.isArray(p) ? p : []; } catch (e) { return []; }
      }
      return list.map(resolvePhotoRef).filter(Boolean);
    }

    function renderFormattedAIOutput(rawMarkdown) {
      const container = document.getElementById("cheatSheetContent");
      if (!container) return;
      const mathBlocks = [];
      let protectedText = String(rawMarkdown || "")
        .replace(/\$\$([\s\S]+?)\$\$/g, (m) => { mathBlocks.push(m); return `@@MATH_BLOCK_${mathBlocks.length - 1}@@`; })
        .replace(/\$([^\$\n]+?)\$/g, (m) => { mathBlocks.push(m); return `@@MATH_BLOCK_${mathBlocks.length - 1}@@`; });
      let html = (window.marked && window.DOMPurify)
        ? window.DOMPurify.sanitize(window.marked.parse(protectedText), { FORBID_TAGS: ["style", "form", "input", "button"], FORBID_ATTR: ["style"] })
        : escapeHtml(protectedText).replace(/\n/g, "<br>");
      html = html.replace(/@@MATH_BLOCK_(\d+)@@/g, (_, idx) => escapeHtml(mathBlocks[Number(idx)] || ""));
      container.innerHTML = html;
      if (window.renderMathInElement) {
        try {
          window.renderMathInElement(container, {
            delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }, { left: "\\(", right: "\\)", display: false }, { left: "\\[", right: "\\]", display: true }],
            throwOnError: false
          });
        } catch (e) {}
      }
    }

    window.toggleAllNotes = function(selectAll) {
      document.querySelectorAll(".note-checkbox").forEach(cb => { cb.checked = Boolean(selectAll); });
    };

    let lastRequestTime = 0;
    function checkRateLimit() {
      const now = Date.now();
      const lockUntil = Number(localStorage.getItem("t2a_lock_until") || 0);
      if (now < lockUntil) { showAuthError("Příliš mnoho pokusů! Počkej ještě " + Math.ceil((lockUntil - now) / 1000) + " s."); return false; }
      if (now - lastRequestTime < 2000) { showAuthError("Počkej 2 vteřiny."); return false; }
      lastRequestTime = now;
      return true;
    }
    function recordFailedAttempt() {
      let attempts = Number(localStorage.getItem("t2a_failed_attempts") || 0) + 1;
      localStorage.setItem("t2a_failed_attempts", String(attempts));
      if (attempts >= 5) {
        localStorage.setItem("t2a_lock_until", String(Date.now() + 60000));
        localStorage.setItem("t2a_failed_attempts", "0");
        showAuthError("5 neúspěšných pokusů! Formulář je uzamčen na 60 sekund.");
      }
    }
    function resetFailedAttempts() { localStorage.removeItem("t2a_failed_attempts"); localStorage.removeItem("t2a_lock_until"); }
    function hasForbiddenSqlChars(text) {
      const s = String(text || "").toLowerCase();
      if (s.includes(";") || s.includes("--") || s.includes("/*") || s.includes("*/") || s.includes("'") || s.includes('"') || s.includes("<") || s.includes(">")) return true;
      return ["select ", "union ", "drop ", "delete ", "insert ", "update ", "or 1=1"].some(w => s.includes(w));
    }
    function isAdmin() { return Boolean(currentUser && currentUser.email && ADMIN_EMAILS.includes(currentUser.email.toLowerCase())); }
    function showAuthError(msg) { const e = document.getElementById("authError"); e.textContent = msg; e.classList.remove("hidden"); document.getElementById("authSuccess").classList.add("hidden"); }
    function showAuthSuccess(msg) { const s = document.getElementById("authSuccess"); s.textContent = msg; s.classList.remove("hidden"); document.getElementById("authError").classList.add("hidden"); }
