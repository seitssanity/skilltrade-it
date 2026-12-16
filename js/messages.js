// Сообщения: контакты, переписка и назначение встреч.
(function () {
  'use strict';

  const SS = window.SkillShare;
  const { h, avatar } = SS;

  const contactsList = document.getElementById('contacts-list');
  const contactsEmpty = document.getElementById('contacts-empty');
  const chatEmpty = document.getElementById('chat-empty');
  const chatActive = document.getElementById('chat-active');
  const chatAvatar = document.getElementById('chat-avatar');
  const chatName = document.getElementById('chat-name');
  const chatRole = document.getElementById('chat-role');
  const chatBody = document.getElementById('chat-body');
  const chatForm = document.getElementById('chat-form');
  const messageInput = document.getElementById('message-input');
  const sendButton = document.getElementById('send-button');

  const meetingForm = document.getElementById('meeting-form');
  const meetingDate = document.getElementById('meeting-date');
  const meetingTime = document.getElementById('meeting-time');
  const meetingTopic = document.getElementById('meeting-topic');
  const meetingError = document.getElementById('meeting-error');
  const meetingSuccess = document.getElementById('meeting-success');
  const meetingSubmit = document.getElementById('meeting-submit');
  const meetingNote = document.getElementById('meeting-note');

  let me = null;
  let conversations = [];
  let active = null;

  function dateInputValue(date) {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  }

  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  meetingDate.min = dateInputValue(today);
  meetingDate.value = dateInputValue(tomorrow);
  meetingTime.value = '11:00';

  function listTime(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const now = new Date();
    const sameDay =
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate();
    if (sameDay) {
      return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
  }

  function previewText(conversation) {
    const last = conversation.lastMessage;
    if (!last) return 'Нет сообщений';
    const prefix = last.senderId === me.id ? 'Вы: ' : '';
    return prefix + last.text;
  }

  function clearMeetingMessages() {
    meetingError.hidden = true;
    meetingSuccess.hidden = true;
  }

  function updateMeetingState() {
    const enabled = Boolean(active);
    meetingSubmit.disabled = !enabled;
    meetingNote.textContent = enabled
      ? 'Встреча появится в переписке и в уведомлениях собеседника.'
      : 'Выберите собеседника в диалоге, чтобы назначить встречу.';
  }

  function renderContacts() {
    contactsEmpty.hidden = conversations.length > 0 || Boolean(active && !active.conversationId);
    contactsList.replaceChildren(
      ...conversations.map((conversation) => {
        const isActive = Boolean(active && active.conversationId === conversation.id);
        const hasUnread = conversation.unreadCount > 0;
        return h(
          'button',
          {
            class: 'contact' + (isActive ? ' is-active' : ''),
            type: 'button',
            'aria-current': isActive ? 'true' : null,
            onclick: () => openConversation(conversation.id),
          },
          avatar(conversation.participant.name, null, conversation.participant.avatar),
          h(
            'span',
            { class: 'contact-main' },
            h(
              'span',
              { class: 'contact-name' },
              h('span', null, conversation.participant.name),
              hasUnread
                ? h('span', { class: 'badge' }, String(conversation.unreadCount))
                : h('span', { class: 'contact-time' }, conversation.lastMessage ? listTime(conversation.lastMessage.createdAt) : '')
            ),
            h('span', { class: 'contact-preview' }, previewText(conversation))
          )
        );
      })
    );
  }

  function setChatHeader(participant) {
    chatAvatar.replaceChildren(avatar(participant.name, 'avatar-md', participant.avatar));
    chatName.textContent = participant.name;
    chatRole.textContent = participant.title || 'Участник сообщества';
  }

  function renderChat(messages) {
    chatEmpty.hidden = true;
    chatActive.hidden = false;
    setChatHeader(active.participant);

    if (!messages.length) {
      chatBody.replaceChildren(
        h('p', { class: 'comment-empty', style: { margin: 'auto', textAlign: 'center' } }, 'Сообщений пока нет. Напишите первым!')
      );
      return;
    }

    const rows = messages.map((message) => {
      let content;
      if (message.type === 'meeting' && message.meeting) {
        content = h(
          'div',
          { class: 'msg-meeting' },
          h('strong', null, message.meeting.topic),
          h('span', null, `${SS.formatMeetingDate(message.meeting.date)}, ${message.meeting.time}`),
          h('span', null, message.isMine ? 'Вы назначили встречу' : 'Встреча назначена')
        );
      } else {
        content = h('div', { class: 'msg-bubble' }, message.text);
      }
      return h(
        'div',
        { class: 'msg-row' + (message.isMine ? ' me' : '') },
        content,
        h('span', { class: 'msg-time' }, SS.formatMessageTime(message.createdAt))
      );
    });

    chatBody.replaceChildren(...rows);
    chatBody.scrollTop = chatBody.scrollHeight;
  }

  function updateUrlConversation(id) {
    window.history.replaceState(null, '', 'messages.html?c=' + encodeURIComponent(id));
  }

  function setEmptyChat() {
    active = null;
    chatActive.hidden = true;
    chatEmpty.hidden = false;
    clearMeetingMessages();
    updateMeetingState();
    renderContacts();
    window.history.replaceState(null, '', 'messages.html');
  }

  function selectDraft(participant) {
    active = { conversationId: null, participant };
    chatEmpty.hidden = true;
    chatActive.hidden = false;
    setChatHeader(participant);
    chatBody.replaceChildren(
      h(
        'p',
        { class: 'comment-empty', style: { margin: 'auto', textAlign: 'center' } },
        'Начните диалог — первое сообщение появится здесь.'
      )
    );
    clearMeetingMessages();
    updateMeetingState();
    renderContacts();
    window.history.replaceState(null, '', 'messages.html?with=' + encodeURIComponent(participant.id));
  }

  async function openConversation(id) {
    try {
      const data = await SS.request('/conversations/' + encodeURIComponent(id) + '/messages');
      active = { conversationId: id, participant: data.conversation.participant };
      clearMeetingMessages();
      renderChat(data.conversation.messages);
      const conversation = conversations.find((item) => item.id === id);
      if (conversation) conversation.unreadCount = 0;
      renderContacts();
      updateMeetingState();
      updateUrlConversation(id);
    } catch (error) {
      SS.toast(error.message, 'error');
    }
  }

  async function refreshActive() {
    const list = await SS.request('/conversations');
    conversations = list.conversations;
    const data = await SS.request('/conversations/' + encodeURIComponent(active.conversationId) + '/messages');
    active.participant = data.conversation.participant;
    renderChat(data.conversation.messages);
    const conversation = conversations.find((item) => item.id === active.conversationId);
    if (conversation) conversation.unreadCount = 0;
    renderContacts();
    updateMeetingState();
    updateUrlConversation(active.conversationId);
  }

  chatForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!active) return;
    const text = messageInput.value.trim();
    if (!text) {
      messageInput.focus();
      return;
    }

    SS.busy(sendButton, 'Отправляем…', async () => {
      try {
        const result = active.conversationId
          ? await SS.request('/conversations/' + encodeURIComponent(active.conversationId) + '/messages', {
              method: 'POST',
              body: { text },
            })
          : await SS.request('/conversations', {
              method: 'POST',
              body: { recipientId: active.participant.id, text },
            });
        active.conversationId = result.conversationId;
        messageInput.value = '';
        await refreshActive();
        messageInput.focus();
      } catch (error) {
        if (error.status === 401) {
          SS.redirectToAuth();
          return;
        }
        SS.toast(error.message, 'error');
      }
    });
  });

  meetingForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearMeetingMessages();
    if (!active) {
      SS.showError(meetingError, new Error('Сначала выберите собеседника.'));
      return;
    }
    if (!meetingForm.checkValidity()) {
      meetingForm.reportValidity();
      return;
    }

    const body = {
      participantId: active.participant.id,
      conversationId: active.conversationId || undefined,
      date: meetingDate.value,
      time: meetingTime.value,
      topic: meetingTopic.value.trim(),
    };

    await SS.busy(meetingSubmit, 'Назначаем…', async () => {
      try {
        const result = await SS.request('/meetings', { method: 'POST', body });
        active.conversationId = result.conversationId;
        await refreshActive();
        meetingTopic.value = '';
        meetingSuccess.textContent = 'Встреча назначена и добавлена в переписку.';
        meetingSuccess.hidden = false;
      } catch (error) {
        if (error.status === 401) {
          SS.redirectToAuth();
          return;
        }
        SS.showError(meetingError, error);
      }
    });
  });

  async function init() {
    me = await SS.authReady;
    if (!me) {
      SS.redirectToAuth('messages.html' + window.location.search);
      return;
    }

    try {
      const data = await SS.request('/conversations');
      conversations = data.conversations;
      renderContacts();
      updateMeetingState();

      const urlParams = new URLSearchParams(window.location.search);
      const requestedConversation = urlParams.get('c');
      const requestedUser = urlParams.get('with');

      if (requestedConversation && conversations.some((item) => item.id === requestedConversation)) {
        await openConversation(requestedConversation);
      } else if (requestedUser) {
        if (requestedUser === me.id) {
          setEmptyChat();
        } else {
          try {
            const result = await SS.request('/conversations/with/' + encodeURIComponent(requestedUser));
            if (result.conversationId) await openConversation(result.conversationId);
            else selectDraft(result.participant);
          } catch (error) {
            SS.toast(error.message, 'error');
            if (conversations.length) await openConversation(conversations[0].id);
            else setEmptyChat();
          }
        }
      } else if (conversations.length) {
        await openConversation(conversations[0].id);
      } else {
        setEmptyChat();
      }
    } catch (error) {
      if (error.status === 401) {
        SS.redirectToAuth();
        return;
      }
      SS.toast(error.message, 'error');
      setEmptyChat();
    }
  }

  init();
})();
