
    // ============================================================================
    // NÁVRHY (SUGGESTIONS TAB)
    // ============================================================================
    window.openSuggestionsModal = function() {
      const m = document.getElementById("suggestionsModal");
      m.classList.remove("hidden");
      m.classList.add("flex");
      document.getElementById("suggErrorMsg").classList.add("hidden");
      renderSuggestionsList();
    };

    function renderSuggestionsList() {
      const box = document.getElementById("suggestionsList");
      if (!box) return;
      const sorted = [...state.suggestions].sort((a, b) => (b.votes?.length || 0) - (a.votes?.length || 0));

      if (!sorted.length) {
        box.innerHTML = `<p class="text-xs text-gray-500 text-center py-6">Zatím žádné návrhy. Přidej první nápad nahoře!</p>`;
        return;
      }

      box.innerHTML = sorted.map(s => {
        const votes = Array.isArray(s.votes) ? s.votes : [];
        const iVoted = currentUser && votes.includes(currentUser.email.toLowerCase());
        return `
          <div class="bg-gray-900 border border-gray-800 rounded-xl p-3.5 flex items-start justify-between gap-3">
            <div class="space-y-1">
              <div class="text-xs font-bold text-gray-50">${escapeHtml(s.title)}</div>
              ${s.description ? `<p class="text-xs text-gray-300">${escapeHtml(s.description)}</p>` : ''}
              <div class="text-[10px] text-gray-500 pt-1">Navrhl: ${renderUserInlineBadge(s.author_email)}</div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button type="button" onclick="window.toggleSuggestionVote(${s.id})"
                class="px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                  iVoted ? 'bg-amber-500/25 border-amber-400 text-amber-300' : 'bg-darkbg border-gray-700 text-gray-300 hover:border-amber-500/50'
                }">
                <i class="icon-thumbs-up ui-icon" aria-hidden="true"></i> ${votes.length}
              </button>
              ${canManageItem(s.author_email) ? `<button type="button" onclick="window.deleteSuggestion(${s.id})" class="text-xs text-gray-500 hover:text-red-400 px-1" aria-label="Smazat návrh"><i class="icon-trash-2 ui-icon" aria-hidden="true"></i></button>` : ''}
            </div>
          </div>
        `;
      }).join("");
    }

    document.getElementById("suggestionForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!currentUser || !sb) return;
      const btn = document.getElementById("suggSubmitBtn");
      const errEl = document.getElementById("suggErrorMsg");
      const title = document.getElementById("suggTitle").value.trim();
      const description = document.getElementById("suggDesc").value.trim();

      btn.disabled = true;
      btn.textContent = "Ukládám...";
      errEl.classList.add("hidden");

      const { error } = await sb.from("suggestions").insert([{
        title,
        description,
        author_email: currentUser.email,
        votes: [currentUser.email]
      }]);

      btn.disabled = false;
      btn.textContent = "+ Odeslat návrh";

      if (error) {
        errEl.textContent = "Chyba: " + error.message;
        errEl.classList.remove("hidden");
        return;
      }

      e.target.reset();
      await refreshTables(["suggestions"]);
      renderSuggestionsList();
    });

    window.toggleSuggestionVote = async function(suggId) {
      if (!currentUser || !sb) return;
      const { error } = await sb.rpc("toggle_suggestion_vote", { p_suggestion_id: suggId });
      if (error) return alert("Chyba hlasování: " + error.message);
      await refreshTables(["suggestions"]);
      renderSuggestionsList();
    };

    window.deleteSuggestion = async function(suggId) {
      if (!currentUser || !sb) return;
      await sb.from("suggestions").delete().eq("id", suggId);
      await refreshTables(["suggestions"]);
      renderSuggestionsList();
    };

    // ============================================================================
    // MODAL ZMĚN ROZVRHU
    // ============================================================================
    window.openBakalariModal = function() {
      const m = document.getElementById("bakalariModal");
      m.classList.remove("hidden");
      m.classList.add("flex");
      const sel = document.getElementById("alertSubject");
      sel.innerHTML = syncClassSubjects().map(code => {
        const s = getSubjectInfo(code);
        return `<option value="${s.code}">${s.code} - ${escapeHtml(s.name)}</option>`;
      }).join("");
      document.getElementById("alertDate").value = new Date().toISOString().split("T")[0];
    };

    document.getElementById("alertForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!currentUser || !sb) return;
      const { error } = await insertRow("schedule_alerts", {
        alert_type: document.getElementById("alertType").value,
        subject: document.getElementById("alertSubject").value,
        alert_date: document.getElementById("alertDate").value,
        lesson_info: document.getElementById("alertInfo").value.trim(),
        class_code: activeClass,
        author_email: currentUser.email
      });
      if (error) return alert("Chyba ukládání alertu: " + error.message);
      e.target.reset();
      window.toggleModal("bakalariModal");
      await refreshTables(["alerts"]);
    });

    window.deleteAlert = async function(alertId) {
      if (!currentUser || !sb) return;
      await sb.from("schedule_alerts").delete().eq("id", alertId);
      await refreshTables(["alerts"]);
    };

    // ============================================================================
    // GDPR: MOJE DATA, SOUKROMÍ A SMAZÁNÍ ÚČTU
    // ============================================================================
    window.openPrivacyNotice = function() {
      window.toggleModal("privacyModal");
    };

    window.openTermsNotice = function() {
      window.toggleModal("termsModal");
    };

    function downloadJsonFile(filename, data) {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }

    window.exportMyData = function() {
      if (!currentUser) return;
      const email = String(currentUser.email).toLowerCase();
      const profile = state.profiles[email] || null;
      const isMine = row => String(row.author || "").toLowerCase() === email;
      const payload = {
        exported_at: new Date().toISOString(),
        app: "StudyHub",
        note: "Export tvých dat ze StudyHubu. Fotky se do exportu nedávají (jsou velké), jsou ale pořád v aplikaci u zápisů.",
        account: { email: currentUser.email, class: activeClass },
        profile: profile ? {
          display_name: profile.display_name || "",
          nickname: profile.custom_nickname || "",
          tag: profile.custom_tag || "",
          bio: profile.bio || "",
          avatar_url: profile.avatar_url || "",
          special_badges: profile.special_badges || []
        } : null,
        notes: state.notes.filter(isMine).map(n => ({
          id: n.id, class_code: n.classCode, subject: n.subject, type: n.type,
          title: n.title, content: n.content, file_name: n.fileName || "",
          photos: (n.images || []).length, ocr_text: n.ocrText || "", created_at: n.createdAt
        })),
        exams: state.exams.filter(isMine).map(e => ({
          id: e.id, class_code: e.classCode, subject: e.subject, topic: e.topic, exam_date: e.date
        })),
        qa: state.qa.filter(isMine).map(q => ({
          id: q.id, class_code: q.classCode, subject: q.subject, question: q.question, replies: q.replies || []
        })),
        likes_given: state.likes
          .filter(like => String(like.user_email || "").toLowerCase() === email)
          .map(like => ({ note_id: like.note_id, created_at: like.created_at })),
        schedule_alerts: state.alerts
          .filter(alert => String(alert.author_email || alert.author || "").toLowerCase() === email)
          .map(alert => ({ alert_type: alert.alert_type, subject: alert.subject, lesson_info: alert.lesson_info, alert_date: alert.alert_date, class_code: alert.class_code })),
        suggestions: state.suggestions
          .filter(item => String(item.author_email || item.author || "").toLowerCase() === email)
          .map(item => ({ title: item.title, description: item.description, created_at: item.created_at }))
      };
      downloadJsonFile(`studyhub-moje-data-${new Date().toISOString().slice(0, 10)}.json`, payload);
      window.studyhubToast?.("Data jsou stažená v souboru JSON.", { type: "success" });
    };

    async function callDeleteAccount(action) {
      if (!sb) throw new Error("Supabase není načtený.");
      const { data, error } = await sb.functions.invoke("delete-account", { body: { action } });
      if (error) {
        let message = error.message || "Volání selhalo.";
        try {
          const response = error.context;
          if (response && typeof response.json === "function") {
            const body = await response.json();
            if (body && body.error) message = body.error;
          }
        } catch (e) {}
        if (data && data.error) message = data.error;
        throw new Error(message);
      }
      if (data && data.error) throw new Error(data.error);
      return data || {};
    }

    window.refreshAccountDeletionState = async function() {
      const box = document.getElementById("profileDeletionState");
      const deleteButton = document.getElementById("deleteAccountBtn");
      const cancelButton = document.getElementById("cancelDeletionBtn");
      if (!box || !currentUser) return;
      box.textContent = "Zjišťuji stav účtu…";
      try {
        const data = await callDeleteAccount("status");
        const request = data.request;
        if (request && request.status === "pending") {
          box.innerHTML = `Účet je naplánovaný ke smazání na <strong>${new Date(request.due_at).toLocaleDateString("cs-CZ")}</strong>. Do té doby jde smazání zrušit a obsah se vrátí.`;
          deleteButton?.classList.add("hidden");
          cancelButton?.classList.remove("hidden");
        } else {
          box.textContent = "Účet je aktivní. Data jdou kdykoli stáhnout nebo účet smazat.";
          deleteButton?.classList.remove("hidden");
          cancelButton?.classList.add("hidden");
        }
      } catch (e) {
        box.textContent = e.message;
      }
    };

    window.holdToConfirm(document.getElementById("deleteAccountBtn"), 1600, () => window.requestAccountDeletion(), () => {
      if (window.confirm(
        "Opravdu smazat účet?\n\nTvé zápisy, testy a dotazy se hned přestanou zobrazovat a po 30 dnech se nevratně smažou i s účtem. Do té doby můžeš smazání zrušit."
      )) window.requestAccountDeletion();
    });

    window.requestAccountDeletion = async function() {
      if (!currentUser) return;
      try {
        const data = await callDeleteAccount("request");
        window.studyhubToast?.(
          `Účet se smaže ${new Date(data.dueAt).toLocaleDateString("cs-CZ")}. Do té doby jde žádost zrušit.`,
          { type: "success", timeout: 7000 }
        );
        await window.loadAllFromSupabase();
        window.refreshAccountDeletionState();
      } catch (e) {
        window.studyhubToast?.(e.message, { type: "error", timeout: 7000 });
      }
    };

    window.cancelAccountDeletion = async function() {
      if (!currentUser) return;
      try {
        await callDeleteAccount("cancel");
        window.studyhubToast?.("Smazání zrušeno, tvůj obsah je zpátky.", { type: "success" });
        await window.loadAllFromSupabase();
        window.refreshAccountDeletionState();
      } catch (e) {
        window.studyhubToast?.(e.message, { type: "error", timeout: 7000 });
      }
    };
