// notification-service: служебные уведомления для пользователей.

function createNotification(store, input) {
  const data = store.data;
  const notification = {
    id: store.id('n'),
    userId: input.userId,
    type: input.type || 'info',
    title: String(input.title || 'Уведомление').slice(0, 80),
    text: String(input.text || '').slice(0, 300),
    link: String(input.link || ''),
    read: false,
    createdAt: new Date().toISOString(),
  };
  data.notifications.push(notification);
  return notification;
}

function listForUser(data, userId) {
  const notifications = data.notifications
    .filter((item) => item.userId === userId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return {
    notifications,
    unreadCount: notifications.filter((item) => !item.read).length,
  };
}

function markAllRead(store, userId) {
  let changed = false;
  for (const item of store.data.notifications) {
    if (item.userId === userId && !item.read) {
      item.read = true;
      changed = true;
    }
  }
  return changed;
}

module.exports = { createNotification, listForUser, markAllRead };
