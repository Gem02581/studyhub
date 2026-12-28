
    // ============================================================================
    // ADMIN PANEL
    // ============================================================================
    window.switchAdminTab = function(tab) {
      ["Pranks", "Nicknames", "Content", "Reports"].forEach(name => {
        const lower = name.toLowerCase();
        document.getElementById("adminPane" + name).classList.toggle("hidden", lower !== tab);
        document.getElementById("admTab" + name).className = lower === tab
          ? "px-3 py-1.5 rounded-lg text-xs font-bold bg-red-600 text-white cursor-pointer"
          : "px-3 py-1.5 rounded-lg text-xs font-bold bg-gray-800 text-gray-300 cursor-pointer";
      });
    };

    window.openAdminModal = function() {
      if (!isAdmin()) return;
      const modal = document.getElementById("adminModal");
      modal.classList.remove("hidden");
      modal.classList.add("flex");
      updateAdminTargetDropdowns();
      renderSoundboardButtons();
      window.refreshSupabaseSoundsList();
      loadAdminReports();

      const emails = getAllKnownStudentEmails();
      document.getElementById("adminNicknamesList").innerHTML = emails.length ? emails.map((em, idx) => {
        const u = getDisplayUser(em);
        const origNick = state.profiles[em]?.custom_nickname || "";
        const origTag = state.profiles[em]?.custom_tag || "";
        return `
          <div class="bg-gray-900 border border-gray-800 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center gap-2">
            <div class="min-w-[160px] truncate">
              <div class="text-xs font-bold text-gray-50">${escapeHtml(u.realName)}</div>
              <div class="text-[10px] text-gray-500">${escapeHtml(em)}</div>
            </div>
            <input id="nick-in-${idx}" type="text" value="${escapeHtml(origNick)}" placeholder="Vtipná přezdívka..." class="flex-1 bg-darkbg border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs" />
            <input id="tag-in-${idx}" type="text" value="${escapeHtml(origTag)}" placeholder="Tag (např. kapitán)" class="w-full sm:w-32 bg-darkbg border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs" />
            <div class="flex gap-1.5 shrink-0">
              <button type="button" onclick="window.saveCustomNickname(${jsArg(em)}, ${idx})" class="bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg cursor-pointer">Uložit</button>
              <button type="button" onclick="window.resetCustomNickname(${jsArg(em)})" class="bg-gray-800 hover:bg-gray-700 text-gray-300 text-[11px] px-2.5 py-1.5 rounded-lg cursor-pointer">Reset</button>
            </div>
          </div>
        `;
      }).join("") : `<p class="text-xs text-gray-500">Zatím žádní další studenti — můžeš někoho přidat podle e-mailu nahoře.</p>`;

      document.getElementById("adminTotalNotes").textContent = state.notes.length;
      document.getElementById("adminTotalExams").textContent = state.exams.length;

      document.getElementById("adminNotesList").innerHTML = state.notes.length ? state.notes.map(n => `
        <div class="bg-darkbg border border-gray-800 rounded-lg p-2.5 flex items-center justify-between gap-2 text-xs">
          <div class="truncate">
            <span class="font-bold text-red-400">[${n.subject}]</span>
            <span class="font-semibold ml-1">${escapeHtml(n.title)}</span>
            <div class="text-[10px] text-gray-500">Autor: ${escapeHtml(n.author)}</div>
          </div>
          <button type="button" onclick="window.deleteNote(${n.id})" class="bg-red-600/20 hover:bg-red-600 text-red-300 hover:text-gray-50 px-2.5 py-1 rounded text-[11px] font-semibold shrink-0 cursor-pointer">Smazat</button>
        </div>
      `).join("") : `<p class="text-xs text-gray-500">Žádné nahrané materiály.</p>`;

      document.getElementById("adminExamsList").innerHTML = state.exams.length ? state.exams.map(e => `
        <div class="bg-darkbg border border-gray-800 rounded-lg p-2.5 flex items-center justify-between gap-2 text-xs">
          <div class="truncate">
            <span class="font-bold text-red-400">[${e.subject}]</span>
            <span class="font-semibold ml-1">${escapeHtml(e.topic)}</span>
            <div class="text-[10px] text-gray-500">Datum: ${e.date} • Autor: ${escapeHtml(e.author)}</div>
          </div>
          <button type="button" onclick="window.deleteExam(${e.id})" class="bg-red-600/20 hover:bg-red-600 text-red-300 hover:text-gray-50 px-2.5 py-1 rounded text-[11px] font-semibold shrink-0 cursor-pointer">Smazat</button>
        </div>
      `).join("") : `<p class="text-xs text-gray-500">Žádné termíny testů.</p>`;
    };

    document.getElementById("addManualNickForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!isAdmin() || !sb) return;
      const email = document.getElementById("manualNickEmail").value.trim().toLowerCase();
      const nick = document.getElementById("manualNickName").value.trim();
      const tag = document.getElementById("manualNickTag").value.trim();
      const existingName = state.profiles[email]?.display_name || email.split("@")[0];

      const { error } = await sb.from("profiles").upsert([{
        email,
        display_name: existingName,
        custom_nickname: nick,
        custom_tag: tag,
        updated_at: new Date().toISOString()
      }], { onConflict: "email" });

      if (error) return alert("Chyba uložení přezdívky: " + error.message);
      e.target.reset();
      await refreshTables(["profiles"]);
      window.openAdminModal();
    });

    window.saveCustomNickname = async function(email, idx) {
      if (!isAdmin() || !sb) return;
      const nick = document.getElementById("nick-in-" + idx).value.trim();
      const tag = document.getElementById("tag-in-" + idx).value.trim();
      const existingName = state.profiles[email]?.display_name || email.split("@")[0];

      const { error } = await sb.from("profiles").upsert([{
        email,
        display_name: existingName,
        custom_nickname: nick,
        custom_tag: tag,
        updated_at: new Date().toISOString()
      }], { onConflict: "email" });

      if (error) return alert("Chyba uložení: " + error.message);
      await refreshTables(["profiles"]);
      window.openAdminModal();
    };

    window.resetCustomNickname = async function(email) {
      if (!isAdmin() || !sb) return;
      const { error } = await sb.from("profiles").update({ custom_nickname: "", custom_tag: "" }).eq("email", email);
      if (error) return alert("Chyba resetu: " + error.message);
      await refreshTables(["profiles"]);
      window.openAdminModal();
    };
