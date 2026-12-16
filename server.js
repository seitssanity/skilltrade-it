// SkillTrade IT — единая точка входа для сайта и API.
// Сервисы разделены по модулям в папке lib: auth, users, messages, community, notifications.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');

const Store = require('./lib/store');
const authService = require('./lib/auth-service');
const userService = require('./lib/user-service');
const messageService = require('./lib/message-service');
const communityService = require('./lib/community-service');
const notificationService = require('./lib/notification-service');
const { httpError, str } = require('./lib/helpers');

const PORT = Number(process.env.PORT) || 4317;
const HOST = process.env.HOST || '127.0.0.1';
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_FILE = process.env.SKILLSHARE_DATA || path.join(__dirname, 'data', 'db.json');
const COOKIE_NAME = 'skillshare_session';
const MAX_BODY_BYTES = 64 * 1024;
const MAX_POST_BODY_BYTES = 60 * 1024 * 1024;
const UPLOAD_DIR = communityService.UPLOAD_DIR;

const store = new Store(DATA_FILE);
store.load();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.ogv': 'video/ogg',
};

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

function parseCookies(req) {
  const result = {};
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(value);
    } catch {
      result[key] = value;
    }
  }
  return result;
}

function sessionCookie(token) {
  const parts = [
    `${COOKIE_NAME}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(authService.SESSION_TTL_MS / 1000)}`,
  ];
  if (process.env.NODE_ENV === 'production') parts.push('Secure');
  return parts.join('; ');
}

