// Локальный API для статической версии сайта (GitHub Pages).
// Данные хранятся в браузере пользователя (IndexedDB), сервер не нужен.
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
  const POPULAR_LANGUAGES = [
    'JavaScript', 'TypeScript', 'Python', 'Java', 'C#', 'C++', 'Go', 'Rust',
    'PHP', 'Ruby', 'Kotlin', 'Swift', 'SQL', '1С',
  ];
  const LANGUAGES = [...POPULAR_LANGUAGES, 'Другое'];

  const DB_NAME = 'skilltrade-it';
  const STORE_NAME = 'kv';
  const DB_KEY = 'db';
  const SESSION_KEY = 'skilltrade_session_v1';
  const DEMO_PASSWORD = 'demo12345';

  const MEDIA_RULES = {
    'image/jpeg': { type: 'image', maxBytes: 8 * 1024 * 1024 },
    'image/png': { type: 'image', maxBytes: 8 * 1024 * 1024 },
    'image/webp': { type: 'image', maxBytes: 8 * 1024 * 1024 },
    'image/gif': { type: 'image', maxBytes: 8 * 1024 * 1024 },
    'video/mp4': { type: 'video', maxBytes: 40 * 1024 * 1024 },
    'video/webm': { type: 'video', maxBytes: 40 * 1024 * 1024 },
    'video/quicktime': { type: 'video', maxBytes: 40 * 1024 * 1024 },
    'video/ogg': { type: 'video', maxBytes: 40 * 1024 * 1024 },
  };

  let data = null;
  let loadingPromise = null;
  let idbPromise = null;

  function httpError(status, message) {
    const error = new Error(message);
    error.status = status;
    return error;
  }

  function str(value) {
    return typeof value === 'string' ? value.trim() : '';
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function normalizeList(value, options) {
    const opts = options || {};
    const maxItems = opts.maxItems || 12;
    const maxLen = opts.maxLen || 30;
    const source = Array.isArray(value) ? value : String(value || '').split(/[,\n;]+/);
    const result = [];
    const seen = new Set();
    for (const raw of source) {
      const item = String(raw || '').replace(/\s+/g, ' ').trim();
      if (!item) continue;
      const key = item.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(item.slice(0, maxLen));
      if (result.length >= maxItems) break;
    }
    return result;
  }

  function hashPassword(password, salt) {
    const source = password + '|' + salt;
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let i = 0; i < source.length; i += 1) {
      const code = source.charCodeAt(i);
      h1 = Math.imul(h1 ^ code, 2654435761);
      h2 = Math.imul(h2 ^ code, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h1 >>> 0).toString(16) + (h2 >>> 0).toString(16);
  }

  // --- Хранилище ---

  function openIdb() {
    if (!idbPromise) {
      idbPromise = new Promise((resolve, reject) => {
        if (!('indexedDB' in window)) {
          reject(new Error('IndexedDB недоступен'));
          return;
        }
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => {
          request.result.createObjectStore(STORE_NAME);
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error('Ошибка IndexedDB'));
      });
    }
    return idbPromise;
  }

  async function readStored() {
    try {
      const db = await openIdb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const request = tx.objectStore(STORE_NAME).get(DB_KEY);
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(request.error);
      });
    } catch (error) {
      try {
        const raw = localStorage.getItem(DB_NAME);
        return raw ? JSON.parse(raw) : null;
      } catch (fallbackError) {
        return null;
      }
    }
  }

  async function writeStored(value) {
    try {
      const db = await openIdb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(value, DB_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('Ошибка записи'));
        tx.onabort = () => reject(tx.error || new Error('Ошибка записи'));
      });
      return;
    } catch (error) {
      try {
        localStorage.setItem(DB_NAME, JSON.stringify(value));
        return;
      } catch (fallbackError) {
        throw httpError(413, 'В браузере закончилось место для сохранения данных. Удалите часть файлов или очистите данные сайта.');
      }
    }
  }

  async function persist() {
    try {
      await writeStored(data);
    } catch (error) {
      data = await readStored();
      throw error;
    }
  }

  async function ensureLoaded() {
    if (data) return;
    if (!loadingPromise) {
      loadingPromise = (async () => {
        let stored = await readStored();
        if (!stored || !Array.isArray(stored.users)) {
          stored = createSeedData();
          data = stored;
          await writeStored(data);
        } else {
          data = stored;
        }
      })().catch((error) => {
        loadingPromise = null;
        throw error;
      });
    }
    await loadingPromise;
  }

  function nextId(prefix) {
    data.meta = data.meta || {};
    data.meta.seq = (data.meta.seq || 1000) + 1;
    return prefix + data.meta.seq;
  }

  function getSessionUserId() {
    try {
      return localStorage.getItem(SESSION_KEY) || '';
    } catch (error) {
      return (data.meta && data.meta.sessionUserId) || '';
    }
  }

  function setSessionUserId(userId) {
    try {
      if (userId) localStorage.setItem(SESSION_KEY, userId);
      else localStorage.removeItem(SESSION_KEY);
    } catch (error) {
      data.meta.sessionUserId = userId || '';
    }
  }

  function currentUser() {
    const id = getSessionUserId();
    if (!id) return null;
    return data.users.find((user) => user.id === id) || null;
  }

  function requireUser() {
    const user = currentUser();
    if (!user) throw httpError(401, 'Войдите в аккаунт, чтобы продолжить.');
    return user;
  }

  // --- Демо-данные ---

  function createSeedData() {
    const now = Date.now();
    const hoursAgo = (hours) => new Date(now - hours * 60 * 60 * 1000).toISOString();
    const makeUser = (id, name, email, fields, createdHours) => {
      const salt = id + 'salt';
      return {
        id,
        name,
        email,
        passwordSalt: salt,
        passwordHash: hashPassword(DEMO_PASSWORD, salt),
        direction: fields.direction,
        level: fields.level,
        position: fields.position,
        title: fields.position,
        program: fields.program,
        about: fields.about,
        skills: fields.skills,
        interests: fields.interests,
        portfolio: fields.portfolio || [],
        avatar: null,
        createdAt: hoursAgo(createdHours),
      };
    };

    const users = [
      makeUser('u1001', 'Анна Смирнова', 'anna@example.com', {
        direction: 'Разработка',
        level: 'Средний',
        position: 'Frontend-разработчик',
        program: 'JavaScript',
        about: 'Собираю интерфейсы на React, люблю дизайн-системы и понятные компоненты. Готова делиться опытом и разбирать чужие проекты.',
        skills: ['JavaScript', 'TypeScript', 'React', 'CSS', 'Git'],
        interests: ['Frontend', 'Дизайн-системы', 'Менторство'],
        portfolio: [
          {
            id: 'pr4001',
            title: 'Панель аналитики для учебного проекта',
            description: 'Дашборд с графиками, фильтрами и тёмной темой. Данные приходят через REST API, состояние собрано на React.',
            stack: ['React', 'TypeScript', 'Chart.js'],
            media: null,
            createdAt: hoursAgo(72),
          },
          {
            id: 'pr4002',
            title: 'Лендинг для IT-курса',
            description: 'Адаптивная страница с формой заявки и анимацией появления блоков. Проверена на телефоне и планшете.',
            stack: ['HTML', 'CSS', 'JavaScript'],
            media: null,
            createdAt: hoursAgo(120),
          },
        ],
      }, 240),
      makeUser('u1002', 'Марат Ким', 'marat@example.com', {
        direction: 'Данные',
        level: 'Продвинутый',
        position: 'Python-разработчик',
        program: 'Python',
        about: 'Работаю с данными и backend-сервисами на Python. Люблю SQL, чистые пайплайны и понятные отчёты.',
        skills: ['Python', 'SQL', 'Pandas', 'FastAPI', 'Docker'],
        interests: ['Аналитика данных', 'Машинное обучение', 'Backend'],
        portfolio: [
          {
            id: 'pr4003',
            title: 'Сервис отчётов на FastAPI',
            description: 'API принимает CSV, считает метрики и возвращает готовый отчёт в JSON. Есть тесты и документация.',
            stack: ['Python', 'FastAPI', 'PostgreSQL'],
            media: null,
            createdAt: hoursAgo(96),
          },
        ],
      }, 210),
      makeUser('u1003', 'Динара Ахметова', 'dinara@example.com', {
        direction: 'Дизайн',
        level: 'Начинающий',
        position: 'UX/UI-дизайнер',
        program: 'Другое',
        about: 'Учусь продуктовому дизайну, делаю прототипы в Figma и провожу небольшие исследования. Ищу единомышленников для учебных проектов.',
        skills: ['Figma', 'UX-исследования', 'Прототипирование', 'Вёрстка'],
        interests: ['UX', 'Дизайн интерфейсов', 'Проекты'],
        portfolio: [
          {
            id: 'pr4004',
            title: 'Концепт мобильного приложения для учёбы',
            description: 'Исследование пользователей, сценарии, прототип и кликабельный макет в Figma для студентов и наставников.',
            stack: ['Figma', 'Miro'],
            media: null,
            createdAt: hoursAgo(48),
          },
        ],
      }, 150),
      makeUser('u1004', 'Алексей Волков', 'alexey@example.com', {
        direction: 'DevOps',
        level: 'Средний',
        position: 'DevOps-инженер',
        program: 'Python',
        about: 'Настраиваю CI/CD, контейнеры и мониторинг. Помогаю командам спокойно выкладывать обновления.',
        skills: ['Linux', 'Docker', 'Kubernetes', 'CI/CD', 'Git'],
        interests: ['DevOps', 'Автоматизация', 'Облака'],
        portfolio: [],
      }, 100),
    ];

    const posts = [
      {
        id: 'p3001',
        authorId: 'u1001',
        title: 'Как я собрал дизайн-систему на React за неделю',
        body: 'Начала с палитры и типографики, затем вынесла кнопки, поля и карточки в отдельные компоненты. Главный совет: не делайте всё сразу — начните с пяти самых частых элементов и постепенно добавляйте новые.',
        media: null,
        likes: ['u1002', 'u1003', 'u1004'],
        comments: [
          { id: 'cm3101', authorId: 'u1002', text: 'Отличный подход! Особенно про пять базовых элементов.', createdAt: hoursAgo(46) },
          { id: 'cm3102', authorId: 'u1003', text: 'Сохранила себе чек-лист, спасибо.', createdAt: hoursAgo(44) },
        ],
        createdAt: hoursAgo(48),
      },
      {
        id: 'p3002',
        authorId: 'u1002',
        title: 'SQL для анализа данных: 5 приёмов, которые экономят часы',
        body: 'Расскажу про оконные функции, CTE, агрегаты с фильтром, соединение с условием и аккуратную работу с датами. Примеры простые, их можно сразу повторить на учебной базе.',
        media: null,
        likes: ['u1001', 'u1004'],
        comments: [
          { id: 'cm3103', authorId: 'u1001', text: 'Оконные функции наконец стали понятны, спасибо!', createdAt: hoursAgo(22) },
        ],
        createdAt: hoursAgo(26),
      },
      {
        id: 'p3003',
        authorId: 'u1003',
        title: 'Чек-лист UX-исследования перед редизайном',
        body: 'Перед изменениями интерфейса важно понять, кто пользователи и где они спотыкаются. Мой список: пять коротких интервью, разбор пути пользователя, проверка текстов и быстрый прототип для проверки гипотез.',
        media: null,
        likes: ['u1001', 'u1002'],
        comments: [],
        createdAt: hoursAgo(10),
      },
      {
        id: 'p3004',
        authorId: 'u1004',
        title: 'CI/CD без боли: минимальный пайплайн для учебного проекта',
        body: 'Достаточно трёх шагов: проверка синтаксиса, тесты и сборка. Настройте запуск при каждом пуше в main — и ошибки будут находиться до того, как проект попадёт на сервер.',
        media: null,
        likes: ['u1002'],
        comments: [],
        createdAt: hoursAgo(5),
      },
    ];

    const conversationId = 'c5001';
    const conversations = [
      {
        id: conversationId,
        participantIds: ['u1001', 'u1002'],
        createdAt: hoursAgo(30),
        updatedAt: hoursAgo(4),
      },
    ];
    const messages = [
      {
        id: 'm6001',
        conversationId,
        senderId: 'u1002',
        type: 'text',
        text: 'Привет! Видел твой лендинг для IT-курса. Подскажи, как ты проверяла адаптивность?',
        createdAt: hoursAgo(30),
        readBy: ['u1002'],
      },
      {
        id: 'm6002',
        conversationId,
        senderId: 'u1001',
        type: 'text',
        text: 'Привет! Проверяла в инструментах разработчика на 375, 768 и 1280 пикселях, плюс на своём телефоне.',
        createdAt: hoursAgo(28),
        readBy: ['u1001'],
      },
      {
        id: 'm6003',
        conversationId,
        senderId: 'u1001',
        type: 'text',
        text: 'Если хочешь, можем созвониться и вместе разобрать пайплайн для твоего проекта.',
        createdAt: hoursAgo(4),
        readBy: ['u1001'],
      },
    ];

    return {
      meta: { seq: 6000, createdAt: nowIso() },
      users,
      conversations,
      messages,
      meetings: [],
      posts,
      notifications: [],
    };
  }

  // --- Пользователи ---

  function publicUser(user, self) {
    const result = {
      id: user.id,
      name: user.name,
      title: user.title,
      position: user.position || user.title || '',
      program: user.program || '',
      avatar: user.avatar || null,
      about: user.about,
      direction: user.direction,
      level: user.level,
      skills: user.skills,
      interests: user.interests,
      portfolio: user.portfolio || [],
      createdAt: user.createdAt,
    };
    if (self) result.email = user.email;
    return result;
  }

  function brief(user) {
    return user
      ? { id: user.id, name: user.name, title: user.position || user.title, avatar: user.avatar || null }
      : { id: '', name: 'Пользователь', title: '', avatar: null };
  }

  function findUser(id) {
    return data.users.find((user) => user.id === id) || null;
  }

  function escapeRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function hasWord(text, word) {
    const pattern = '(^|[^a-zа-я0-9+#])' + escapeRegExp(word.toLowerCase()) + '($|[^a-zа-я0-9+#])';
    return new RegExp(pattern, 'i').test(String(text).toLowerCase());
  }

  function listUsers(filters, viewerId) {
    const q = String(filters.q || '').trim().toLowerCase();
    const splitList = (value) => String(value || '').split(',').map((item) => item.trim()).filter(Boolean);
    const directions = splitList(filters.direction);
    const levels = splitList(filters.level);
    const positions = splitList(filters.position);
    const programs = splitList(filters.program);
    const languages = splitList(filters.language);

    const users = data.users.filter((user) => {
      if (directions.length && !directions.includes(user.direction)) return false;
      if (levels.length && !levels.includes(user.level)) return false;
      if (positions.length && !positions.includes(user.position || user.title)) return false;
      if (programs.length && !programs.includes(user.program)) return false;
      if (languages.length) {
        const text = [user.program || '', ...(user.skills || [])].join(' ');
        const known = POPULAR_LANGUAGES.some((lang) => hasWord(text, lang));
        const match = languages.some((lang) => (lang === 'Другое' ? !known : hasWord(text, lang)));
        if (!match) return false;
      }
      if (!q) return true;
      const haystack = [
        user.name, user.title, user.position, user.program, user.about,
        user.direction, user.level, ...(user.skills || []),
      ].join(' ').toLowerCase();
      return q.split(/\s+/).every((word) => haystack.includes(word));
    });

    return users.map((user) => ({
      ...publicUser(user, user.id === viewerId),
      isSelf: user.id === viewerId,
    }));
  }

  function getUser(id, viewerId) {
    const user = findUser(id);
    if (!user) throw httpError(404, 'Пользователь не найден.');
    return publicUser(user, user.id === viewerId);
  }

  function saveMedia(input, options) {
    if (input === undefined || input === null || input === '') return null;
    if (typeof input !== 'object' || Array.isArray(input)) {
      throw httpError(400, 'Некорректный файл.');
    }
    const only = options && options.only;
    const dataUrl = typeof input.dataUrl === 'string' ? input.dataUrl : '';
    const match = dataUrl.match(/^data:([a-z0-9.+/-]+);base64,([A-Za-z0-9+/=\s]+)$/i);
    if (!match) throw httpError(400, 'Некорректный формат файла.');
    const mime = match[1].toLowerCase();
    const rule = MEDIA_RULES[mime];
    if (!rule) {
      throw httpError(400, 'Можно загрузить фото (JPG, PNG, WebP, GIF) или видео (MP4, WebM, MOV).');
    }
    if (only && rule.type !== only) {
      if (only === 'image') throw httpError(400, 'Для фото подойдут JPG, PNG, WebP или GIF.');
      if (only === 'video') throw httpError(400, 'Для видео подойдут MP4, WebM или MOV.');
    }
    const size = Math.floor((match[2].replace(/\s+/g, '').length * 3) / 4);
    if (!size) throw httpError(400, 'Файл пустой.');
    if (size > rule.maxBytes) {
      const limitMb = Math.round(rule.maxBytes / (1024 * 1024));
      throw httpError(400, `Файл слишком большой. Максимум для этого типа: ${limitMb} МБ.`);
    }
    return { type: rule.type, url: dataUrl, mime, size };
  }

  function updateUser(user, input) {
    if (input.name !== undefined) {
      const name = str(input.name);
      if (name.length < 2 || name.length > 60) throw httpError(400, 'Укажите имя: от 2 до 60 символов.');
      user.name = name;
    }
    if (input.position !== undefined) {
      const position = str(input.position);
      if (!POSITIONS.includes(position)) throw httpError(400, 'Выберите должность из списка.');
      user.position = position;
      user.title = position;
    } else if (input.title !== undefined) {
      const title = str(input.title);
      if (title.length < 2 || title.length > 60) throw httpError(400, 'Укажите специализацию: от 2 до 60 символов.');
      user.title = title;
    }
    if (input.program !== undefined) {
      const program = str(input.program);
      if (!PROGRAMS.includes(program) && !LANGUAGES.includes(program)) {
        throw httpError(400, 'Выберите язык программирования из списка.');
      }
      user.program = program;
    }
    if (input.avatar !== undefined) {
      if (input.avatar === null || input.avatar === '') {
        user.avatar = null;
      } else {
        const saved = saveMedia(input.avatar, { only: 'image' });
        if (!saved) throw httpError(400, 'Некорректный файл фото.');
        user.avatar = saved.url;
      }
    }
    if (input.about !== undefined) {
      const about = str(input.about);
      if (about.length > 600) throw httpError(400, 'Текст о себе не должен превышать 600 символов.');
      user.about = about;
    }
    if (input.direction !== undefined) {
      const direction = str(input.direction);
      if (!DIRECTIONS.includes(direction)) throw httpError(400, 'Выберите направление IT.');
      user.direction = direction;
    }
    if (input.level !== undefined) {
      const level = str(input.level);
      if (!LEVELS.includes(level)) throw httpError(400, 'Выберите уровень подготовки.');
      user.level = level;
    }
    if (input.skills !== undefined) {
      const skills = normalizeList(input.skills, { maxItems: 12, maxLen: 30 });
      if (skills.length === 0) throw httpError(400, 'Добавьте хотя бы один навык.');
      user.skills = skills;
    }
    if (input.interests !== undefined) {
      user.interests = normalizeList(input.interests, { maxItems: 16, maxLen: 30 });
    }
    return publicUser(user, true);
  }

  function addPortfolio(user, input) {
    const title = str(input.title);
    const description = str(input.description);
    const stack = normalizeList(input.stack, { maxItems: 8, maxLen: 30 });
    const media = saveMedia(input.media);
    if (title.length < 2 || title.length > 100) throw httpError(400, 'Укажите название проекта: от 2 до 100 символов.');
    if (description.length < 5 || description.length > 500) throw httpError(400, 'Опишите проект: от 5 до 500 символов.');
    if (stack.length === 0) throw httpError(400, 'Добавьте хотя бы один инструмент или технологию.');
    if ((user.portfolio || []).length >= 12) throw httpError(400, 'В портфолио можно добавить не более 12 проектов.');
    user.portfolio = user.portfolio || [];
    user.portfolio.unshift({
      id: nextId('pr'),
      title,
      description,
      stack,
      media,
      createdAt: nowIso(),
    });
    return publicUser(user, true);
  }

  function removePortfolio(user, projectId) {
    const portfolio = user.portfolio || [];
    const index = portfolio.findIndex((project) => project.id === projectId);
    if (index === -1) throw httpError(404, 'Проект не найден.');
    portfolio.splice(index, 1);
    user.portfolio = portfolio;
    return publicUser(user, true);
  }

  // --- Уведомления ---

  function createNotification(input) {
    const notification = {
      id: nextId('n'),
      userId: input.userId,
      type: input.type || 'info',
      title: String(input.title || 'Уведомление').slice(0, 80),
      text: String(input.text || '').slice(0, 300),
      link: String(input.link || ''),
      read: false,
      createdAt: nowIso(),
    };
    data.notifications.push(notification);
    return notification;
  }

  function listNotifications(userId) {
    const notifications = data.notifications
      .filter((item) => item.userId === userId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return {
      notifications,
      unreadCount: notifications.filter((item) => !item.read).length,
    };
  }

  function markAllRead(userId) {
    for (const item of data.notifications) {
      if (item.userId === userId) item.read = true;
    }
  }

  // --- Публикации ---

  function mapComment(comment) {
    return {
      id: comment.id,
      text: comment.text,
      createdAt: comment.createdAt,
      author: brief(findUser(comment.authorId)),
    };
  }

  function mapPost(post, viewerId) {
    const media = post.media && typeof post.media.url === 'string' ? { type: post.media.type, url: post.media.url } : null;
    return {
      id: post.id,
      title: post.title,
      body: post.body,
      media,
      createdAt: post.createdAt,
      author: brief(findUser(post.authorId)),
      likeCount: (post.likes || []).length,
      likedByMe: viewerId ? (post.likes || []).includes(viewerId) : false,
      isMine: Boolean(viewerId && post.authorId === viewerId),
      comments: (post.comments || [])
        .slice()
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
        .map(mapComment),
    };
  }

  function listPosts(viewerId) {
    return data.posts
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((post) => mapPost(post, viewerId));
  }

  function findPostOrThrow(postId) {
    const post = data.posts.find((item) => item.id === postId);
    if (!post) throw httpError(404, 'Публикация не найдена.');
    return post;
  }

  function createPost(user, input) {
    const title = str(input.title);
    const body = str(input.body);
    if (title.length < 3 || title.length > 100) throw httpError(400, 'Заголовок должен содержать от 3 до 100 символов.');
    if (body.length < 10 || body.length > 1000) throw httpError(400, 'Текст публикации должен содержать от 10 до 1000 символов.');
    const media = saveMedia(input.media);
    const post = {
      id: nextId('p'),
      authorId: user.id,
      title,
      body,
      media,
      likes: [],
      comments: [],
      createdAt: nowIso(),
    };
    data.posts.push(post);
    return mapPost(post, user.id);
  }

  function toggleLike(user, postId) {
    const post = findPostOrThrow(postId);
    post.likes = post.likes || [];
    const index = post.likes.indexOf(user.id);
    let liked;
    if (index === -1) {
      post.likes.push(user.id);
      liked = true;
      if (post.authorId !== user.id) {
        createNotification({
          userId: post.authorId,
          type: 'like',
          title: 'Новая отметка «Нравится»',
          text: `${user.name} оценил(а) публикацию «${post.title}».`,
          link: 'community.html',
        });
      }
    } else {
      post.likes.splice(index, 1);
      liked = false;
    }
    return { likeCount: post.likes.length, likedByMe: liked };
  }

  function addComment(user, postId, input) {
    const post = findPostOrThrow(postId);
    const text = str(input.text);
    if (text.length < 1 || text.length > 500) throw httpError(400, 'Комментарий должен содержать от 1 до 500 символов.');
    const comment = {
      id: nextId('cm'),
      authorId: user.id,
      text,
      createdAt: nowIso(),
    };
    post.comments = post.comments || [];
    post.comments.push(comment);
    if (post.authorId !== user.id) {
      createNotification({
        userId: post.authorId,
        type: 'comment',
        title: 'Новый комментарий',
        text: `${user.name} прокомментировал(а) публикацию «${post.title}».`,
        link: 'community.html',
      });
    }
    return mapComment(comment);
  }

  // --- Сообщения и встречи ---

  function messageBrief(user) {
    return { id: user.id, name: user.name, title: user.position || user.title, avatar: user.avatar || null };
  }

  function preview(text) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    return clean.length > 90 ? clean.slice(0, 87) + '...' : clean;
  }

  function otherParticipant(conversation, userId) {
    const otherId = conversation.participantIds.find((id) => id !== userId);
    return findUser(otherId);
  }

  function findOrCreateConversation(userA, userB) {
    const existing = data.conversations.find(
      (conversation) =>
        conversation.participantIds.length === 2 &&
        conversation.participantIds.includes(userA) &&
        conversation.participantIds.includes(userB)
    );
    if (existing) return existing;
    const now = nowIso();
    const conversation = {
      id: nextId('c'),
      participantIds: [userA, userB],
      createdAt: now,
      updatedAt: now,
    };
    data.conversations.push(conversation);
    return conversation;
  }

  function summarizeConversation(conversation, userId) {
    const other = otherParticipant(conversation, userId);
    const list = data.messages
      .filter((message) => message.conversationId === conversation.id)
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    const last = list[list.length - 1] || null;
    const unreadCount = list.filter(
      (message) => message.senderId !== userId && !(message.readBy || []).includes(userId)
    ).length;
    return {
      id: conversation.id,
      participant: other ? messageBrief(other) : { id: '', name: 'Пользователь', title: '', avatar: null },
      lastMessage: last
        ? {
            text: last.type === 'meeting' ? `Встреча: ${last.meeting.topic}` : preview(last.text),
            type: last.type,
            senderId: last.senderId,
            createdAt: last.createdAt,
          }
        : null,
      unreadCount,
      updatedAt: conversation.updatedAt,
    };
  }

  function listConversations(userId) {
    return data.conversations
      .filter((conversation) => conversation.participantIds.includes(userId))
      .map((conversation) => summarizeConversation(conversation, userId))
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  }

  function getConversationWith(userId, otherId) {
    const other = findUser(otherId);
    if (!other) throw httpError(404, 'Пользователь не найден.');
    if (other.id === userId) throw httpError(400, 'Нельзя начать диалог с самим собой.');
    const conversation = data.conversations.find(
      (item) =>
        item.participantIds.length === 2 &&
        item.participantIds.includes(userId) &&
        item.participantIds.includes(otherId)
    );
    return {
      conversationId: conversation ? conversation.id : null,
      participant: messageBrief(other),
    };
  }

  function getMessages(userId, conversationId) {
    const conversation = data.conversations.find((item) => item.id === conversationId);
    if (!conversation) throw httpError(404, 'Диалог не найден.');
    if (!conversation.participantIds.includes(userId)) throw httpError(403, 'Нет доступа к этому диалогу.');
    const other = otherParticipant(conversation, userId);
    const list = data.messages
      .filter((message) => message.conversationId === conversation.id)
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    for (const message of list) {
      message.readBy = message.readBy || [];
      if (!message.readBy.includes(userId)) message.readBy.push(userId);
    }
    return {
      id: conversation.id,
      participant: other ? messageBrief(other) : { id: '', name: 'Пользователь', title: '', avatar: null },
      messages: list.map((message) => ({
        id: message.id,
        senderId: message.senderId,
        type: message.type || 'text',
        text: message.text,
        meeting: message.meeting || null,
        createdAt: message.createdAt,
        isMine: message.senderId === userId,
      })),
    };
  }

  function sendMessage(user, input) {
    const text = str(input.text);
    if (text.length < 1 || text.length > 2000) throw httpError(400, 'Сообщение должно содержать от 1 до 2000 символов.');
    let conversation;
    if (input.conversationId) {
      conversation = data.conversations.find((item) => item.id === String(input.conversationId));
      if (!conversation) throw httpError(404, 'Диалог не найден.');
      if (!conversation.participantIds.includes(user.id)) throw httpError(403, 'Нет доступа к этому диалогу.');
    } else {
      const recipientId = str(input.recipientId);
      const recipient = findUser(recipientId);
      if (!recipient) throw httpError(404, 'Получатель не найден.');
      if (recipient.id === user.id) throw httpError(400, 'Нельзя отправить сообщение самому себе.');
      conversation = findOrCreateConversation(user.id, recipient.id);
    }
    const recipient = otherParticipant(conversation, user.id);
    const now = nowIso();
    const message = {
      id: nextId('m'),
      conversationId: conversation.id,
      senderId: user.id,
      type: 'text',
      text,
      createdAt: now,
      readBy: [user.id],
    };
    data.messages.push(message);
    conversation.updatedAt = now;
    if (recipient) {
      createNotification({
        userId: recipient.id,
        type: 'message',
        title: `Новое сообщение от ${user.name}`,
        text: preview(text),
        link: `messages.html?c=${conversation.id}`,
      });
    }
    return {
      conversationId: conversation.id,
      message: {
        id: message.id,
        senderId: message.senderId,
        type: message.type,
        text: message.text,
        meeting: null,
        createdAt: message.createdAt,
        isMine: true,
      },
    };
  }

  function isValidDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  }

  function todayString() {
    const date = new Date();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  }

  function formatRuDate(value) {
    const [year, month, day] = value.split('-');
    return `${day}.${month}.${year}`;
  }

  function scheduleMeeting(user, input) {
    const participantId = str(input.participantId);
    const date = str(input.date);
    const time = str(input.time);
    const topic = str(input.topic);
    if (!isValidDate(date)) throw httpError(400, 'Укажите корректную дату встречи.');
    if (date < todayString()) throw httpError(400, 'Дата встречи не может быть в прошлом.');
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw httpError(400, 'Укажите корректное время встречи.');
    if (topic.length < 2 || topic.length > 100) throw httpError(400, 'Укажите тему встречи: от 2 до 100 символов.');
    const participant = findUser(participantId);
    if (!participant) throw httpError(404, 'Собеседник не найден.');
    if (participant.id === user.id) throw httpError(400, 'Нельзя назначить встречу самому себе.');

    let conversation;
    if (input.conversationId) {
      conversation = data.conversations.find((item) => item.id === String(input.conversationId));
      if (!conversation) throw httpError(404, 'Диалог не найден.');
      if (!conversation.participantIds.includes(user.id)) throw httpError(403, 'Нет доступа к этому диалогу.');
      const other = otherParticipant(conversation, user.id);
      if (!other || other.id !== participantId) throw httpError(400, 'Собеседник не совпадает с участником диалога.');
    } else {
      conversation = findOrCreateConversation(user.id, participant.id);
    }

    const now = nowIso();
    const meeting = {
      id: nextId('mt'),
      conversationId: conversation.id,
      organizerId: user.id,
      participantId: participant.id,
      date,
      time,
      topic,
      createdAt: now,
    };
    data.meetings.push(meeting);
    data.messages.push({
      id: nextId('m'),
      conversationId: conversation.id,
      senderId: user.id,
      type: 'meeting',
      text: `Встреча: ${topic}`,
      meeting: { date, time, topic },
      createdAt: now,
      readBy: [user.id],
    });
    conversation.updatedAt = now;

    const prettyDate = formatRuDate(date);
    createNotification({
      userId: participant.id,
      type: 'meeting',
      title: 'Новая встреча',
      text: `${user.name} назначил(а) встречу «${topic}» на ${prettyDate} в ${time}.`,
      link: `messages.html?c=${conversation.id}`,
    });
    createNotification({
      userId: user.id,
      type: 'meeting',
      title: 'Встреча назначена',
      text: `Вы назначили встречу с ${participant.name}: «${topic}», ${prettyDate} в ${time}.`,
      link: `messages.html?c=${conversation.id}`,
    });
    return { meeting, conversationId: conversation.id };
  }

  // --- Авторизация ---

  function register(input) {
    const name = str(input.name);
    const email = str(input.email).toLowerCase();
    const password = typeof input.password === 'string' ? input.password : '';
    const direction = str(input.direction);
    const level = str(input.level);
    const position = str(input.position);
    const program = str(input.program);
    const skills = normalizeList(input.skills, { maxItems: 12, maxLen: 30 });
    let interests = normalizeList(input.interests, { maxItems: 16, maxLen: 30 });
    const about = str(input.about);

    if (name.length < 2 || name.length > 60) throw httpError(400, 'Укажите имя: от 2 до 60 символов.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120) throw httpError(400, 'Укажите корректный email.');
    if (password.length < 8 || password.length > 72) throw httpError(400, 'Пароль должен содержать от 8 до 72 символов.');
    if (!DIRECTIONS.includes(direction)) throw httpError(400, 'Выберите направление IT.');
    if (!LEVELS.includes(level)) throw httpError(400, 'Выберите уровень подготовки.');
    if (!POSITIONS.includes(position)) throw httpError(400, 'Выберите должность из списка.');
    if (!PROGRAMS.includes(program) && !LANGUAGES.includes(program)) throw httpError(400, 'Выберите язык программирования из списка.');
    if (skills.length === 0) throw httpError(400, 'Добавьте хотя бы один навык.');
    if (about.length > 600) throw httpError(400, 'Текст о себе не должен превышать 600 символов.');
    if (data.users.some((user) => user.email === email)) {
      throw httpError(409, 'Аккаунт с таким email уже существует. Войдите или укажите другой email.');
    }

    if (interests.length === 0) interests = skills.slice();
    const salt = nextId('s');
    const user = {
      id: nextId('u'),
      name,
      email,
      passwordSalt: salt,
      passwordHash: hashPassword(password, salt),
      direction,
      level,
      position,
      program,
      title: position,
      about,
      skills,
      interests,
      portfolio: [],
      avatar: null,
      createdAt: nowIso(),
    };
    data.users.push(user);
    createNotification({
      userId: user.id,
      type: 'welcome',
      title: 'Добро пожаловать в SkillTrade IT!',
      text: 'Заполните профиль, добавьте первый проект и найдите единомышленников в каталоге навыков.',
      link: 'profile.html',
    });
    return user;
  }

  function login(input) {
    const email = str(input.email).toLowerCase();
    const password = typeof input.password === 'string' ? input.password : '';
    if (!email || !password) throw httpError(400, 'Введите email и пароль.');
    const user = data.users.find((item) => item.email === email);
    if (!user || user.passwordHash !== hashPassword(password, user.passwordSalt)) {
      throw httpError(401, 'Неверный email или пароль.');
    }
    return user;
  }

  // --- Маршрутизация ---

  async function request(path, options) {
    const opts = options || {};
    const method = (opts.method || 'GET').toUpperCase();
    const body = opts.body || {};
    const parsed = new URL('http://local' + path);
    const pathname = parsed.pathname;
    let payload;
    let match;
    let me;

    await ensureLoaded();
    me = currentUser();

    try {
      // auth
      if (method === 'POST' && pathname === '/auth/register') {
        const user = register(body);
        setSessionUserId(user.id);
        await persist();
        return { user: publicUser(user, true) };
      }
      if (method === 'POST' && pathname === '/auth/login') {
        const user = login(body);
        setSessionUserId(user.id);
        await persist();
        return { user: publicUser(user, true) };
      }
      if (method === 'POST' && pathname === '/auth/logout') {
        setSessionUserId('');
        await persist();
        return { ok: true };
      }
      if (method === 'GET' && pathname === '/auth/me') {
        return { user: me ? publicUser(me, true) : null };
      }

      // users
      if (method === 'GET' && pathname === '/users') {
        const q = parsed.searchParams;
        const users = listUsers(
          {
            q: q.get('q') || '',
            direction: q.get('direction') || '',
            level: q.get('level') || '',
            position: q.get('position') || '',
            program: q.get('program') || '',
            language: q.get('language') || '',
          },
          me ? me.id : null
        );
        return { users, total: users.length };
      }
      if (method === 'PATCH' && pathname === '/users/me') {
        const user = requireUser();
        const updated = updateUser(user, body);
        await persist();
        return { user: updated };
      }
      if (method === 'POST' && pathname === '/users/me/portfolio') {
        const user = requireUser();
        const updated = addPortfolio(user, body);
        await persist();
        return { user: updated };
      }
      if (method === 'DELETE' && (match = pathname.match(/^\/users\/me\/portfolio\/([^/]+)$/))) {
        const user = requireUser();
        const updated = removePortfolio(user, decodeURIComponent(match[1]));
        await persist();
        return { user: updated };
      }
      if (method === 'GET' && (match = pathname.match(/^\/users\/([^/]+)$/))) {
        return { user: getUser(decodeURIComponent(match[1]), me ? me.id : null) };
      }

      // conversations and meetings
      if (method === 'GET' && pathname === '/conversations') {
        const user = requireUser();
        return { conversations: listConversations(user.id) };
      }
      if (method === 'GET' && (match = pathname.match(/^\/conversations\/with\/([^/]+)$/))) {
        const user = requireUser();
        return getConversationWith(user.id, decodeURIComponent(match[1]));
      }
      if (method === 'GET' && (match = pathname.match(/^\/conversations\/([^/]+)\/messages$/))) {
        const user = requireUser();
        const conversation = getMessages(user.id, decodeURIComponent(match[1]));
        await persist();
        return { conversation };
      }
      if (method === 'POST' && pathname === '/conversations') {
        const user = requireUser();
        const result = sendMessage(user, { recipientId: body.recipientId, text: body.text });
        await persist();
        return result;
      }
      if (method === 'POST' && (match = pathname.match(/^\/conversations\/([^/]+)\/messages$/))) {
        const user = requireUser();
        const result = sendMessage(user, { conversationId: decodeURIComponent(match[1]), text: body.text });
        await persist();
        return result;
      }
      if (method === 'POST' && pathname === '/meetings') {
        const user = requireUser();
        const result = scheduleMeeting(user, body);
        await persist();
        return result;
      }

      // posts
      if (method === 'GET' && pathname === '/posts') {
        return { posts: listPosts(me ? me.id : null) };
      }
      if (method === 'POST' && pathname === '/posts') {
        const user = requireUser();
        const post = createPost(user, body);
        await persist();
        return { post };
      }
      if (method === 'POST' && (match = pathname.match(/^\/posts\/([^/]+)\/like$/))) {
        const user = requireUser();
        const result = toggleLike(user, decodeURIComponent(match[1]));
        await persist();
        return result;
      }
      if (method === 'POST' && (match = pathname.match(/^\/posts\/([^/]+)\/comments$/))) {
        const user = requireUser();
        const comment = addComment(user, decodeURIComponent(match[1]), body);
        await persist();
        return { comment };
      }

      // notifications
      if (method === 'GET' && pathname === '/notifications') {
        const user = requireUser();
        return listNotifications(user.id);
      }
      if (method === 'POST' && pathname === '/notifications/read') {
        const user = requireUser();
        markAllRead(user.id);
        await persist();
        return { ok: true, unreadCount: 0 };
      }

      throw httpError(404, 'Метод API не найден.');
    } catch (error) {
      if (error && error.status) throw error;
      throw httpError(500, 'Не удалось выполнить действие. Попробуйте ещё раз.');
    }
  }

  window.SkillShareLocalApi = { request, DEMO_PASSWORD };
})();
