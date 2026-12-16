function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function str(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) && value.length <= 120;
}

function normalizeList(value, options = {}) {
  const maxItems = options.maxItems || 12;
  const maxLen = options.maxLen || 30;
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

function uniqueSorted(ids) {
  return Array.from(new Set(ids));
}

module.exports = { httpError, str, isEmail, normalizeList, uniqueSorted };
