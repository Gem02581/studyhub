    (() => {
      const storageKey = "studyhub_appearance_v1";
      const defaults = { theme: "system", accent: "coral", density: "comfortable" };
      const valid = {
        theme: ["system", "light", "dark"],
        accent: ["coral", "blue", "violet", "teal"],
        density: ["comfortable", "compact"]
      };
      const root = document.documentElement;
      const colorScheme = window.matchMedia("(prefers-color-scheme: dark)");
      const normalize = value => ({
        theme: valid.theme.includes(value?.theme) ? value.theme : defaults.theme,
        accent: valid.accent.includes(value?.accent) ? value.accent : defaults.accent,
        density: valid.density.includes(value?.density) ? value.density : defaults.density
      });
      let preferences = { ...defaults };

      try {
        const saved = localStorage.getItem(storageKey);
        if (saved) preferences = normalize(JSON.parse(saved));
      } catch (error) {
        console.warn("StudyHub appearance preferences could not be read.", error);
      }

      const apply = () => {
        const theme = preferences.theme === "system"
          ? (colorScheme.matches ? "dark" : "light")
          : preferences.theme;
        root.dataset.theme = theme;
        root.dataset.themeMode = preferences.theme;
        root.dataset.accent = preferences.accent;
        root.dataset.density = preferences.density;
        root.classList.toggle("dark", theme === "dark");
      };
      const persist = () => {
        try {
          localStorage.setItem(storageKey, JSON.stringify(preferences));
        } catch (error) {
          console.error("StudyHub appearance preferences could not be saved.", error);
        }
      };

      apply();
      colorScheme.addEventListener("change", () => {
        if (preferences.theme === "system") apply();
      });
      window.StudyHubAppearance = {
        get: () => ({ ...preferences }),
        set: updates => {
          preferences = normalize({ ...preferences, ...updates });
          apply();
          persist();
        },
        reset: () => {
          preferences = { ...defaults };
          apply();
          persist();
        }
      };
    })();
