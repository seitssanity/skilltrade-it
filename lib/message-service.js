// message-service: личные сообщения, диалоги и организация встреч.
const { httpError, str } = require('./helpers');
const users = require('./user-service');
const notifications = require('./notification-service');

function brief(user) {
  return { id: user.id, name: user.name, title: user.title, avatar: user.avatar || null };
}

function preview(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  return clean.length > 90 ? `${clean.slice(0, 87)}...` : clean;
}

function findConversation(data, id) {
  return data.conversations.find((conversation) => conversation.id === id) || null;
}

function otherParticipant(data, conversation, userId) {
  const otherId = conversation.participantIds.find((id) => id !== userId);
  return users.findUser(data, otherId);
}

function findOrCreateConversation(store, userA, userB) {
  const data = store.data;
  const existing = data.conversations.find(
    (conversation) =>
      conversation.participantIds.length === 2 &&
      conversation.participantIds.includes(userA) &&
      conversation.participantIds.includes(userB)
  );
  if (existing) return existing;

  const now = new Date().toISOString();
  const conversation = {
    id: store.id('c'),
    participantIds: [userA, userB],
    createdAt: now,
    updatedAt: now,
  };
  data.conversations.push(conversation);
  return conversation;
}

function summarizeConversation(data, conversation, userId) {
  const other = otherParticipant(data, conversation, userId);
  const conversationMessages = data.messages
    .filter((message) => message.conversationId === conversation.id)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const last = conversationMessages[conversationMessages.length - 1] || null;
  const unreadCount = conversationMessages.filter(
    (message) => message.senderId !== userId && !(message.readBy || []).includes(userId)
  ).length;

  return {
    id: conversation.id,
    participant: other ? brief(other) : { id: '', name: 'Пользователь', title: '' },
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

function listConversations(data, userId) {
  return data.conversations
    .filter((conversation) => conversation.participantIds.includes(userId))
    .map((conversation) => summarizeConversation(data, conversation, userId))
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

function getConversationWith(data, userId, otherId) {
  const other = users.findUser(data, otherId);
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
    participant: brief(other),
  };
}

function getMessages(store, userId, conversationId) {
  const data = store.data;
  const conversation = findConversation(data, conversationId);
  if (!conversation) throw httpError(404, 'Диалог не найден.');
  if (!conversation.participantIds.includes(userId)) {
    throw httpError(403, 'Нет доступа к этому диалогу.');
  }

  const other = otherParticipant(data, conversation, userId);
  const conversationMessages = data.messages
    .filter((message) => message.conversationId === conversation.id)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  for (const message of conversationMessages) {
    message.readBy = message.readBy || [];
    if (!message.readBy.includes(userId)) message.readBy.push(userId);
  }

  return {
    id: conversation.id,
    participant: other ? brief(other) : { id: '', name: 'Пользователь', title: '' },
    messages: conversationMessages.map((message) => ({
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

function sendMessage(store, userId, input) {
  const data = store.data;
  const text = str(input.text);
  if (text.length < 1 || text.length > 2000) {
    throw httpError(400, 'Сообщение должно содержать от 1 до 2000 символов.');
  }

  let conversation;
  if (input.conversationId) {
    conversation = findConversation(data, String(input.conversationId));
    if (!conversation) throw httpError(404, 'Диалог не найден.');
    if (!conversation.participantIds.includes(userId)) {
      throw httpError(403, 'Нет доступа к этому диалогу.');
    }
  } else {
    const recipientId = str(input.recipientId);
    const recipient = users.findUser(data, recipientId);
    if (!recipient) throw httpError(404, 'Получатель не найден.');
    if (recipient.id === userId) throw httpError(400, 'Нельзя отправить сообщение самому себе.');
    conversation = findOrCreateConversation(store, userId, recipient.id);
  }

  const sender = users.findUser(data, userId);
  const recipient = otherParticipant(data, conversation, userId);
  const now = new Date().toISOString();
  const message = {
    id: store.id('m'),
    conversationId: conversation.id,
    senderId: userId,
    type: 'text',
    text,
    createdAt: now,
    readBy: [userId],
  };
  data.messages.push(message);
  conversation.updatedAt = now;

  if (recipient) {
    notifications.createNotification(store, {
      userId: recipient.id,
      type: 'message',
      title: `Новое сообщение от ${sender.name}`,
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

function scheduleMeeting(store, userId, input) {
  const data = store.data;
  const participantId = str(input.participantId);
  const date = str(input.date);
  const time = str(input.time);
  const topic = str(input.topic);

  if (!isValidDate(date)) throw httpError(400, 'Укажите корректную дату встречи.');
  if (date < todayString()) throw httpError(400, 'Дата встречи не может быть в прошлом.');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw httpError(400, 'Укажите корректное время встречи.');
  if (topic.length < 2 || topic.length > 100) {
    throw httpError(400, 'Укажите тему встречи: от 2 до 100 символов.');
  }

  const participant = users.findUser(data, participantId);
  if (!participant) throw httpError(404, 'Собеседник не найден.');
  if (participant.id === userId) throw httpError(400, 'Нельзя назначить встречу самому себе.');

  let conversation;
  if (input.conversationId) {
    conversation = findConversation(data, String(input.conversationId));
    if (!conversation) throw httpError(404, 'Диалог не найден.');
    if (!conversation.participantIds.includes(userId)) {
      throw httpError(403, 'Нет доступа к этому диалогу.');
    }
    const other = otherParticipant(data, conversation, userId);
    if (!other || other.id !== participantId) {
      throw httpError(400, 'Собеседник не совпадает с участником диалога.');
    }
  } else {
    conversation = findOrCreateConversation(store, userId, participant.id);
  }

  const organizer = users.findUser(data, userId);
  const now = new Date().toISOString();
  const meeting = {
    id: store.id('mt'),
    conversationId: conversation.id,
    organizerId: userId,
    participantId: participant.id,
    date,
    time,
    topic,
    createdAt: now,
  };
  data.meetings.push(meeting);

  data.messages.push({
    id: store.id('m'),
    conversationId: conversation.id,
    senderId: userId,
    type: 'meeting',
    text: `Встреча: ${topic}`,
    meeting: { date, time, topic },
    createdAt: now,
    readBy: [userId],
  });
  conversation.updatedAt = now;

  const prettyDate = formatRuDate(date);
  notifications.createNotification(store, {
    userId: participant.id,
    type: 'meeting',
    title: 'Новая встреча',
    text: `${organizer.name} назначил(а) встречу «${topic}» на ${prettyDate} в ${time}.`,
    link: `messages.html?c=${conversation.id}`,
  });
  notifications.createNotification(store, {
    userId,
    type: 'meeting',
    title: 'Встреча назначена',
    text: `Вы назначили встречу с ${participant.name}: «${topic}», ${prettyDate} в ${time}.`,
    link: `messages.html?c=${conversation.id}`,
  });

  return { meeting, conversationId: conversation.id };
}

module.exports = {
  listConversations,
  getConversationWith,
  getMessages,
  sendMessage,
  scheduleMeeting,
};
