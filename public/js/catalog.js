// Каталог навыков: поиск, фильтры и карточки специалистов.
(function () {
  'use strict';

  const SS = window.SkillShare;
  const { h, avatar } = SS;

  const searchForm = document.getElementById('search-form');
  const searchInput = document.getElementById('search-input');
  const usersGrid = document.getElementById('users-grid');
  const resultsMeta = document.getElementById('results-meta');
  const emptyState = document.getElementById('catalog-empty');
  const emptyTitle = emptyState.querySelector('strong');
  const emptyText = document.getElementById('catalog-empty-text');
  const filters = document.querySelector('.filters');
  const resetButtons = [document.getElementById('filters-reset'), document.getElementById('empty-reset')];

  function createCheckbox(group, name, value, checked) {
    const input = h('input', { type: 'checkbox', name, value });
    if (checked) input.checked = true;
    return h('label', { class: 'check' }, input, ' ' + value);
  }

  function buildFilters() {
    const params = new URLSearchParams(window.location.search);
    const groups = [
      ['direction-filters', 'direction', SS.DIRECTIONS],
      ['level-filters', 'level', SS.LEVELS],
      ['position-filters', 'position', SS.POSITIONS],
      ['language-filters', 'language', SS.LANGUAGES],
    ];
    groups.forEach(([containerId, name, values]) => {
      const container = document.getElementById(containerId);
      if (!container) return;
      const selected = params.getAll(name);
      container.replaceChildren(
        ...values.map((value) => createCheckbox(container, name, value, selected.includes(value)))
      );
    });
    searchInput.value = params.get('q') || '';
  }

  let requestNumber = 0;

  function selectedValues(name) {
    return Array.from(document.querySelectorAll(`input[name="${name}"]:checked`)).map((input) => input.value);
  }

  function syncUrl(query) {
    const params = new URLSearchParams();
    if (query.q) params.set('q', query.q);
    ['direction', 'level', 'position', 'language'].forEach((name) => {
      query[name].forEach((value) => params.append(name, value));
    });
    const suffix = params.toString();
    window.history.replaceState(null, '', 'catalog.html' + (suffix ? '?' + suffix : ''));
  }

  function contact(userId) {
    const target = 'messages.html?with=' + encodeURIComponent(userId);
    if (!SS.currentUser) {
      SS.redirectToAuth(target);
      return;
    }
    window.location.href = target;
  }

  function renderUser(user) {
    const chips = user.skills.slice(0, 4).map((skill) => h('span', { class: 'chip' }, skill));
    if (user.skills.length > 4) {
      chips.push(h('span', { class: 'chip' }, '+' + (user.skills.length - 4)));
    }
    if (!chips.length) chips.push(h('span', { class: 'chip' }, 'Навыки не указаны'));

    const action = user.isSelf
      ? h('a', { class: 'btn btn-outline btn-block', href: 'profile.html' }, 'Мой профиль')
      : h(
          'button',
          { class: 'btn btn-primary btn-block', type: 'button', onclick: () => contact(user.id) },
          'Связаться'
        );

    const role = [user.position || user.title, user.direction, user.level].filter(Boolean).join(' · ');

    return h(
      'article',
      { class: 'panel user-card' },
      h(
        'div',
        { class: 'user-card-head' },
        avatar(user.name, 'avatar-lg', user.avatar),
        h(
          'div',
          null,
          h('h3', null, h('a', { href: 'profile.html?id=' + encodeURIComponent(user.id) }, user.name)),
          h('p', { class: 'user-role' }, role)
        )
      ),
      user.program ? h('p', { class: 'user-program' }, `Языки программирования: ${user.program}`) : null,
      h('div', { class: 'chips' }, chips),
      h('div', { class: 'user-card-actions' }, action)
    );
  }

  function renderUsers(users, total) {
    usersGrid.replaceChildren(...users.map(renderUser));
    emptyState.hidden = total > 0;
    usersGrid.hidden = total === 0;

    if (!total) {
      emptyTitle.textContent = 'Ничего не найдено';
      emptyText.textContent = 'Попробуйте изменить запрос или снять часть фильтров.';
      resultsMeta.textContent = 'Специалисты не найдены.';
    } else {
      resultsMeta.textContent = `Найдено: ${total} ${SS.plural(total, 'специалист', 'специалиста', 'специалистов')}`;
    }
  }

  async function loadUsers() {
    const current = ++requestNumber;
    const q = searchInput.value.trim();
    const query = {
      q,
      direction: selectedValues('direction'),
      level: selectedValues('level'),
      position: selectedValues('position'),
      language: selectedValues('language'),
    };

    syncUrl(query);
    resultsMeta.textContent = 'Загружаем…';
    usersGrid.setAttribute('aria-busy', 'true');

    const search = new URLSearchParams();
    if (q) search.set('q', q);
    ['direction', 'level', 'position', 'language'].forEach((name) => {
      if (query[name].length) search.set(name, query[name].join(','));
    });

    try {
      const data = await SS.request('/users' + (search.toString() ? '?' + search.toString() : ''));
      if (current !== requestNumber) return;
      renderUsers(data.users, data.total);
    } catch (error) {
      if (current !== requestNumber) return;
      usersGrid.replaceChildren();
      usersGrid.hidden = true;
      emptyState.hidden = false;
      emptyTitle.textContent = 'Не удалось загрузить каталог';
      emptyText.textContent = error.message;
      resultsMeta.textContent = '';
    } finally {
      if (current === requestNumber) usersGrid.setAttribute('aria-busy', 'false');
    }
  }

  function resetAll() {
    document.querySelectorAll('.filters input[type="checkbox"]').forEach((input) => {
      input.checked = false;
    });
    searchInput.value = '';
    loadUsers();
  }

  searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    loadUsers();
  });

  if (filters) {
    filters.addEventListener('change', (event) => {
      if (event.target.matches('input[type="checkbox"]')) loadUsers();
    });
  }

  resetButtons.forEach((button) => {
    if (button) button.addEventListener('click', resetAll);
  });

  buildFilters();
  SS.authReady.then(() => loadUsers());
})();
