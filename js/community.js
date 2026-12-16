// Сообщество: публикации с фото и видео, лайки и комментарии.
(function () {
  'use strict';

  const SS = window.SkillShare;
  const { h, avatar } = SS;

  const createToggle = document.getElementById('create-post-toggle');
  const postForm = document.getElementById('post-form');
  const postTitle = document.getElementById('post-title');
  const postBody = document.getElementById('post-body');
  const postMedia = document.getElementById('post-media');
  const mediaPreview = document.getElementById('media-preview');
  const postError = document.getElementById('post-error');
  const postSubmit = document.getElementById('post-submit');
  const postCancel = document.getElementById('post-cancel');
  const postsList = document.getElementById('posts-list');
  const postsLoading = document.getElementById('posts-loading');
  const postsEmpty = document.getElementById('posts-empty');
  const popularList = document.getElementById('popular-list');

  const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
  const MAX_VIDEO_BYTES = 40 * 1024 * 1024;

  let posts = [];
  let selectedFile = null;
  let previewUrl = '';
  const openComments = new Set();

  function fileKind(file) {
    if (file.type.startsWith('image/')) return 'image';
    if (file.type.startsWith('video/')) return 'video';
    return '';
  }

  function clearMedia() {
    selectedFile = null;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = '';
    mediaPreview.replaceChildren();
    mediaPreview.hidden = true;
    if (postMedia) postMedia.value = '';
  }

  function renderPreview(file) {
    const kind = fileKind(file);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(file);
    const node = kind === 'video'
      ? h('video', { class: 'media-preview-item', src: previewUrl, controls: true, preload: 'metadata' })
      : h('img', { class: 'media-preview-item', src: previewUrl, alt: 'Предпросмотр выбранного фото' });
    const remove = h(
      'button',
      { class: 'btn btn-outline btn-sm', type: 'button', onclick: clearMedia },
      'Убрать файл'
    );
    mediaPreview.replaceChildren(node, h('div', { class: 'media-preview-actions' }, remove));
    mediaPreview.hidden = false;
  }

  if (postMedia) {
    postMedia.addEventListener('change', () => {
      postError.hidden = true;
      const file = postMedia.files && postMedia.files[0];
      if (!file) {
        clearMedia();
        return;
      }
      const kind = fileKind(file);
      if (!kind) {
        clearMedia();
        SS.showError(postError, new Error('Можно загрузить только фото или видео.'));
        return;
      }
      if (kind === 'image' && file.size > MAX_IMAGE_BYTES) {
        clearMedia();
        SS.showError(postError, new Error('Фото слишком большое. Максимум 8 МБ.'));
        return;
      }
      if (kind === 'video' && file.size > MAX_VIDEO_BYTES) {
        clearMedia();
        SS.showError(postError, new Error('Видео слишком большое. Максимум 40 МБ.'));
        return;
      }
      selectedFile = file;
      renderPreview(file);
    });
  }

  function renderComment(comment) {
    return h(
      'div',
      { class: 'comment' },
      avatar(comment.author.name, 'avatar-sm', comment.author.avatar),
      h(
        'div',
        { class: 'comment-main' },
        h(
          'div',
          { class: 'comment-author' },
          comment.author.name,
          h('span', { class: 'comment-time' }, SS.timeAgo(comment.createdAt))
        ),
        h('p', { class: 'comment-text' }, comment.text)
      )
    );
  }

  function renderMedia(media, title) {
    if (!media || !media.url) return null;
    if (media.type === 'video') {
      return h('video', { class: 'post-media', src: media.url, controls: true, preload: 'metadata' });
    }
    return h('img', {
      class: 'post-media',
      src: media.url,
      alt: 'Фото к публикации «' + title + '»',
      loading: 'lazy',
    });
  }

  function renderPost(post) {
    const likeButton = h(
      'button',
      {
        class: 'post-action' + (post.likedByMe ? ' is-liked' : ''),
        type: 'button',
        'aria-pressed': String(post.likedByMe),
        onclick: () => toggleLike(post, likeButton),
      },
      `Нравится · ${post.likeCount}`
    );

    const commentsOpen = openComments.has(post.id);
    const commentsButton = h(
      'button',
      {
        class: 'post-action',
        type: 'button',
        'aria-expanded': String(commentsOpen),
        onclick: () => toggleComments(post.id),
      },
      `Комментарии · ${post.comments.length}`
    );

    const nodes = [
      h(
        'div',
        { class: 'post-head' },
        avatar(post.author.name, null, post.author.avatar),
        h(
          'div',
          null,
          h(
            'div',
            { class: 'post-author' },
            h('a', { href: 'profile.html?id=' + encodeURIComponent(post.author.id) }, post.author.name)
          ),
          h(
            'div',
            { class: 'post-meta' },
            `${post.author.title || 'Участник сообщества'} · ${SS.timeAgo(post.createdAt)}`
          )
        )
      ),
      h('h2', null, post.title),
      h('p', { class: 'post-body' }, post.body),
      renderMedia(post.media, post.title),
      h('div', { class: 'post-actions' }, likeButton, commentsButton),
    ];

    if (commentsOpen) {
      const commentNodes = post.comments.length
        ? post.comments.map(renderComment)
        : [h('p', { class: 'comment-empty' }, 'Комментариев пока нет. Будьте первым!')];

      const commentInput = h('input', {
        class: 'input',
        type: 'text',
        maxlength: '500',
        placeholder: 'Написать комментарий…',
        'aria-label': 'Текст комментария',
        autocomplete: 'off',
        required: true,
      });

      const commentForm = h(
        'form',
        {
          class: 'comment-form',
          onsubmit: async (event) => {
            event.preventDefault();
            if (!SS.currentUser) {
              SS.redirectToAuth('community.html');
              return;
            }
            const text = commentInput.value.trim();
            if (!text) {
              commentInput.focus();
              return;
            }
            const submit = commentForm.querySelector('button');
            submit.disabled = true;
            try {
              await SS.request('/posts/' + encodeURIComponent(post.id) + '/comments', {
                method: 'POST',
                body: { text },
              });
              openComments.add(post.id);
              await refreshPosts();
              SS.toast('Комментарий добавлен.', 'success');
            } catch (error) {
              if (error.status === 401) {
                SS.redirectToAuth('community.html');
                return;
              }
              SS.toast(error.message, 'error');
              submit.disabled = false;
            }
          },
        },
        commentInput,
        h('button', { class: 'btn btn-primary btn-sm', type: 'submit' }, 'Отправить')
      );

      nodes.push(h('div', { class: 'comments-box' }, commentNodes, commentForm));
    }

    return h('article', { class: 'panel post-card', id: 'post-' + post.id }, nodes);
  }

  function renderPopular() {
    if (!popularList) return;
    const ranked = posts
      .map((post) => ({ post, score: post.likeCount + post.comments.length }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || new Date(b.post.createdAt) - new Date(a.post.createdAt))
      .slice(0, 3);
    if (!ranked.length) {
      popularList.replaceChildren(h('li', { class: 'aside-empty' }, 'Пока нет популярных обсуждений.'));
      return;
    }
    popularList.replaceChildren(
      ...ranked.map(({ post }) =>
        h(
          'li',
          null,
          h(
            'button',
            {
              class: 'aside-link',
              type: 'button',
              onclick: () => {
                const target = document.getElementById('post-' + post.id);
                if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
              },
            },
            h('span', { class: 'aside-title' }, post.title),
            h(
              'span',
              { class: 'aside-meta' },
              `Нравится: ${post.likeCount} · Комментарии: ${post.comments.length}`
            )
          )
        )
      )
    );
  }

  function renderPosts() {
    postsLoading.hidden = true;
    postsEmpty.hidden = posts.length > 0;
    postsList.hidden = posts.length === 0;
    postsList.replaceChildren(...posts.map(renderPost));
    renderPopular();
  }

  async function refreshPosts() {
    const data = await SS.request('/posts');
    posts = data.posts || [];
    renderPosts();
  }

  async function toggleLike(post, button) {
    if (!SS.currentUser) {
      SS.redirectToAuth('community.html');
      return;
    }
    button.disabled = true;
    try {
      const result = await SS.request('/posts/' + encodeURIComponent(post.id) + '/like', {
        method: 'POST',
      });
      post.likeCount = result.likeCount;
      post.likedByMe = result.likedByMe;
      button.textContent = `Нравится · ${post.likeCount}`;
      button.classList.toggle('is-liked', post.likedByMe);
      button.setAttribute('aria-pressed', String(post.likedByMe));
      renderPopular();
    } catch (error) {
      if (error.status === 401) {
        SS.redirectToAuth('community.html');
        return;
      }
      SS.toast(error.message, 'error');
    } finally {
      button.disabled = false;
    }
  }

  function toggleComments(postId) {
    if (openComments.has(postId)) openComments.delete(postId);
    else openComments.add(postId);
    renderPosts();
  }

  function closePostForm() {
    postForm.hidden = true;
    createToggle.hidden = false;
    postError.hidden = true;
  }

  createToggle.addEventListener('click', () => {
    if (!SS.currentUser) {
      SS.redirectToAuth('community.html');
      return;
    }
    postError.hidden = true;
    postForm.hidden = false;
    createToggle.hidden = true;
    postTitle.focus();
  });

  postCancel.addEventListener('click', () => {
    postForm.reset();
    clearMedia();
    closePostForm();
  });

  postForm.addEventListener('submit', (event) => {
    event.preventDefault();
    postError.hidden = true;
    if (!SS.currentUser) {
      SS.redirectToAuth('community.html');
      return;
    }
    if (!postForm.checkValidity()) {
      postForm.reportValidity();
      return;
    }

    const body = {
      title: postTitle.value.trim(),
      body: postBody.value.trim(),
    };

    SS.busy(postSubmit, 'Публикуем…', async () => {
      try {
        if (selectedFile) {
          const dataUrl = await SS.readFile(selectedFile);
          body.media = { dataUrl };
        }
        await SS.request('/posts', { method: 'POST', body });
        postForm.reset();
        clearMedia();
        closePostForm();
        await refreshPosts();
        SS.toast('Публикация создана.', 'success');
      } catch (error) {
        if (error.status === 401) {
          SS.redirectToAuth('community.html');
          return;
        }
        SS.showError(postError, error);
      }
    });
  });

  async function init() {
    await SS.authReady;
    try {
      await refreshPosts();
    } catch (error) {
      postsLoading.textContent = error.message;
      postsLoading.hidden = false;
    }
  }

  init();
})();
