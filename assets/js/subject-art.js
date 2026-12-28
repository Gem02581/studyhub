// The picture of each subject. Subjects without their own share the closest one.
window.subjectPicture = (() => {
  const of = { kruzitko: "MAT", koule: "FYZ", civka: "ETR ZAE ELE", kabely: "TPS PCT PST", mince: "EKO EKOC EIU", klavesnice: "PRG", disk: "PVY OPS IKT", tablet: "PGM GNS", zamek: "KSB", merak: "EMD", pajka: "PRA", sluchatka: "ANJ AJ", pero: "CJL CJA CJ", vahy: "OBN", bota: "TEV", banka: "CHK", hodiny: "DEJ", meritko: "TED STR", cip: "CIT MPS MTE MPR ELT AES", motor: "ESP SIZ ENE", ventilator: "TEP TVY", tuzky: "TEA" };
  const by = {}; for (const [name, codes] of Object.entries(of)) for (const code of codes.split(" ")) by[code] = name;
  // cut: only the object, without a background, for light surfaces.
  return (code, cut) => `/assets/img/predmety/${cut ? "vyrez/" : ""}${by[String(code).toUpperCase()] || "tuzky"}.webp`;
})();

// The code and the picture of the lesson or subject on screen; the shared scripts call this in place of the letters.
window.drawLetters = (id, text) => {
  if (!["home", "subject"].includes(activeAppView)) return;
  document.querySelectorAll("[data-code]").forEach(el => { el.textContent = text; });
  document.querySelectorAll("[data-thing]").forEach(img => {
    const src = window.subjectPicture(text, "cut" in img.dataset); if (img.getAttribute("src") === src) return;
    img.src = src; if (!matchMedia("(prefers-reduced-motion: reduce)").matches) img.decode().then(() => img.animate([{ opacity: 0, scale: .82, rotate: "-7deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], { duration: 1000, easing: "cubic-bezier(.16, 1, .3, 1)" }), () => {});
  });
};

document.addEventListener("DOMContentLoaded", () => {
  // Subjects in the menu carry their picture too.
  const menu = document.getElementById("appSubjectMenu"), dress = () => menu.querySelectorAll("[data-subject-code]").forEach((el, i) => { el.style.setProperty("--pic", `url(${window.subjectPicture(el.dataset.subjectCode)})`); el.style.setProperty("--cut", `url(${window.subjectPicture(el.dataset.subjectCode, true)})`); el.style.setProperty("--i", i); });
  new MutationObserver(dress).observe(menu, { childList: true }); dress();
  // Headlines are as big as their longest word allows (version 7).
  for (const id of ["homeHeading", "subjectViewHeading"]) {
    const el = document.getElementById(id), fit = () => el.style.setProperty("--word", Math.max(4, ...(el.children.length ? [...el.children].filter(c => !c.hidden && !c.classList.contains("hidden")).map(c => c.textContent).join(" ") : el.textContent).trim().split(/\s+/).map(w => w.length)));
    new MutationObserver(fit).observe(el, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["hidden", "class"] }); fit();
  }
});
