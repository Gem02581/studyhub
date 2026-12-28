// Colours resolve to CSS variables (assets/studyhub.css), so one class works in both themes.
const v = name => `rgb(var(--${name}) / <alpha-value>)`;
const gray = Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(n => [n, v(`g-${n}`)]));
const accent = v("appearance-accent-rgb");
const strong = v("appearance-accent-strong-rgb");

module.exports = {
  darkMode: "class",
  content: ["./index.html", "./assets/old-home.html", "./assets/js/*.js"],
  theme: {
    extend: {
      colors: {
        brand: accent,
        red: { 200: accent, 300: accent, 400: accent, 500: strong, 600: strong, 900: strong, 950: strong },
        gray,
        darkbg: v("field"),
        cardbg: v("surface")
      },
      fontWeight: { bold: "600", extrabold: "600", black: "600" },
      borderRadius: { lg: "8px", xl: "8px", "2xl": "12px" }
    }
  }
};
