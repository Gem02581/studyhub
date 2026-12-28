
    // ============================================================================
    // GLOBÁLNÍ CHAT
    // ============================================================================
    function formatChatTime(isoString) {
      if (!isoString) return "";
      try { return new Date(isoString).toLocaleTimeString("cs-CZ", { hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; }
    }

    let chatUnreadCount = 0;
    let lastSeenChatId = 0;

    function chatPanelIsOpen() {
      const panel = document.getElementById("globalChatSidebar");
      if (!panel) return false;
      return !panel.classList.contains("translate-x-full");
    }

    function updateChatUnreadBadge() {
      const toggle = document.getElementById("mobileChatToggle");
      if (!toggle) return;
      let dot = toggle.querySelector(".chat-unread-dot");
      if (chatUnreadCount > 0) {
        if (!dot) {
          dot = document.createElement("span");
          dot.className = "chat-unread-dot";
          dot.setAttribute("aria-hidden", "true");
          toggle.appendChild(dot);
        }
        dot.textContent = chatUnreadCount > 9 ? "9+" : String(chatUnreadCount);
        toggle.classList.add("has-unread");
        toggle.setAttribute("aria-label", `Chat, ${countWord(chatUnreadCount, "nová zpráva", "nové zprávy", "nových zpráv")}`);
      } else {
        if (dot) dot.remove();
        toggle.classList.remove("has-unread");
        toggle.removeAttribute("aria-label");
      }
    }

    window.jumpToLatestChat = function() {
      const box = document.getElementById("globalChatMessages");
      if (!box) return;
      box.scrollTop = box.scrollHeight;
      const messages = state.globalChat.filter(isInActiveClass);
      if (messages.length) lastSeenChatId = messages[messages.length - 1].id;
      chatUnreadCount = 0;
      updateChatUnreadBadge();
      const pill = document.getElementById("chatJumpToLatest");
      if (pill) pill.hidden = true;
    };

    function renderGlobalChat() {
      const box = document.getElementById("globalChatMessages");
      if (!box) return;
      const messages = state.globalChat.filter(isInActiveClass);
      const previousScrollTop = box.scrollTop;
      const wasNearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
      const previousSeen = lastSeenChatId;
      const myEmail = currentUser ? String(currentUser.email).toLowerCase() : "";

      if (!messages.length) {
        box.innerHTML = `<p class="text-xs text-gray-500 text-center my-auto">Zatím žádné zprávy v ${escapeHtml(activeClass)}. Napiš do třídního chatu první!</p>`;
        lastSeenChatId = 0;
        chatUnreadCount = 0;
        updateChatUnreadBadge();
        return;
      }

      let dividerShown = previousSeen === 0;
      box.innerHTML = messages.map(msg => {
        const u = getDisplayUser(msg.author);
        const isMe = currentUser && u.email === currentUser.email.toLowerCase();
        const tagHtml = u.tag ? `<span class="px-1 py-0.2 text-[9px] font-bold rounded bg-purple-600/30 text-purple-300 border border-purple-500/40">${escapeHtml(u.tag)}</span>` : "";
        const showDivider = !dividerShown && Number(msg.id) > previousSeen;
        if (showDivider) dividerShown = true;
        return `
          ${showDivider ? `<div class="chat-divider" role="separator"><span>Nové zprávy</span></div>` : ""}
          <div data-key="msg-${Number(msg.id)}" class="flex flex-col ${isMe ? 'items-end' : 'items-start'}">
            <div class="flex items-center gap-1.5 mb-1 px-1">
              <button type="button" onclick="window.openProfileModal(${jsArg(u.email)})" class="flex items-center gap-1.5 hover:underline cursor-pointer">
                ${renderAvatarCircle(u, "w-5 h-5 text-[9px]")}
                <span class="text-[10px] font-bold ${u.isAdmin ? 'text-red-400' : 'text-gray-300'}">${escapeHtml(u.name)}${u.isAdmin ? ' <i class="icon-shield-check ui-icon" aria-hidden="true"></i>' : ''}</span>
              </button>
              ${tagHtml}
              <span class="text-[9px] text-gray-600">${formatChatTime(msg.createdAt)}</span>
              ${canManageItem(msg.author) ? `<button type="button" onclick="window.deleteQa(${msg.id})" title="Smazat zprávu" aria-label="Smazat zprávu" class="text-[10px] text-gray-500 hover:text-red-400 ml-0.5"><i class="icon-x ui-icon" aria-hidden="true"></i></button>` : ''}
            </div>
            <div class="max-w-[90%] rounded-2xl px-3 py-2 text-xs leading-relaxed break-words ${
              isMe ? 'bg-red-600 text-white rounded-br-none' : 'bg-gray-900 border border-gray-800 text-gray-200 rounded-bl-none'
            }">
              ${escapeHtml(msg.message)}
            </div>
          </div>
        `;
      }).join("");

      const lastId = messages[messages.length - 1].id;
      const unseen = messages.filter(msg => Number(msg.id) > previousSeen && String(msg.author || "").toLowerCase() !== myEmail);
      if (!previousSeen || chatPanelIsOpen()) {
        box.scrollTop = box.scrollHeight;
        lastSeenChatId = lastId;
        chatUnreadCount = 0;
      } else {
        lastSeenChatId = previousSeen;
        chatUnreadCount = Math.max(chatUnreadCount, unseen.length);
        box.scrollTop = wasNearBottom ? box.scrollHeight : previousScrollTop;
      }

      const pill = document.getElementById("chatJumpToLatest");
      if (pill) pill.hidden = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
      updateChatUnreadBadge();
    }

    document.getElementById("globalChatMessages")?.addEventListener("scroll", () => {
      const box = document.getElementById("globalChatMessages");
      const pill = document.getElementById("chatJumpToLatest");
      if (!box || !pill) return;
      const awayFromBottom = box.scrollHeight - box.scrollTop - box.clientHeight > 60;
      pill.hidden = !awayFromBottom;
      if (!awayFromBottom && chatUnreadCount) {
        chatUnreadCount = 0;
        updateChatUnreadBadge();
      }
    });

    let lastChatSentTime = 0;
    document.getElementById("globalChatForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!currentUser || !sb) return;
      const now = Date.now();
      if (now - lastChatSentTime < 1000) return;
      lastChatSentTime = now;

      const input = document.getElementById("globalChatInput");
      const text = input.value.trim();
      if (!text) return;
      input.value = "";

      let targetEmail = currentUser.email;
      if (isAdmin()) {
        const impVal = document.getElementById("impersonateSelect")?.value;
        if (impVal) targetEmail = impVal;
      }
      const targetUser = getDisplayUser(targetEmail);
      const bubble = window.sendBubble?.(text);

      const { error } = await insertRow("qa", {
        subject: "__GLOBAL_CHAT__",
        class_code: activeClass,
        question: text,
        replies: [targetUser.name],
        author_email: targetEmail
      });
      if (error) {
        bubble?.remove();
        if (!input.value) input.value = text;
        return window.studyhubToast("Zprávu se nepovedlo odeslat: " + error.message, { type: "error" });
      }
      await refreshGlobalChatOnly();
      renderGlobalChat();
    });
