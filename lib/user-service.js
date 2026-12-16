// user-service: профили, поиск по навыкам и портфолио.
const { DIRECTIONS, LEVELS, POSITIONS, PROGRAMS, POPULAR_LANGUAGES, LANGUAGES } = require('./constants');
const { httpError, str, normalizeList } = require('./helpers');
const { saveMedia } = require('./media-service');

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

function findUser(data, id) {
  return data.users.find((user) => user.id === id) || null;
}

function splitList(value) {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasWord(text, word) {
  const pattern = '(^|[^a-zа-я0-9+#])' + escapeRegExp(word.toLowerCase()) + '($|[^a-zа-я0-9+#])';
  return new RegExp(pattern, 'i').test(text.toLowerCase());
}

function userLanguageText(user) {
  return [user.program || '', ...(user.skills || [])].join(' ');
}

function listUsers(data, filters, viewerId) {
  const q = String(filters.q || '').trim().toLowerCase();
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
      const text = userLanguageText(user);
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

function getUser(data, id, viewerId) {
  const user = findUser(data, id);
  if (!user) throw httpError(404, 'Пользователь не найден.');
  return publicUser(user, user.id === viewerId);
}

function updateUser(store, userId, input) {
  const user = findUser(store.data, userId);
  if (!user) throw httpError(404, 'Пользователь не найден.');

  if (input.name !== undefined) {
    const name = str(input.name);
    if (name.length < 2 || name.length > 60) {
      throw httpError(400, 'Укажите имя: от 2 до 60 символов.');
    }
    user.name = name;
  }
  if (input.position !== undefined) {
    const position = str(input.position);
    if (!POSITIONS.includes(position)) throw httpError(400, 'Выберите должность из списка.');
    user.position = position;
    user.title = position;
  } else if (input.title !== undefined) {
    const title = str(input.title);
    if (title.length < 2 || title.length > 60) {
      throw httpError(400, 'Укажите специализацию: от 2 до 60 символов.');
    }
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
    if (about.length > 600) {
      throw httpError(400, 'Текст о себе не должен превышать 600 символов.');
    }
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

function addPortfolio(store, userId, input) {
  const user = findUser(store.data, userId);
  if (!user) throw httpError(404, 'Пользователь не найден.');
  const title = str(input.title);
  const description = str(input.description);
  const stack = normalizeList(input.stack, { maxItems: 8, maxLen: 30 });
  const media = saveMedia(input.media);

  if (title.length < 2 || title.length > 100) {
    throw httpError(400, 'Укажите название проекта: от 2 до 100 символов.');
  }
  if (description.length < 5 || description.length > 500) {
    throw httpError(400, 'Опишите проект: от 5 до 500 символов.');
  }
  if (stack.length === 0) {
    throw httpError(400, 'Добавьте хотя бы один инструмент или технологию.');
  }
  if ((user.portfolio || []).length >= 12) {
    throw httpError(400, 'В портфолио можно добавить не более 12 проектов.');
  }

  user.portfolio = user.portfolio || [];
  user.portfolio.unshift({
    id: store.id('pr'),
    title,
    description,
    stack,
    media,
    createdAt: new Date().toISOString(),
  });
  return publicUser(user, true);
}

function removePortfolio(store, userId, projectId) {
  const user = findUser(store.data, userId);
  if (!user) throw httpError(404, 'Пользователь не найден.');
  const portfolio = user.portfolio || [];
  const index = portfolio.findIndex((project) => project.id === projectId);
  if (index === -1) throw httpError(404, 'Проект не найден.');
  portfolio.splice(index, 1);
  user.portfolio = portfolio;
  return publicUser(user, true);
}

module.exports = {
  publicUser,
  findUser,
  listUsers,
  getUser,
  updateUser,
  addPortfolio,
  removePortfolio,
};
