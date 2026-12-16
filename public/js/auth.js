// Вход и регистрация.
(function () {
  'use strict';

  const SS = window.SkillShare;
  const { h } = SS;

  const tabs = Array.from(document.querySelectorAll('.tab[data-mode]'));
  // Вкладок в разметке больше нет: переключение идёт по ссылкам data-switch.
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const loginError = document.getElementById('login-error');
  const registerError = document.getElementById('register-error');
  const loginSubmit = document.getElementById('login-submit');
  const registerSubmit = document.getElementById('register-submit');

  const directionSelect = document.getElementById('register-direction');
  const levelSelect = document.getElementById('register-level');
  const positionSelect = document.getElementById('register-position');
  const programSelect = document.getElementById('register-program');
  SS.DIRECTIONS.forEach((value) => directionSelect.append(h('option', { value }, value)));
  SS.LEVELS.forEach((value) => levelSelect.append(h('option', { value }, value)));
  SS.POSITIONS.forEach((value) => positionSelect.append(h('option', { value }, value)));
  SS.LANGUAGES.forEach((value) => programSelect.append(h('option', { value }, value)));

  function setMode(mode) {
    const isLogin = mode === 'login';
    loginForm.hidden = !isLogin;
    registerForm.hidden = isLogin;
    loginError.hidden = true;
    registerError.hidden = true;
    tabs.forEach((tab) => {
      const active = tab.dataset.mode === mode;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    });
  }

  function redirectAfterAuth() {
    window.location.href = SS.safeNext() || 'profile.html';
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => setMode(tab.dataset.mode));
  });

  document.querySelectorAll('[data-switch]').forEach((button) => {
    button.addEventListener('click', () => {
      setMode(button.dataset.switch);
      if (button.dataset.switch === 'register') document.getElementById('register-name').focus();
      else document.getElementById('login-email').focus();
    });
  });

  const requestedMode = new URLSearchParams(window.location.search).get('mode');
  if (requestedMode === 'register') setMode('register');

  SS.authReady.then((user) => {
    if (user) redirectAfterAuth();
  });

  loginForm.addEventListener('submit', (event) => {
    event.preventDefault();
    loginError.hidden = true;
    if (!loginForm.checkValidity()) {
      loginForm.reportValidity();
      return;
    }

    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    SS.busy(loginSubmit, 'Входим…', async () => {
      try {
        const data = await SS.request('/auth/login', {
          method: 'POST',
          body: { email, password },
        });
        SS.currentUser = data.user;
        redirectAfterAuth();
      } catch (error) {
        SS.showError(loginError, error);
      }
    });
  });

  registerForm.addEventListener('submit', (event) => {
    event.preventDefault();
    registerError.hidden = true;
    if (!registerForm.checkValidity()) {
      registerForm.reportValidity();
      return;
    }

    const body = {
      name: document.getElementById('register-name').value.trim(),
      email: document.getElementById('register-email').value.trim(),
      password: document.getElementById('register-password').value,
      direction: directionSelect.value,
      level: levelSelect.value,
      position: positionSelect.value,
      program: programSelect.value,
      skills: document.getElementById('register-skills').value,
      about: document.getElementById('register-about').value.trim(),
    };

    SS.busy(registerSubmit, 'Создаём аккаунт…', async () => {
      try {
        const data = await SS.request('/auth/register', { method: 'POST', body });
        SS.currentUser = data.user;
        redirectAfterAuth();
      } catch (error) {
        SS.showError(registerError, error);
      }
    });
  });
})();
