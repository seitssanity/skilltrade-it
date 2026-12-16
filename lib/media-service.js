// media-service: сохранение загруженных фото и видео в папку uploads.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { httpError } = require('./helpers');

const UPLOAD_DIR = path.resolve(process.env.SKILLSHARE_UPLOADS || path.join(__dirname, '..', 'uploads'));

const MEDIA_RULES = {
  'image/jpeg': { type: 'image', ext: '.jpg', maxBytes: 8 * 1024 * 1024 },
  'image/png': { type: 'image', ext: '.png', maxBytes: 8 * 1024 * 1024 },
  'image/webp': { type: 'image', ext: '.webp', maxBytes: 8 * 1024 * 1024 },
  'image/gif': { type: 'image', ext: '.gif', maxBytes: 8 * 1024 * 1024 },
  'video/mp4': { type: 'video', ext: '.mp4', maxBytes: 40 * 1024 * 1024 },
  'video/webm': { type: 'video', ext: '.webm', maxBytes: 40 * 1024 * 1024 },
  'video/quicktime': { type: 'video', ext: '.mov', maxBytes: 40 * 1024 * 1024 },
  'video/ogg': { type: 'video', ext: '.ogv', maxBytes: 40 * 1024 * 1024 },
};

function looksLike(mime, buffer) {
  if (mime === 'image/jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mime === 'image/png') return buffer.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mime === 'image/gif') return buffer.slice(0, 4).toString('ascii') === 'GIF8';
  if (mime === 'image/webp') return buffer.slice(0, 4).toString('ascii') === 'RIFF' && buffer.slice(8, 12).toString('ascii') === 'WEBP';
  if (mime === 'video/webm') return buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3;
  if (mime === 'video/ogg') return buffer.slice(0, 4).toString('ascii') === 'OggS';
  if (mime === 'video/mp4' || mime === 'video/quicktime') return buffer.slice(4, 8).toString('ascii') === 'ftyp';
  return false;
}

// only: 'image' | 'video' | undefined (оба типа)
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
  if (!rule) throw httpError(400, 'Можно загрузить фото (JPG, PNG, WebP, GIF) или видео (MP4, WebM, MOV).');
  if (only && rule.type !== only) {
    if (only === 'image') throw httpError(400, 'Для фото подойдут JPG, PNG, WebP или GIF.');
    if (only === 'video') throw httpError(400, 'Для видео подойдут MP4, WebM или MOV.');
  }

  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (!buffer.length) throw httpError(400, 'Файл пустой.');
  if (buffer.length > rule.maxBytes) {
    const limitMb = Math.round(rule.maxBytes / (1024 * 1024));
    throw httpError(400, `Файл слишком большой. Максимум для этого типа: ${limitMb} МБ.`);
  }
  if (!looksLike(mime, buffer)) {
    throw httpError(400, 'Содержимое файла не совпадает с его типом.');
  }

  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const filename = `${Date.now().toString(36)}-${crypto.randomBytes(8).toString('hex')}${rule.ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), buffer);
  return { type: rule.type, url: `/uploads/${filename}`, mime, size: buffer.length };
}

module.exports = { UPLOAD_DIR, MEDIA_RULES, saveMedia };
