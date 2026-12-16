// Профиль: карточка пользователя, портфолио, публикации, уведомления и редактирование.
(function () {
  'use strict';

  const SS = window.SkillShare;
  const { h, avatar } = SS;

  const params = new URLSearchParams(window.location.search);
  const requestedId = params.get('id');

  const loading = document.getElementById('profile-loading');
  const errorBox = document.getElementById('profile-error');
  const errorTitle = document.getElementById('profile-error-title');
  const errorText = document.getElementById('profile-error-text');
  const layout = document.getElementById('profile-layout');
  const side = document.getElementById('profile-side');
  const profileForm = document.getElementById('profile-form');
  const editError = document.getElementById('edit-error');
  const editSubmit = document.getElementById('edit-submit');
  const editCancel = document.getElementById('edit-cancel');
  const editName = document.getElementById('edit-name');
  const editPosition = document.getElementById('edit-position');
  const editProgram = document.getElementById('edit-program');
  const editDirection = document.getElementById('edit-direction');
  const editLevel = document.getElementById('edit-level');
  const editAbout = document.getElementById('edit-about');
  const editSkills = document.getElementById('edit-skills');
  const editInterests = document.getElementById('edit-interests');

  const tabs = Array.from(document.querySelectorAll('.tab[data-tab]'));
  const portfolioList = document.getElementById('portfolio-list');
  const portfolioEmpty = document.getElementById('portfolio-empty');
  const ownerTools = document.getElementById('owner-tools');
  const projectAdd = document.getElementById('project-add');
  const projectForm = document.getElementById('project-form');
  const projectError = document.getElementById('project-error');
  const projectSubmit = document.getElementById('project-submit');
  const projectCancel = document.getElementById('project-cancel');
  const projectTitle = document.getElementById('project-title');
  const projectDesc = document.getElementById('project-desc');
  const projectStack = document.getElementById('project-stack');
  const projectMedia = document.getElementById('project-media');
  const projectMediaPreview = document.getElementById('project-media-preview');

  const postsList = document.getElementById('profile-posts');
  const postsEmpty = document.getElementById('profile-posts-empty');

  const notificationsPanel = document.getElementById('notifications-panel');
  const notifList = document.getElementById('notif-list');
  const notifEmpty = document.getElementById('notif-empty');
  const notifBadge = document.getElementById('notif-badge');
  const readAll = document.getElementById('read-all');

  SS.DIRECTIONS.forEach((value) => editDirection.append(h('option', { value }, value)));
  SS.LEVELS.forEach((value) => editLevel.append(h('option', { value }, value)));
  SS.POSITIONS.forEach((value) => editPosition.append(h('option', { value }, value)));
  SS.LANGUAGES.forEach((value) => editProgram.append(h('option', { value }, value)));

  let viewer = null;
  let profile = null;
  let isOwner = false;
  let allPosts = [];
  let notifications = [];
  let projectFile = null;
  let projectPreviewUrl = '';

  const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
  const MAX_VIDEO_BYTES = 40 * 1024 * 1024;

  function fileKind(file) {
    if (file.type.startsWith('image/')) return 'image';
    if (file.type.startsWith('video/')) return 'video';
    return '';
  }

  function showProfileError(title, text) {
    loading.hidden = true;
    layout.hidden = true;
    errorTitle.textContent = title;
    errorText.textContent = text || '';
    errorBox.hidden = false;
  }

  function setTab(name) {
    tabs.forEach((tab) => {
      const active = tab.dataset.tab === name;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
      document.getElementById('tab-' + tab.dataset.tab).hidden = !active;
    });
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => setTab(tab.dataset.tab));
  });

  function contactProfile() {
    const target = 'messages.html?with=' + encodeURIComponent(profile.id);
    if (!viewer) {
      SS.redirectToAuth(target);
      return;
    }
    window.location.href = target;
  }

  async function saveAvatar(file) {
    if (!file) return;
    if (fileKind(file) !== 'image') {
      SS.toast('Для фото профиля подойдут JPG, PNG, WebP или GIF.', 'error');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      SS.toast('Фото слишком большое. Максимум 8 МБ.', 'error');
      return;
    }
    try {
      const dataUrl = await SS.readFile(file);
      const data = await SS.request('/users/me', { method: 'PATCH', body: { avatar: { dataUrl } } });
      profile = data.user;
      SS.currentUser = data.user;
      allPosts = allPosts.map((post) => {
        if (post.author.id !== profile.id) return post;
        return { ...post, author: { ...post.author, avatar: profile.avatar } };
      });
      renderSide();
      renderPublications();
      SS.toast('Фото профиля обновлено.', 'success');
    } catch (error) {
      if (error.status === 401) {
        SS.redirectToAuth();
        return;
      }
      SS.toast(error.message, 'error');
    }
  }

  function renderSide() {
    const avatarNode = avatar(profile.name, 'avatar-xl', profile.avatar);
    const nodes = [
      avatarNode,
    ];
    if (isOwner) {
      const avatarInput = h('input', {
        type: 'file',
        id: 'avatar-file',
        accept: 'image/jpeg,image/png,image/webp,image/gif',
      });
      avatarInput.addEventListener('change', () => {
        const file = avatarInput.files && avatarInput.files[0];
        saveAvatar(file);
      });
      nodes.push(
        h(
          'label',
          { class: 'avatar-upload', for: 'avatar-file' },
          avatarInput,
          h('span', { class: 'btn btn-outline btn-sm' }, profile.avatar ? 'Изменить фото' : 'Загрузить фото')
        )
      );
    }
    nodes.push(
      h('h2', { class: 'profile-name' }, profile.name),
      h('p', { class: 'profile-title' }, profile.position || profile.title || 'Участник сообщества'),
      h(
        'p',
        { class: 'profile-meta' },
        [profile.direction, profile.level].filter(Boolean).join(' · ')
      ),
      profile.program ? h('p', { class: 'profile-meta' }, `Языки программирования: ${profile.program}`) : null,
      h('p', { class: 'profile-about' }, profile.about || 'Пользователь пока не рассказал(а) о себе.'),
    );

    if (isOwner) {
      nodes.push(
        h(
          'button',
          { class: 'btn btn-primary btn-block', type: 'button', onclick: openEditForm },
          'Редактировать'
        )
      );
    } else {
      nodes.push(
        h(
          'button',
          { class: 'btn btn-primary btn-block', type: 'button', onclick: contactProfile },
          'Связаться'
        )
      );
    }

    const interests = profile.interests && profile.interests.length ? profile.interests : [];
    const chips = interests.length
      ? interests.map((item) => h('span', { class: 'chip' }, item))
      : [h('span', { class: 'chip' }, 'Пока не указаны')];
    nodes.push(
      h('div', { class: 'profile-interests' }, h('h2', null, 'Интересы'), h('div', { class: 'chips' }, chips))
    );

    side.replaceChildren(...nodes);
  }

  function renderPortfolio() {
    const items = profile.portfolio || [];
    portfolioList.replaceChildren(
      ...items.map((project) => {
        const hue = SS.hueFor(project.id + project.title);
        const hue2 = (hue + 42) % 360;
        const body = [
          h('h3', null, project.title),
          h('p', null, project.description),
          h('p', { class: 'project-stack' }, (project.stack || []).join(', ')),
        ];
        if (isOwner) {
          body.push(
            h(
              'button',
              { class: 'project-remove', type: 'button', onclick: () => removeProject(project) },
              'Удалить проект'
            )
          );
        }
        let thumb;
        if (project.media && project.media.url && project.media.type === 'video') {
          thumb = h('video', {
            class: 'project-media',
            src: project.media.url,
            controls: true,
            preload: 'metadata',
          });
        } else if (project.media && project.media.url) {
          thumb = h('img', {
            class: 'project-media',
            src: project.media.url,
            alt: 'Фото к проекту «' + project.title + '»',
            loading: 'lazy',
          });
        } else {
          thumb = h(
            'div',
            {
              class: 'project-thumb',
              style: { '--hue': String(hue), '--hue2': String(hue2) },
              'aria-hidden': 'true',
            },
            SS.initials(project.title)
          );
        }
        return h(
          'article',
          { class: 'project-card' },
          thumb,
          h('div', { class: 'project-body' }, body)
        );
      })
    );
    portfolioList.hidden = items.length === 0;
    portfolioEmpty.hidden = items.length > 0;
    ownerTools.hidden = !isOwner;
  }

  function renderPublications() {
    const ownPosts = allPosts
      .filter((post) => post.author.id === profile.id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    postsList.replaceChildren(
      ...ownPosts.map((post) =>
        h(
          'article',
          { class: 'pub-card' },
          h('h3', null, post.title),
          h('p', null, post.body),
          post.media && post.media.type === 'video'
            ? h('video', { class: 'post-media post-media-sm', src: post.media.url, controls: true, preload: 'metadata' })
            : post.media
              ? h('img', { class: 'post-media post-media-sm', src: post.media.url, alt: 'Фото к публикации «' + post.title + '»', loading: 'lazy' })
              : null,
          h(
            'p',
            { class: 'pub-meta' },
            `${SS.formatShortDate(post.createdAt)} · Нравится: ${post.likeCount} · Комментарии: ${post.comments.length}`
          )
        )
      )
    );
    postsList.hidden = ownPosts.length === 0;
    postsEmpty.hidden = ownPosts.length > 0;
  }

  function notifIconName(type) {
    const map = {
      comment: 'comment',
      team: 'team',
      publication: 'publication',
      group: 'group',
      message: 'message',
      meeting: 'calendar',
      like: 'heart',
      welcome: 'welcome',
    };
    return map[type] || 'bell';
  }

  function renderNotifications() {
    const unread = notifications.filter((item) => !item.read).length;
    notifBadge.textContent = String(unread);
    notifBadge.hidden = unread === 0;
    readAll.hidden = notifications.length === 0 || unread === 0;
    notifEmpty.hidden = notifications.length > 0;
    notifList.hidden = notifications.length === 0;

    notifList.replaceChildren(
      ...notifications.map((item) => {
        const content = [
          h('span', { class: 'notif-icon' }, SS.icon(notifIconName(item.type))),
          h(
            'span',
            { class: 'notif-main' },
            h('span', { class: 'notif-title' }, item.title),
            h('span', { class: 'notif-text' }, item.text),
            h('span', { class: 'notif-time' }, SS.timeAgo(item.createdAt))
          ),
        ];
        const className = 'notif-item' + (item.read ? '' : ' unread');
        const safeLink = typeof item.link === 'string' && /^[a-z0-9-]+\.html(?:[?#].*)?$/i.test(item.link);
        if (safeLink) {
          return h('a', { class: className, href: item.link }, content);
        }
        return h('div', { class: className }, content);
      })
    );
  }

  async function loadNotifications() {
    try {
      const data = await SS.request('/notifications');
      notifications = data.notifications;
      renderNotifications();
    } catch (error) {
      notifications = [];
      renderNotifications();
      if (error.status === 401) SS.redirectToAuth();
    }
  }

  readAll.addEventListener('click', async () => {
    readAll.disabled = true;
    try {
      await SS.request('/notifications/read', { method: 'POST' });
      notifications = notifications.map((item) => ({ ...item, read: true }));
      renderNotifications();
      SS.toast('Все уведомления прочитаны.', 'success');
    } catch (error) {
      readAll.disabled = false;
      SS.toast(error.message, 'error');
    }
  });

  async function removeProject(project) {
    if (!window.confirm(`Удалить проект «${project.title}» из портфолио?`)) return;
    try {
      const data = await SS.request('/users/me/portfolio/' + encodeURIComponent(project.id), {
        method: 'DELETE',
      });
      profile = data.user;
      SS.currentUser = data.user;
      renderSide();
      renderPortfolio();
      SS.toast('Проект удалён из портфолио.', 'success');
    } catch (error) {
      if (error.status === 401) {
        SS.redirectToAuth();
        return;
      }
      SS.toast(error.message, 'error');
    }
  }

  function openEditForm() {
    editName.value = profile.name;
    const position = profile.position || profile.title || '';
    editPosition.value = SS.POSITIONS.includes(position) ? position : SS.POSITIONS[0];
    editProgram.value = SS.LANGUAGES.includes(profile.program) ? profile.program : SS.LANGUAGES[0];
    editDirection.value = profile.direction;
    editLevel.value = profile.level;
    editAbout.value = profile.about || '';
    editSkills.value = (profile.skills || []).join(', ');
    editInterests.value = (profile.interests || []).join(', ');
    editError.hidden = true;
    profileForm.hidden = false;
    profileForm.scrollIntoView({ block: 'nearest' });
    editName.focus();
  }

  editCancel.addEventListener('click', () => {
    profileForm.hidden = true;
    editError.hidden = true;
  });

  profileForm.addEventListener('submit', (event) => {
    event.preventDefault();
    editError.hidden = true;
    if (!profileForm.checkValidity()) {
      profileForm.reportValidity();
      return;
    }

    const body = {
      name: editName.value.trim(),
      position: editPosition.value,
      program: editProgram.value,
      direction: editDirection.value,
      level: editLevel.value,
      about: editAbout.value.trim(),
      skills: editSkills.value,
      interests: editInterests.value,
    };

    SS.busy(editSubmit, 'Сохраняем…', async () => {
      try {
        const data = await SS.request('/users/me', { method: 'PATCH', body });
        profile = data.user;
        SS.currentUser = data.user;
        allPosts = allPosts.map((post) => {
          if (post.author.id !== profile.id) return post;
          return {
            ...post,
            author: { ...post.author, name: profile.name, title: profile.position || profile.title },
          };
        });
        profileForm.hidden = true;
        renderSide();
        renderPortfolio();
        renderPublications();
        SS.toast('Профиль обновлён.', 'success');
      } catch (error) {
        if (error.status === 401) {
          SS.redirectToAuth();
          return;
        }
        SS.showError(editError, error);
      }
    });
  });

  function clearProjectMedia() {
    projectFile = null;
    if (projectPreviewUrl) URL.revokeObjectURL(projectPreviewUrl);
    projectPreviewUrl = '';
    if (projectMediaPreview) {
      projectMediaPreview.replaceChildren();
      projectMediaPreview.hidden = true;
    }
    if (projectMedia) projectMedia.value = '';
  }

  function renderProjectPreview(file) {
    if (projectPreviewUrl) URL.revokeObjectURL(projectPreviewUrl);
    projectPreviewUrl = URL.createObjectURL(file);
    const kind = fileKind(file);
    const node = kind === 'video'
      ? h('video', { class: 'media-preview-item', src: projectPreviewUrl, controls: true, preload: 'metadata' })
      : h('img', { class: 'media-preview-item', src: projectPreviewUrl, alt: 'Предпросмотр выбранного фото' });
    const remove = h(
      'button',
      { class: 'btn btn-outline btn-sm', type: 'button', onclick: clearProjectMedia },
      'Убрать файл'
    );
    projectMediaPreview.replaceChildren(node, h('div', { class: 'media-preview-actions' }, remove));
    projectMediaPreview.hidden = false;
  }

  if (projectMedia) {
    projectMedia.addEventListener('change', () => {
      projectError.hidden = true;
      const file = projectMedia.files && projectMedia.files[0];
      if (!file) {
        clearProjectMedia();
        return;
      }
      const kind = fileKind(file);
      if (!kind) {
        clearProjectMedia();
        SS.showError(projectError, new Error('Можно загрузить только фото или видео.'));
        return;
      }
      if (kind === 'image' && file.size > MAX_IMAGE_BYTES) {
        clearProjectMedia();
        SS.showError(projectError, new Error('Фото слишком большое. Максимум 8 МБ.'));
        return;
      }
      if (kind === 'video' && file.size > MAX_VIDEO_BYTES) {
        clearProjectMedia();
        SS.showError(projectError, new Error('Видео слишком большое. Максимум 40 МБ.'));
        return;
      }
      projectFile = file;
      renderProjectPreview(file);
    });
  }

  function closeProjectForm() {
    projectForm.hidden = true;
    projectAdd.hidden = false;
    projectError.hidden = true;
  }

  projectAdd.addEventListener('click', () => {
    projectError.hidden = true;
    projectForm.hidden = false;
    projectAdd.hidden = true;
    projectTitle.focus();
  });

  projectCancel.addEventListener('click', () => {
    projectForm.reset();
    clearProjectMedia();
    closeProjectForm();
  });

  projectForm.addEventListener('submit', (event) => {
    event.preventDefault();
    projectError.hidden = true;
    if (!projectForm.checkValidity()) {
      projectForm.reportValidity();
      return;
    }

    const body = {
      title: projectTitle.value.trim(),
      description: projectDesc.value.trim(),
      stack: projectStack.value,
    };

    SS.busy(projectSubmit, 'Добавляем…', async () => {
      try {
        if (projectFile) {
          const dataUrl = await SS.readFile(projectFile);
          body.media = { dataUrl };
        }
        const data = await SS.request('/users/me/portfolio', { method: 'POST', body });
        profile = data.user;
        SS.currentUser = data.user;
        projectForm.reset();
        clearProjectMedia();
        closeProjectForm();
        renderSide();
        renderPortfolio();
        SS.toast('Проект добавлен в портфолио.', 'success');
      } catch (error) {
        if (error.status === 401) {
          SS.redirectToAuth();
          return;
        }
        SS.showError(projectError, error);
      }
    });
  });

  async function init() {
    viewer = await SS.authReady;

    if (!requestedId && !viewer) {
      SS.redirectToAuth('profile.html');
      return;
    }

    const targetId = requestedId || viewer.id;
    try {
      const [userData, postsData] = await Promise.all([
        SS.request('/users/' + encodeURIComponent(targetId)),
        SS.request('/posts'),
      ]);
      profile = userData.user;
      allPosts = postsData.posts || [];
      isOwner = Boolean(viewer && viewer.id === profile.id);
      layout.classList.toggle('is-public', !isOwner);

      document.title = `${profile.name} — SkillTrade IT`;
      document.getElementById('profile-label').textContent = isOwner ? 'Мой профиль' : 'Профиль пользователя';

      loading.hidden = true;
      errorBox.hidden = true;
      layout.hidden = false;

      renderSide();
      renderPortfolio();
      renderPublications();
      setTab('portfolio');

      if (isOwner) {
        notificationsPanel.hidden = false;
        loadNotifications();
      } else {
        notificationsPanel.hidden = true;
      }
    } catch (error) {
      showProfileError('Не удалось открыть профиль', error.message);
    }
  }

  init();
})();