function clearSessionCookie() {
  const parts = [`${COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (process.env.NODE_ENV === 'production') parts.push('Secure');
  return parts.join('; ');
}

function readBody(req, maxBytes) {
  const limit = maxBytes || MAX_BODY_BYTES;
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(httpError(413, 'Слишком большой запрос.'));
        req.resume();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(httpError(400, 'Ожидается JSON-объект.'));
          return;
        }
        resolve(parsed);
      } catch {
        reject(httpError(400, 'Некорректный JSON в теле запроса.'));
      }
    });
    req.on('error', reject);
  });
}

function param(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    throw httpError(400, 'Некорректный адрес запроса.');
  }
}

async function handleApi(req, res, url) {
  const method = req.method;
  const pathname = url.pathname;
  const cookieToken = parseCookies(req)[COOKIE_NAME] || '';
  const me = authService.userFromToken(store, cookieToken);

  const largeBody = (method === 'POST' && (pathname === '/api/posts' || pathname === '/api/users/me/portfolio')) ||
    (method === 'PATCH' && pathname === '/api/users/me');
  const bodyLimit = largeBody ? MAX_POST_BODY_BYTES : MAX_BODY_BYTES;
  const body = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) ? await readBody(req, bodyLimit) : {};
  const requireUser = () => {
    if (!me) throw httpError(401, 'Войдите в аккаунт, чтобы продолжить.');
    return me;
  };

  let match;

  if (method === 'GET' && pathname === '/api/health') {
    sendJson(res, 200, {
      ok: true,
      name: 'SkillTrade IT API',
      services: ['auth', 'users', 'messages', 'community', 'notifications', 'uploads'],
      time: new Date().toISOString(),
    });
    return;
  }

  // --- auth-service ---
  if (method === 'POST' && pathname === '/api/auth/register') {
    const user = authService.register(store, body);
    const token = authService.createSession(store, user.id);
    store.save();
    res.setHeader('Set-Cookie', sessionCookie(token));
    sendJson(res, 201, { user: userService.publicUser(user, true) });
    return;
  }

  if (method === 'POST' && pathname === '/api/auth/login') {
    const user = authService.login(store, body);
    const token = authService.createSession(store, user.id);
    store.save();
    res.setHeader('Set-Cookie', sessionCookie(token));
    sendJson(res, 200, { user: userService.publicUser(user, true) });
    return;
  }

  if (method === 'POST' && pathname === '/api/auth/logout') {
    authService.destroySession(store, cookieToken);
    store.save();
    res.setHeader('Set-Cookie', clearSessionCookie());
    sendJson(res, 200, { ok: true });
    return;
  }

  if (method === 'GET' && pathname === '/api/auth/me') {
    sendJson(res, 200, { user: me ? userService.publicUser(me, true) : null });
    return;
  }

  // --- user-service ---
  if (method === 'GET' && pathname === '/api/users') {
    const users = userService.listUsers(
      store.data,
      {
        q: url.searchParams.get('q') || '',
        direction: url.searchParams.get('direction') || '',
        level: url.searchParams.get('level') || '',
        position: url.searchParams.get('position') || '',
        program: url.searchParams.get('program') || '',
        language: url.searchParams.get('language') || '',
      },
      me ? me.id : null
    );
    sendJson(res, 200, { users, total: users.length });
    return;
  }

  if (method === 'PATCH' && pathname === '/api/users/me') {
    const user = requireUser();
    const updated = userService.updateUser(store, user.id, body);
    store.save();
    sendJson(res, 200, { user: updated });
    return;
  }

  if (method === 'POST' && pathname === '/api/users/me/portfolio') {
    const user = requireUser();
    const updated = userService.addPortfolio(store, user.id, body);
    store.save();
    sendJson(res, 201, { user: updated });
    return;
  }

  if (method === 'DELETE' && (match = pathname.match(/^\/api\/users\/me\/portfolio\/([^/]+)$/))) {
    const user = requireUser();
    const updated = userService.removePortfolio(store, user.id, param(match[1]));
    store.save();
    sendJson(res, 200, { user: updated });
    return;
  }

  if (method === 'GET' && (match = pathname.match(/^\/api\/users\/([^/]+)$/))) {
    const user = userService.getUser(store.data, param(match[1]), me ? me.id : null);
    sendJson(res, 200, { user });
    return;
  }

  // --- message-service ---
  if (method === 'GET' && pathname === '/api/conversations') {
    const user = requireUser();
    sendJson(res, 200, { conversations: messageService.listConversations(store.data, user.id) });
    return;
  }

  if (method === 'GET' && (match = pathname.match(/^\/api\/conversations\/with\/([^/]+)$/))) {
    const user = requireUser();
    sendJson(res, 200, messageService.getConversationWith(store.data, user.id, param(match[1])));
    return;
  }

  if (method === 'GET' && (match = pathname.match(/^\/api\/conversations\/([^/]+)\/messages$/))) {
    const user = requireUser();
    const conversation = messageService.getMessages(store, user.id, param(match[1]));
    store.save();
    sendJson(res, 200, { conversation });
    return;
  }

  if (method === 'POST' && pathname === '/api/conversations') {
    const user = requireUser();
    const result = messageService.sendMessage(store, user.id, {
      recipientId: body.recipientId,
      text: body.text,
    });
    store.save();
    sendJson(res, 201, result);
    return;
  }

  if (method === 'POST' && (match = pathname.match(/^\/api\/conversations\/([^/]+)\/messages$/))) {
    const user = requireUser();
    const result = messageService.sendMessage(store, user.id, {
      conversationId: param(match[1]),
      text: body.text,
    });
    store.save();
    sendJson(res, 201, result);
    return;
  }

  if (method === 'POST' && pathname === '/api/meetings') {
    const user = requireUser();
    const result = messageService.scheduleMeeting(store, user.id, body);
    store.save();
    sendJson(res, 201, result);
    return;
  }

  // --- community-service ---
  if (method === 'GET' && pathname === '/api/posts') {
    sendJson(res, 200, { posts: communityService.listPosts(store.data, me ? me.id : null) });
    return;
  }

  if (method === 'POST' && pathname === '/api/posts') {
    const user = requireUser();
    const post = communityService.createPost(store, user.id, body);
    store.save();
    sendJson(res, 201, { post });
    return;
  }

  if (method === 'POST' && (match = pathname.match(/^\/api\/posts\/([^/]+)\/like$/))) {
    const user = requireUser();
    const result = communityService.toggleLike(store, user.id, param(match[1]));
    store.save();
    sendJson(res, 200, result);
    return;
  }

  if (method === 'POST' && (match = pathname.match(/^\/api\/posts\/([^/]+)\/comments$/))) {
    const user = requireUser();
    const comment = communityService.addComment(store, user.id, param(match[1]), body);
    store.save();
    sendJson(res, 201, { comment });
    return;
  }

  // --- notification-service ---
  if (method === 'GET' && pathname === '/api/notifications') {
    const user = requireUser();
    sendJson(res, 200, notificationService.listForUser(store.data, user.id));
    return;
  }

  if (method === 'POST' && pathname === '/api/notifications/read') {
    const user = requireUser();
    notificationService.markAllRead(store, user.id);
    store.save();
    sendJson(res, 200, { ok: true, unreadCount: 0 });
    return;
  }

  sendJson(res, 404, { error: 'Метод API не найден.' });
}

function serveStatic(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD' });
    res.end('Method Not Allowed');
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  let baseDir = PUBLIC_DIR;
  let relative;
  if (pathname.startsWith('/uploads/')) {
    baseDir = UPLOAD_DIR;
    relative = pathname.slice('/uploads/'.length);
    if (!relative || relative.includes('/') || relative.includes('\\') || relative.startsWith('.')) {
      res.writeHead(204);
      res.end();
      return;
    }
  } else {
    if (pathname === '/') pathname = '/index.html';
    if (pathname.endsWith('/')) pathname += 'index.html';
    relative = path.normalize(pathname).replace(/^([/\\])+/, '');
  }
  const filePath = path.resolve(baseDir, relative);
  const insideBase = filePath === baseDir || filePath.startsWith(baseDir + path.sep);

  if (!insideBase || relative.split(/[/\\]/).some((part) => part.startsWith('.'))) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (error, stats) => {
    if (error || !stats.isFile()) {
      if (baseDir !== PUBLIC_DIR) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Файл не найден');
        return;
      }
      const body = '<!doctype html><html lang="ru"><meta charset="utf-8"><title>Страница не найдена — SkillTrade IT</title><body style="font-family:system-ui,sans-serif;padding:40px"><h1>404 — Страница не найдена</h1><p><a href="/">Вернуться на главную</a></p></body></html>';
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(req.method === 'HEAD' ? undefined : body);
      return;
    }

    const type = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': stats.size,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  let url;
  try {
    url = new URL(req.url, 'http://localhost');
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  if (url.pathname.startsWith('/api/')) {
    try {
      await handleApi(req, res, url);
    } catch (error) {
      if (res.headersSent) {
        res.end();
        return;
      }
      if (error.status) {
        sendJson(res, error.status, { error: error.message });
      } else {
        console.error('[API error]', error);
        sendJson(res, 500, { error: 'Внутренняя ошибка сервера. Попробуйте ещё раз.' });
      }
    }
    return;
  }

  serveStatic(req, res, url);
});

server.listen(PORT, HOST, () => {
  console.log(`SkillTrade IT запущен: http://${HOST}:${PORT}`);
  console.log(`Данные: ${DATA_FILE}`);
});
