const ThemeControl = (() => {
  const THEME_STORAGE_KEY = "crypto-dashboard-theme";
  const themeSelect = document.querySelector("#themeSelect");

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;

    if (themeSelect) {
      themeSelect.value = theme;
    }
  }

  function loadTheme() {
    return localStorage.getItem(THEME_STORAGE_KEY) || "light";
  }

  function saveTheme(theme) {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }

  applyTheme(loadTheme());

  themeSelect?.addEventListener("change", (event) => {
    applyTheme(event.target.value);
    saveTheme(event.target.value);
  });

  return {
    applyTheme,
  };
})();
