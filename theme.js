// Applies persisted theme before first paint (CSP-safe external script; default dark obsidian-oxblood).
(function () {
  try {
    var saved = localStorage.getItem("cadence-theme");
    var theme = saved === "light" || saved === "dark" ? saved : "dark";
    document.documentElement.setAttribute("data-theme", theme);
  } catch {
    document.documentElement.setAttribute("data-theme", "dark");
  }
})();
