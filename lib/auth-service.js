// auth-service: регистрация, вход и сессии.
const crypto = require('node:crypto');
const { DIRECTIONS, LEVELS, POSITIONS, PROGRAMS, LANGUAGES } = require('./constants');
const { httpError, str, isEmail, normalizeList } = require('./helpers');
const notifications = require('./notification-service');

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function hashPassword(password, salt) {
  const useSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, useSalt, 64).toString('hex');
  return { salt: useSalt, hash };
}

function verifyPassword(password, user) {
  const calculated = crypto.scryptSync(password, user.passwordSalt, 64);
  const stored = Buffer.from(user.passwordHash, 'hex');
  return calculated.length === stored.length && crypto.timingSafeEqual(calculated, stored);
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function cleanupSessions(data) {
  const now = Date.now();
  data.sessions = data.sessions.filter((session) => session.expiresAt > now);
}

function createSession(store, userId) {
  cleanupSessions(store.data);
  const token = crypto.randomBytes(32).toString('hex');
  store.data.sessions.push({
    id: hashToken(token),
    userId,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return token;
}

function destroySession(store, token) {
  if (!token) return;
  const id = hashToken(token);
  store.data.sessions = store.data.sessions.filter((session) => session.id !== id);
}

function userFromToken(store, token) {
  if (!token) return null;
  const id = hashToken(token);
  const data = store.data;
  const session = data.sessions.find((item) => item.id === id);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    data.sessions = data.sessions.filter((item) => item.id !== id);
    return null;
  }
  return data.users.find((user) => user.id === session.userId) || null;
}

function register(store, input) {
  const data = store.data;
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

  if (name.length < 2 || name.length > 60) {
    throw httpError(400, 'Укажите имя: от 2 до 60 символов.');
  }
  if (!isEmail(email)) {
    throw httpError(400, 'Укажите корректный email.');
  }
  if (password.length < 8 || password.length > 72) {
    throw httpError(400, 'Пароль должен содержать от 8 до 72 символов.');
  }
  if (!DIRECTIONS.includes(direction)) {
    throw httpError(400, 'Выберите направление IT.');
  }
  if (!LEVELS.includes(level)) {
    throw httpError(400, 'Выберите уровень подготовки.');
  }
  if (!POSITIONS.includes(position)) {
    throw httpError(400, 'Выберите должность из списка.');
  }
  if (!PROGRAMS.includes(program) && !LANGUAGES.includes(program)) {
    throw httpError(400, 'Выберите язык программирования из списка.');
  }
  if (skills.length === 0) {
    throw httpError(400, 'Добавьте хотя бы один навык.');
  }
  if (about.length > 600) {
    throw httpError(400, 'Текст о себе не должен превышать 600 символов.');
  }
  if (data.users.some((user) => user.email === email)) {
    throw httpError(409, 'Аккаунт с таким email уже существует. Войдите или укажите другой email.');
  }

  const { salt, hash } = hashPassword(password);
  if (interests.length === 0) interests = skills.slice();
  const now = new Date().toISOString();
  const user = {
    id: store.id('u'),
    name,
    email,
    passwordSalt: salt,
    passwordHash: hash,
    direction,
    level,
    position,
    program,
    title: position,
    about,
    skills,
    interests,
    portfolio: [],
    createdAt: now,
  };
  data.users.push(user);

  notifications.createNotification(store, {
    userId: user.id,
    type: 'welcome',
    title: 'Добро пожаловать в SkillTrade IT!',
    text: 'Заполните профиль, добавьте первый проект и найдите единомышленников в каталоге навыков.',
    link: 'profile.html',
  });

  return user;
}

function login(store, input) {
  const email = str(input.email).toLowerCase();
  const password = typeof input.password === 'string' ? input.password : '';
  if (!email || !password) {
    throw httpError(400, 'Введите email и пароль.');
  }
  const user = store.data.users.find((item) => item.email === email);
  if (!user || !verifyPassword(password, user)) {
    throw httpError(401, 'Неверный email или пароль.');
  }
  return user;
}

module.exports = {
  SESSION_TTL_MS,
  hashPassword,
  verifyPassword,
  createSession,
  destroySession,
  userFromToken,
  register,
  login,
};
