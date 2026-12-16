// Общие помощники клиента: запросы к API, безопасное создание DOM, форматирование дат.
(function () {
  'use strict';

  const DIRECTIONS = [
    'Разработка', 'Мобильная разработка', 'Данные', 'Искусственный интеллект',
    'DevOps', 'Дизайн', 'Тестирование', 'Безопасность', 'Продукт', 'Аналитика',
    'Другое',
  ];
  const LEVELS = ['Начинающий', 'Средний', 'Продвинутый'];
  const POSITIONS = [
    'Backend-разработчик', 'Frontend-разработчик', 'Fullstack-разработчик',
    'Python-разработчик', 'Java-разработчик', 'Мобильный разработчик',
    'DevOps-инженер', 'QA-инженер', 'Инженер по безопасности',
    'Аналитик данных', 'Data Scientist', 'ML-инженер', 'Системный аналитик',
    'Продуктовый дизайнер', 'UX/UI-дизайнер', 'Продакт-менеджер',
    'Проектный менеджер', 'Тимлид', 'Технический писатель',
    'Студент / начинающий специалист', 'Другое',
  ];
  const PROGRAMS = [
    'Python-разработка', 'Frontend-разработка', 'Backend-разработка',
    'Fullstack-разработка', 'Мобильная разработка', 'Data Science',
    'Аналитика данных', 'DevOps', 'QA-тестирование', 'UX/UI-дизайн',
    'Кибербезопасность', 'Искусственный интеллект', 'Продукт-менеджмент',
    'Системный анализ', 'Основы программирования', 'Другое',
  ];
  const LANGUAGES = [
    'JavaScript', 'TypeScript', 'Python', 'Java', 'C#', 'C++', 'Go', 'Rust',
    'PHP', 'Ruby', 'Kotlin', 'Swift', 'SQL', '1С', 'Другое',
  ];

  const ICONS = {
    exchange: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h15"/><path d="M15 4l4 4-4 4"/><path d="M20 16H5"/><path d="M9 12l-4 4 4 4"/></svg>',
    catalog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    community: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c.5-3.4 2.8-5.5 6-5.5s5.5 2.1 6 5.5"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14.6c2.6.1 4.4 1.8 4.9 4.4"/></svg>',
    growth: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18l6-6 4 4 6-9"/><path d="M15 7h5v5"/></svg>',
    comment: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4V5z"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-9.6A3.9 3.9 0 0 1 12 7.7a3.9 3.9 0 0 1 7 2.7C19 15.6 12 20 12 20z"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16v-5a6 6 0 1 1 12 0v5l2 2H4l2-2z"/><path d="M10 21h4"/></svg>',
    message: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4V5z"/><path d="M8 9h8M8 12.5h5"/></svg>',
    team: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="8" r="3"/><path d="M4 20c.4-3.2 2.6-5.2 6-5.2s5.6 2 6 5.2"/><path d="M18 8v6M15 11h6"/></svg>',
    publication: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l4 4v14H6V3z"/><path d="M15 3v4h4"/><path d="M9 12h7M9 16h7"/></svg>',
    group: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3"/><path d="M3 20c.5-3.4 2.8-5.5 6-5.5s5.5 2.1 6 5.5"/><circle cx="17" cy="9" r="2.3"/><path d="M16 14.6c2.5.1 4.3 1.8 4.8 4.4"/></svg>',
    like: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10v10H4V10h3z"/><path d="M7 11l3-6c1.6 0 2.6 1 2.4 2.7L12 10h5.2c1.3 0 2.2 1.2 1.9 2.5l-1.4 5.7c-.3 1.1-1.2 1.8-2.3 1.8H7"/></svg>',
    welcome: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.4 5.2L20 9l-4 3.8 1 5.7-5-2.8-5 2.8 1-5.7L4 9l5.6-.8L12 3z"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="16" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
  };

  async function request(path, options) {
    const opts = options || {};
    const init = {
      method: opts.method || 'GET',
      credentials: 'same-origin',
      headers: {},
    };
    if (opts.body !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(opts.body);
    }

    if (window.SkillShareLocalApi) {
      return window.SkillShareLocalApi.request(path, opts);
    }

    let response;
    try {
      response = await fetch('/api' + path, init);
    } catch (networkError) {
      const error = new Error('Не удалось связаться с сервером. Проверьте, что сайт запущен.');
      error.status = 0;
      throw error;
    }

    let data = null;
    const raw = await response.text();
    if (raw) {
      try {
        data = JSON.parse(raw);
      } catch (parseError) {
        data = null;
      }
    }

    if (!response.ok) {
      const error = new Error((data && data.error) || 'Произошла ошибка. Попробуйте ещё раз.');
      error.status = response.status;
      throw error;
    }
    return data;
  }

  function append(parent, child) {
    if (child === null || child === undefined || child === false || child === true) return;
    if (Array.isArray(child)) {
      child.forEach((item) => append(parent, item));
      return;
    }
    if (child instanceof Node) {
      parent.appendChild(child);
      return;
    }
    parent.appendChild(document.createTextNode(String(child)));
  }

  // h('div', { class: 'x', onclick: fn }, 'текст', h('span', null, 'ещё'))
  // Пользовательский текст всегда попадает в textContent, поэтому разметка безопасна.
  function h(tag, props, ...children) {
    const node = document.createElement(tag);
    if (props) {
      for (const [key, value] of Object.entries(props)) {
        if (value === null || value === undefined || value === false) continue;
        if (key === 'class') {
          node.className = value;
        } else if (key === 'dataset') {
          Object.assign(node.dataset, value);
        } else if (key === 'style' && typeof value === 'object') {
          for (const [prop, val] of Object.entries(value)) {
            if (prop.startsWith('--')) node.style.setProperty(prop, val);
            else node.style[prop] = val;
          }
        } else if (key.startsWith('on') && typeof value === 'function') {
          node.addEventListener(key.slice(2).toLowerCase(), value);
        } else if (key === 'value') {
          node.value = value;
        } else if (value === true) {
          node.setAttribute(key, '');
        } else {
          node.setAttribute(key, String(value));
        }
      }
    }
    children.forEach((child) => append(node, child));
    return node;
  }

  function icon(name) {
    const span = document.createElement('span');
    span.className = 'icon';
    span.setAttribute('aria-hidden', 'true');
    span.innerHTML = ICONS[name] || ICONS.info;
    return span;
  }

  function hueFor(value) {
    const text = String(value || '');
    let hash = 0;
    for (let i = 0; i < text.length; i += 1) {
      hash = (hash * 31 + text.charCodeAt(i)) % 100000;
    }
    return hash % 360;
  }

  function initials(name) {
    const words = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return '?';
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[1][0]).toUpperCase();
  }

  function avatar(name, extraClass, photoUrl) {
    const node = document.createElement('span');
    node.className = 'avatar' + (extraClass ? ' ' + extraClass : '') + (photoUrl ? ' has-photo' : '');
    node.style.setProperty('--hue', String(hueFor(name)));
    if (typeof photoUrl === 'string' && /^(?:\/uploads\/[\w.-]+|data:image\/[a-z0-9.+-]+;base64,)/i.test(photoUrl)) {
      const img = document.createElement('img');
      img.className = 'avatar-img';
      img.src = photoUrl;
      img.alt = '';
      img.loading = 'lazy';
      node.appendChild(img);
    } else {
      node.textContent = initials(name);
    }
    node.setAttribute('aria-hidden', 'true');
    return node;
  }

  function parseList(value) {
    const seen = new Set();
    const result = [];
    String(value || '').split(/[,\n;]+/).forEach((raw) => {
      const item = raw.replace(/\s+/g, ' ').trim();
      if (!item) return;
      const key = item.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      result.push(item);
    });
    return result;
  }

  function plural(number, one, few, many) {
    const n10 = Math.abs(number) % 10;
    const n100 = Math.abs(number) % 100;
    if (n10 === 1 && n100 !== 11) return one;
    if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return few;
    return many;
  }

  function timeAgo(iso) {
    const diff = Date.now() - new Date(iso).getTime();
    const minutes = Math.max(0, Math.floor(diff / 60000));
    if (minutes < 1) return 'только что';
    if (minutes < 60) return `${minutes} ${plural(minutes, 'минуту', 'минуты', 'минут')} назад`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} ${plural(hours, 'час', 'часа', 'часов')} назад`;
    const days = Math.floor(hours / 24);
    if (days === 1) return 'вчера';
    if (days < 7) return `${days} ${plural(days, 'день', 'дня', 'дней')} назад`;
    return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
  }

  function isSameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  function formatMessageTime(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const now = new Date();
    const time = date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    if (isSameDay(date, now)) return time;
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    if (isSameDay(date, yesterday)) return `вчера, ${time}`;
    return `${date.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })}, ${time}`;
  }

  function formatShortDate(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function formatMeetingDate(dateString) {
    const date = new Date(`${dateString}T00:00:00`);
    if (Number.isNaN(date.getTime())) return dateString;
    return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  let toastTimer = null;
  function toast(message, kind) {
    let node = document.getElementById('app-toast');
    if (!node) {
      node = document.createElement('div');
      node.id = 'app-toast';
      node.className = 'toast';
      node.setAttribute('role', 'status');
      node.setAttribute('aria-live', 'polite');
      document.body.appendChild(node);
    }
    node.textContent = message;
    node.className = 'toast' + (kind ? ' is-' + kind : '');
    node.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      node.hidden = true;
    }, 3800);
  }

  async function busy(button, busyLabel, task) {
    const original = button.textContent;
    button.disabled = true;
    if (busyLabel) button.textContent = busyLabel;
    try {
      return await task();
    } finally {
      button.disabled = false;
      if (busyLabel) button.textContent = original;
    }
  }

  function redirectToAuth(next) {
    const target = next || (window.location.pathname + window.location.search);
    window.location.href = 'auth.html?next=' + encodeURIComponent(target);
  }

  function safeNext() {
    const value = new URLSearchParams(window.location.search).get('next') || '';
    if (value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\')) return value;
    return '';
  }

  function showError(node, error) {
    if (!node) return;
    node.textContent = error && error.message ? error.message : 'Произошла ошибка. Попробуйте ещё раз.';
    node.hidden = false;
  }

  function readFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Не удалось прочитать файл.'));
      reader.readAsDataURL(file);
    });
  }

  window.SkillShare = {
    DIRECTIONS,
    LEVELS,
    POSITIONS,
    PROGRAMS,
    LANGUAGES,
    readFile,
    request,
    h,
    icon,
    avatar,
    hueFor,
    initials,
    parseList,
    plural,
    timeAgo,
    formatMessageTime,
    formatShortDate,
    formatMeetingDate,
    toast,
    busy,
    redirectToAuth,
    safeNext,
    showError,
    currentUser: null,
    authReady: Promise.resolve(null),
  };
})();
