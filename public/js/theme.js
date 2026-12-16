(() => {
  const storageKey = 'kycshield-theme';
  const root = document.documentElement;

  try {
    const savedTheme = localStorage.getItem(storageKey);
    root.dataset.theme = savedTheme === 'light' ? 'light' : 'dark';
  } catch (_error) {
    root.dataset.theme = 'dark';
  }

  function connectToggle() {
    const button = document.querySelector('#theme-toggle');
    if (!button) return;
    const label = button.querySelector('.theme-toggle-label');
    const icon = button.querySelector('.theme-toggle-icon');

    const updateButton = () => {
      const isLight = root.dataset.theme === 'light';
      button.setAttribute('aria-pressed', String(isLight));
      button.setAttribute('aria-label', `Switch to ${isLight ? 'dark' : 'light'} mode`);
      if (label) label.textContent = isLight ? 'DARK' : 'LIGHT';
      if (icon) icon.textContent = isLight ? '☾' : '◐';
    };

    updateButton();
    button.addEventListener('click', () => {
      try {
        const nextTheme = root.dataset.theme === 'light' ? 'dark' : 'light';
        root.dataset.theme = nextTheme;
        localStorage.setItem(storageKey, nextTheme);
        updateButton();
      } catch (_error) {
        button.setAttribute('aria-label', 'Theme preference could not be saved');
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', connectToggle, { once: true });
  else connectToggle();
})();
