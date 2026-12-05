(() => {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const themeStorageKey = 'ury_theme_mode';
  const legacyThemeStorageKey = 'ury_kds_dark_mode';
  const moonIcon =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.4 15.5A8.4 8.4 0 0 1 8.5 3.6 8.5 8.5 0 1 0 20.4 15.5Z"/></svg>';
  const sunIcon =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>';
  let title = null;

  if (path === '/login') {
    title = 'Péricles Burger — Gestão';
    document.documentElement.classList.add('ury-branded-login');
    let darkMode = false;
    try {
      const storedTheme = localStorage.getItem(themeStorageKey);
      darkMode =
        storedTheme === null
          ? localStorage.getItem(legacyThemeStorageKey) === '1'
          : storedTheme === '1';
    } catch {
      darkMode = false;
    }
    applyLoginTheme(darkMode);
    const loginHeading = document.querySelector('.for-login .page-card-head h4');
    if (loginHeading) loginHeading.textContent = 'Acesso ao Péricles Burger';
    document.querySelectorAll('.page-card-head .app-logo').forEach((logo) => {
      logo.src = '/assets/ury/pos/logo-pericles-burger.png';
      logo.alt = 'Péricles Burger';
    });
    addLoginThemeToggle();
  } else if (path === '/pos' || path.startsWith('/pos/')) {
    title = 'Péricles Burger — PDV';
  } else if (path === '/ury' || path.startsWith('/ury/')) {
    title = 'Péricles Burger — Gestão';
  }

  if (!title) return;

  document.title = title;
  document.querySelectorAll('link[rel~="icon"]').forEach((icon) => icon.remove());

  const favicon = document.createElement('link');
  favicon.rel = 'icon';
  favicon.type = 'image/png';
  favicon.href = '/assets/ury/pos/logo-pericles-burger.png';
  document.head.appendChild(favicon);

  function applyLoginTheme(enabled) {
    document.documentElement.classList.toggle('dark', enabled);
    document.documentElement.style.colorScheme = enabled ? 'dark' : 'light';
  }

  function addLoginThemeToggle() {
    const pageCard = document.querySelector('.for-login .page-card');
    if (!pageCard || pageCard.querySelector('.ury-login-theme-toggle')) return;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ury-login-theme-toggle';
    button.addEventListener('click', () => {
      const enabled = !document.documentElement.classList.contains('dark');
      applyLoginTheme(enabled);
      button.setAttribute('aria-pressed', String(enabled));
      button.setAttribute(
        'aria-label',
        enabled ? 'Ativar modo claro' : 'Ativar modo escuro',
      );
      button.title = enabled ? 'Ativar modo claro' : 'Ativar modo escuro';
      button.innerHTML = enabled ? sunIcon : moonIcon;
      try {
        const storedValue = enabled ? '1' : '0';
        localStorage.setItem(themeStorageKey, storedValue);
        localStorage.setItem(legacyThemeStorageKey, storedValue);
      } catch {
        // The current page still changes theme when persistent storage is unavailable.
      }
    });

    const enabled = document.documentElement.classList.contains('dark');
    button.setAttribute('aria-pressed', String(enabled));
    button.setAttribute('aria-label', enabled ? 'Ativar modo claro' : 'Ativar modo escuro');
    button.title = enabled ? 'Ativar modo claro' : 'Ativar modo escuro';
    button.innerHTML = enabled ? sunIcon : moonIcon;
    pageCard.prepend(button);
  }

})();
