    let audioCtx = null;

    function ensureAudioContext() {
      if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) audioCtx = new Ctx();
      }
      if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
      return audioCtx;
    }
    document.addEventListener("click", ensureAudioContext, { once: true });

    // ============================================================================
    // LIVE SOUNDBOARD, CUSTOM SUPABASE MP3, EMINEM FLASHBANG, YARIS & CSS CHAOS
    // ============================================================================
    const CUSTOM_SOUNDS = [
      { id: "vine_boom", label: "Vine Boom", file: "/sounds/vine-boom%20(1).mp3" },
      { id: "metal_pipe", label: "Metal Pipe", file: "/sounds/metal-pipe-clang.mp3" },
      { id: "bad_bone", label: "Bad to the Bone", file: "/sounds/bad-to-the-bone.mp3" },
      { id: "cat_laugh", label: "Cat Laugh", file: "/sounds/cat-laugh-meme-1.mp3" },
      { id: "uwu", label: "UwU", file: "/sounds/UWU.mp3" },
      { id: "bark_fart", label: "Bark Fart", file: "/sounds/bark-fart_XRsy1HE.mp3" },
      { id: "hells_kitchen", label: "Hell's Kitchen", file: "/sounds/hells-kitchen-violin-stinger.mp3" },
      { id: "huss", label: "Huss Huss Huss", file: "/sounds/huss-huss-huss_LEJDb5h.mp3" }
    ];

    function renderSoundboardButtons() {
      const box = document.getElementById("soundboardButtons");
      if (!box) return;
      box.innerHTML = CUSTOM_SOUNDS.map(s => `
        <button type="button" onclick="window.sendPrankSound('${s.id}')" class="bg-darkbg hover:bg-red-600/20 border border-gray-700 hover:border-red-500 rounded-xl p-3 text-left text-xs font-bold transition cursor-pointer">
          ${s.label}
        </button>
      `).join("");
    }
    renderSoundboardButtons();

    function playPrankAudio(soundIdOrUrl) {
      if (typeof soundIdOrUrl === "string" && soundIdOrUrl.startsWith("http")) {
        const audio = new Audio(soundIdOrUrl);
        audio.volume = 0.85;
        audio.play().catch(err => console.warn("Audio play blocked:", err));
        return;
      }
      const found = CUSTOM_SOUNDS.find(s => s.id === soundIdOrUrl);
      if (found && found.file) {
        const audio = new Audio(found.file);
        audio.volume = 0.85;
        audio.play().catch(() => playSynthSound(soundIdOrUrl));
        return;
      }
      playSynthSound(soundIdOrUrl);
    }

    function playSynthSound(type) {
      const ctx = ensureAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      if (type === "vine_boom") {
        const osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(125, now);
        osc.frequency.exponentialRampToValueAtTime(32, now + 0.65);
        gain.gain.setValueAtTime(1.0, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(now); osc.stop(now + 0.88);
      } else {
        [185, 233].forEach(freq => {
          const osc = ctx.createOscillator(), gain = ctx.createGain();
          osc.type = "sine"; osc.frequency.setValueAtTime(freq, now);
          gain.gain.setValueAtTime(0.45, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
          osc.connect(gain); gain.connect(ctx.destination);
          osc.start(now); osc.stop(now + 0.46);
        });
      }
    }

    // Preload flashbang MP3 immediately so it plays with zero delay
    const flashbangAudio = new Audio("/sounds/flashbang.mp3");
    flashbangAudio.preload = "auto";
    flashbangAudio.volume = 0.9;

    function playFlashbangSound() {
      flashbangAudio.currentTime = 0;
      flashbangAudio.play().catch(() => {
        const ctx = ensureAudioContext();
        if (!ctx) return;
        const now = ctx.currentTime;

        const bufferSize = ctx.sampleRate * 0.45;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.09));
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        const noiseGain = ctx.createGain();
        noiseGain.gain.setValueAtTime(0.9, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        noise.connect(noiseGain);
        noiseGain.connect(ctx.destination);
        noise.start(now);

        const ring = ctx.createOscillator();
        const ringGain = ctx.createGain();
        ring.type = "sine";
        ring.frequency.setValueAtTime(3600, now);
        ringGain.gain.setValueAtTime(0.001, now);
        ringGain.gain.linearRampToValueAtTime(0.32, now + 0.06);
        ringGain.gain.exponentialRampToValueAtTime(0.0008, now + 4.8);
        ring.connect(ringGain);
        ringGain.connect(ctx.destination);
        ring.start(now);
        ring.stop(now + 4.9);
      });
    }

    let flashbangTimers = [];
    function triggerEminemFlashbang() {
      const overlay = document.getElementById("flashbangOverlay");
      const white = document.getElementById("flashbangWhite");
      const eminem = document.getElementById("flashbangEminem");
      if (!overlay || !white || !eminem) return;

      const holdDelayMs = 1000;    // How long Eminem stares before jumping
      const jumpDurationMs = 350;  // Jump animation length
      const soundStartMs = 0;    // When sound starts (lower = earlier)

      flashbangTimers.forEach(t => clearTimeout(t));
      flashbangTimers = [];

      // 1. Show Eminem standing still
      overlay.classList.remove("hidden");
      overlay.classList.add("flex");
      white.style.transition = "none";
      white.style.opacity = "0";
      eminem.classList.remove("animate-eminem-throw");
      eminem.style.opacity = "1";
      eminem.style.transform = "scale(0.85)";
      void eminem.offsetWidth;

      // 2. Start sound early on its own timer
      flashbangTimers.push(setTimeout(() => {
        playFlashbangSound();
      }, soundStartMs));

      // 3. Eminem lunges at the screen
      flashbangTimers.push(setTimeout(() => {
        eminem.style.transform = "";
        eminem.classList.add("animate-eminem-throw");
      }, holdDelayMs));

      // 4. White flash hits at the end of the lunge
      flashbangTimers.push(setTimeout(() => {
        eminem.classList.remove("animate-eminem-throw");
        eminem.style.opacity = "0";
        white.style.transition = "opacity 0.08s ease-out";
        white.style.opacity = "1";
      }, holdDelayMs + jumpDurationMs));

      // 5. Fade white screen back to transparent over 4 seconds
      flashbangTimers.push(setTimeout(() => {
        white.style.transition = "opacity 4s ease-out";
        white.style.opacity = "0";
      }, holdDelayMs + jumpDurationMs + 1600));

      // 6. Clean up overlay
      flashbangTimers.push(setTimeout(() => {
        overlay.classList.add("hidden");
        overlay.classList.remove("flex");
      }, holdDelayMs + jumpDurationMs + 5800));
    }

    // Preload Toyota Yaris audio
    const yarisAudio = new Audio("/sounds/yaris.mp3");
    yarisAudio.preload = "auto";
    yarisAudio.volume = 0.9;

    let yarisDelayTimer = null;
    let yarisStopTimer = null;
    let yarisAnimFrame = null;

    function stopYarisPrank() {
      if (yarisDelayTimer) { clearTimeout(yarisDelayTimer); yarisDelayTimer = null; }
      if (yarisStopTimer) { clearTimeout(yarisStopTimer); yarisStopTimer = null; }
      if (yarisAnimFrame) { cancelAnimationFrame(yarisAnimFrame); yarisAnimFrame = null; }
      const gif = document.getElementById("yarisBounceGif");
      if (gif) gif.classList.add("hidden");
    }

    function triggerYarisPrank() {
      const gif = document.getElementById("yarisBounceGif");
      if (!gif) return;

      stopYarisPrank();

      // 1. Play sound immediately
      yarisAudio.currentTime = 0;
      yarisAudio.onended = () => stopYarisPrank();
      yarisAudio.play().catch(err => console.warn("Yaris audio blocked:", err));

      // 2. Start bouncing GIF 3 seconds after sound starts
      yarisDelayTimer = setTimeout(() => {
        gif.classList.remove("hidden");

        let x = Math.random() * Math.max(20, window.innerWidth - 200);
        let y = Math.random() * Math.max(20, window.innerHeight - 150);
        let vx = (Math.random() < 0.5 ? 1 : -1) * 4.5;
        let vy = (Math.random() < 0.5 ? 1 : -1) * 3.8;

        function step() {
          const w = gif.offsetWidth || 176;
          const h = gif.offsetHeight || 120;
          x += vx;
          y += vy;

          if (x <= 0) { x = 0; vx = Math.abs(vx); }
          else if (x + w >= window.innerWidth) { x = Math.max(0, window.innerWidth - w); vx = -Math.abs(vx); }

          if (y <= 0) { y = 0; vy = Math.abs(vy); }
          else if (y + h >= window.innerHeight) { y = Math.max(0, window.innerHeight - h); vy = -Math.abs(vy); }

          gif.style.transform = `translate3d(${x}px, ${y}px, 0)`;
          yarisAnimFrame = requestAnimationFrame(step);
        }
        yarisAnimFrame = requestAnimationFrame(step);

        // Fallback auto-hide after 15s if audio is missing or doesn't fire onended
        yarisStopTimer = setTimeout(() => {
          if (yarisAudio.paused || yarisAudio.ended) stopYarisPrank();
        }, 15000);
      }, 3000);
    }

    let chaosTimer = null;
    function triggerChaosEffect(mode, durationSec) {
      const sec = Math.min(Math.max(Number(durationSec) || 8, 2), 30);
      document.body.classList.remove("chaos-flip", "chaos-comic", "chaos-shake", "chaos-invert");
      if (chaosTimer) clearTimeout(chaosTimer);
      const classMap = { flip: "chaos-flip", comic: "chaos-comic", shake: "chaos-shake", invert: "chaos-invert" };
      if (classMap[mode]) {
        document.body.classList.add(classMap[mode]);
        chaosTimer = setTimeout(() => document.body.classList.remove(classMap[mode]), sec * 1000);
      }
    }

    function showBrowserPrankPopup(opts) {
      const overlay = document.getElementById("browserPrankOverlay");
      const box = document.getElementById("browserPrankBox");
      const titleEl = document.getElementById("browserPrankTitle");
      const msgEl = document.getElementById("browserPrankMessage");
      const checkWrap = document.getElementById("browserPrankCheckWrap");
      const checkInput = document.getElementById("browserPrankCheckbox");
      const checkLabel = document.getElementById("browserPrankCheckLabel");
      const confirmBtn = document.getElementById("browserPrankConfirmBtn");
      const cancelBtn = document.getElementById("browserPrankCancelBtn");
      if (!overlay || !box) return;

      titleEl.textContent = (opts && opts.title) ? opts.title : "Otevřít aplikaci?";
      msgEl.textContent = (opts && opts.message) ? opts.message : "";
      msgEl.classList.toggle("hidden", !msgEl.textContent);

      const checkText = (opts && opts.checkboxText) ? opts.checkboxText.trim() : "";
      if (checkText) {
        checkLabel.textContent = checkText;
        checkInput.checked = false;
        checkWrap.classList.remove("hidden");
      } else {
        checkWrap.classList.add("hidden");
      }

      confirmBtn.textContent = (opts && opts.confirmText) ? opts.confirmText : "Otevřít";
      cancelBtn.textContent = (opts && opts.cancelText) ? opts.cancelText : "Zrušit";

      overlay.classList.remove("hidden");
      overlay.classList.add("flex");
      box.classList.remove("animate-browser-dialog");
      void box.offsetWidth;
      box.classList.add("animate-browser-dialog");
    }

    window.closeBrowserPrankPopup = function() {
      const overlay = document.getElementById("browserPrankOverlay");
      if (!overlay) return;
      overlay.classList.add("hidden");
      overlay.classList.remove("flex");
    };

    async function initRealtimeChannel() {
      if (!sb || !currentUser) return;
      if (realtimeChannel) { try { sb.removeChannel(realtimeChannel); } catch (e) {} }
      // Kanál je privátní: Realtime ověří u každé zprávy RLS na realtime.messages,
      // takže pranky nejdou poslat z DevTools – broadcast smí jen admin.
      try {
        const { data } = await sb.auth.getSession();
        const token = data && data.session ? data.session.access_token : "";
        if (token) sb.realtime.setAuth(token);
      } catch (e) { console.warn("Realtime auth se nepovedl:", e); }
      realtimeChannel = sb.channel("studyhub-live-" + activeClass.toLowerCase(), { config: { private: true, presence: { key: currentUser.email } } });
      realtimeChannel
        .on("presence", { event: "sync" }, () => {
          onlineUsers = Object.keys(realtimeChannel.presenceState());
          const countEl = document.getElementById("onlineUsersCount");
          if (countEl) countEl.textContent = String(Math.max(1, onlineUsers.length));
          updateAdminTargetDropdowns();
        })
        .on("broadcast", { event: "prank_sound" }, ({ payload }) => {
          if (payload && currentUser && (payload.target === "ALL" || payload.target === currentUser.email)) playPrankAudio(payload.sound);
        })
        .on("broadcast", { event: "prank_chaos" }, ({ payload }) => {
          if (payload && currentUser && (payload.target === "ALL" || payload.target === currentUser.email)) triggerChaosEffect(payload.mode, payload.duration);
        })
        .on("broadcast", { event: "prank_flashbang" }, ({ payload }) => {
          if (payload && currentUser && (payload.target === "ALL" || payload.target === currentUser.email)) triggerEminemFlashbang();
        })
        .on("broadcast", { event: "prank_yaris" }, ({ payload }) => {
          if (payload && currentUser && (payload.target === "ALL" || payload.target === currentUser.email)) triggerYarisPrank();
        })
        .on("broadcast", { event: "prank_popup" }, ({ payload }) => {
          if (payload && currentUser && (payload.target === "ALL" || payload.target === currentUser.email)) showBrowserPrankPopup(payload);
        })
        .subscribe(async (status, err) => {
          if (status === "SUBSCRIBED") {
            await realtimeChannel.track({ email: currentUser.email, name: currentUser.name, online_at: new Date().toISOString() });
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            console.warn("Realtime kanál se nepřipojil:", (err && err.message) || status);
          }
        });
    }

    window.sendPrankSound = async function(soundName) {
      if (!isAdmin() || !realtimeChannel) return;
      const target = document.getElementById("prankTargetSelect").value || "ALL";
      await realtimeChannel.send({ type: "broadcast", event: "prank_sound", payload: { target, sound: soundName } });
      if (target === "ALL" || target === currentUser.email) playPrankAudio(soundName);
    };

    window.refreshSupabaseSoundsList = async function() {
      if (!sb || !isAdmin()) return;
      const dl = document.getElementById("supabaseSoundsDatalist");
      if (!dl) return;
      const { data, error } = await sb.storage.from("sounds").list("", { limit: 100 });
      if (error || !Array.isArray(data)) return;
      dl.innerHTML = data
        .filter(f => f.name && !f.name.startsWith("."))
        .map(f => `<option value="${escapeHtml(f.name.replace(/\.mp3$/i, ""))}"></option>`)
        .join("");
    };

    window.uploadCustomSoundToSupabase = async function() {
      if (!sb || !isAdmin()) return;
      const fileInput = document.getElementById("customSoundFile");
      const nameInput = document.getElementById("customSoundUploadName");
      const statusEl = document.getElementById("customSoundStatus");
      const btn = document.getElementById("customSoundUploadBtn");
      const file = fileInput.files[0];

      if (!file) {
        statusEl.textContent = "Pick an MP3 file first.";
        statusEl.className = "text-[10px] text-amber-400 truncate";
        return;
      }

      let cleanName = (nameInput.value.trim() || file.name)
        .replace(/\.mp3$/i, "")
        .replace(/[^a-zA-Z0-9_-]/g, "_")
        .toLowerCase();
      if (!cleanName) cleanName = "sound_" + Date.now();
      const fileName = cleanName + ".mp3";

      btn.disabled = true;
      btn.textContent = "Uploading...";
      statusEl.textContent = "Uploading " + fileName + "...";
      statusEl.className = "text-[10px] text-gray-400 truncate";

      const { error } = await sb.storage.from("sounds").upload(fileName, file, {
        upsert: true,
        contentType: file.type || "audio/mpeg"
      });

      btn.disabled = false;
      btn.textContent = "Upload MP3";

      if (error) {
        statusEl.textContent = "❌ " + error.message;
        statusEl.className = "text-[10px] text-red-400 truncate";
        return;
      }

      fileInput.value = "";
      nameInput.value = "";
      document.getElementById("customSoundNameInput").value = cleanName;
      statusEl.textContent = "Saved as: " + cleanName;
      statusEl.className = "text-[10px] text-emerald-400 truncate";
      window.refreshSupabaseSoundsList();
    };

    window.sendCustomSupabaseSound = async function() {
      if (!sb || !isAdmin() || !realtimeChannel) return;
      const input = document.getElementById("customSoundNameInput");
      const statusEl = document.getElementById("customSoundStatus");
      let rawName = input.value.trim();
      if (!rawName) return;

      const fileName = /\.[a-z0-9]+$/i.test(rawName) ? rawName : rawName + ".mp3";
      const { data } = sb.storage.from("sounds").getPublicUrl(fileName);
      if (!data?.publicUrl) return;

      const target = document.getElementById("prankTargetSelect").value || "ALL";
      await realtimeChannel.send({
        type: "broadcast",
        event: "prank_sound",
        payload: { target, sound: data.publicUrl }
      });

      if (target === "ALL" || target === currentUser.email) {
        playPrankAudio(data.publicUrl);
      }
      statusEl.textContent = "Played: " + fileName;
      statusEl.className = "text-[10px] text-emerald-400 truncate";
    };

    window.sendPrankChaos = async function(mode) {
      if (!isAdmin() || !realtimeChannel) return;
      const target = document.getElementById("prankTargetSelect").value || "ALL";
      const duration = Number(document.getElementById("chaosDuration").value) || 8;
      await realtimeChannel.send({ type: "broadcast", event: "prank_chaos", payload: { target, mode, duration } });
      if (target === "ALL" || target === currentUser.email) triggerChaosEffect(mode, duration);
    };

    window.sendPrankFlashbang = async function() {
      if (!isAdmin() || !realtimeChannel) return;
      const target = document.getElementById("prankTargetSelect").value || "ALL";
      await realtimeChannel.send({ type: "broadcast", event: "prank_flashbang", payload: { target } });
      if (target === "ALL" || target === currentUser.email) triggerEminemFlashbang();
    };

    window.sendPrankYaris = async function() {
      if (!isAdmin() || !realtimeChannel) return;
      const target = document.getElementById("prankTargetSelect").value || "ALL";
      await realtimeChannel.send({ type: "broadcast", event: "prank_yaris", payload: { target } });
      if (target === "ALL" || target === currentUser.email) triggerYarisPrank();
    };

    window.sendPrankPopup = async function() {
      if (!isAdmin() || !realtimeChannel) return;
      const target = document.getElementById("prankTargetSelect").value || "ALL";
      const payload = {
        target,
        title: document.getElementById("popupPrankTitleInput").value.trim() || "Otevřít aplikaci?",
        message: document.getElementById("popupPrankMsgInput").value.trim(),
        checkboxText: document.getElementById("popupPrankCheckInput").value.trim(),
        confirmText: document.getElementById("popupPrankConfirmInput").value.trim() || "Otevřít",
        cancelText: document.getElementById("popupPrankCancelInput").value.trim() || "Zrušit"
      };
      await realtimeChannel.send({ type: "broadcast", event: "prank_popup", payload });
      if (target === "ALL" || target === currentUser.email) showBrowserPrankPopup(payload);
    };
