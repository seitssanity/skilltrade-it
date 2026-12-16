// Общая шапка: активный пункт меню, мобильное меню и состояние входа.
(function () {
  'use strict';

  const SS = window.SkillShare;
  const page = document.body.dataset.page || '';
  const nav = document.getElementById('main-nav');
  const toggle = document.getElementById('nav-toggle');
  const authButton = document.getElementById('auth-action');
  const navAuth = document.getElementById('nav-auth');
  const registerLink = document.getElementById('auth-register');

  if (page === 'auth' && navAuth) navAuth.hidden = true;

  document.querySelectorAll('.main-nav a[data-nav]').forEach((link) => {
    if (link.dataset.nav === page) {
      link.classList.add('is-active');
      link.setAttribute('aria-current', 'page');
    }
  });

  function closeMenu() {
    if (!nav || !toggle) return;
    nav.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Открыть меню');
  }

  if (nav && toggle) {
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    });

    nav.addEventListener('click', (event) => {
      if (event.target.closest('a')) closeMenu();
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeMenu();
    });
  }

  async function logout() {
    if (!authButton) return;
    authButton.disabled = true;
    try {
      await SS.request('/auth/logout', { method: 'POST' });
      SS.currentUser = null;
      window.location.href = 'index.html';
    } catch (error) {
      authButton.disabled = false;
      SS.toast(error.message, 'error');
    }
  }

  SS.authReady = (async () => {
    let user = null;
    try {
      const data = await SS.request('/auth/me');
      user = data.user || null;
    } catch (error) {
      user = null;
    }
    SS.currentUser = user;

    if (authButton) {
      if (registerLink) registerLink.hidden = Boolean(user);
      if (user) {
        authButton.textContent = 'Выйти';
        authButton.title = 'Выйти из аккаунта';
        authButton.setAttribute('aria-label', 'Выйти из аккаунта');
      } else {
        authButton.textContent = 'Войти';
        authButton.title = 'Войти или зарегистрироваться';
        authButton.setAttribute('aria-label', 'Войти или зарегистрироваться');
      }
      authButton.addEventListener('click', () => {
        if (SS.currentUser) {
          logout();
          return;
        }
        if (page === 'auth') {
          const email = document.getElementById('login-email');
          if (email) email.focus();
          return;
        }
        window.location.href = 'auth.html';
      });
    }

    return user;
  })();
})();
