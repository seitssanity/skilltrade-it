// Стартовые данные: пустая база. Пользователи регистрируются сами.
function createSeedData() {
  return {
    meta: { seq: 1000, createdAt: new Date().toISOString() },
    users: [],
    sessions: [],
    conversations: [],
    messages: [],
    meetings: [],
    posts: [],
    notifications: [],
  };
}

module.exports = { createSeedData };
