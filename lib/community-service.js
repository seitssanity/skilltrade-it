// community-service: публикации, лайки, комментарии и медиафайлы.
const { httpError, str } = require('./helpers');
const users = require('./user-service');
const notifications = require('./notification-service');
const { UPLOAD_DIR, saveMedia } = require('./media-service');

function brief(user) {
  return user
    ? { id: user.id, name: user.name, title: user.position || user.title, avatar: user.avatar || null }
    : { id: '', name: 'Пользователь', title: '', avatar: null };
}

function mapComment(data, comment) {
  return {
    id: comment.id,
    text: comment.text,
    createdAt: comment.createdAt,
    author: brief(users.findUser(data, comment.authorId)),
  };
}

function mapPost(data, post, viewerId) {
  const author = users.findUser(data, post.authorId);
  const media = post.media && typeof post.media.url === 'string' && post.media.url.startsWith('/uploads/')
    ? { type: post.media.type, url: post.media.url }
    : null;
  return {
    id: post.id,
    title: post.title,
    body: post.body,
    media,
    createdAt: post.createdAt,
    author: brief(author),
    likeCount: (post.likes || []).length,
    likedByMe: viewerId ? (post.likes || []).includes(viewerId) : false,
    isMine: Boolean(viewerId && post.authorId === viewerId),
    comments: (post.comments || [])
      .slice()
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
      .map((comment) => mapComment(data, comment)),
  };
}

function listPosts(data, viewerId) {
  return data.posts
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map((post) => mapPost(data, post, viewerId));
}

function findPostOrThrow(data, postId) {
  const post = data.posts.find((item) => item.id === postId);
  if (!post) throw httpError(404, 'Публикация не найдена.');
  return post;
}

function createPost(store, userId, input) {
  const title = str(input.title);
  const body = str(input.body);
  if (title.length < 3 || title.length > 100) {
    throw httpError(400, 'Заголовок должен содержать от 3 до 100 символов.');
  }
  if (body.length < 10 || body.length > 1000) {
    throw httpError(400, 'Текст публикации должен содержать от 10 до 1000 символов.');
  }
  const media = saveMedia(input.media);

  const post = {
    id: store.id('p'),
    authorId: userId,
    title,
    body,
    media,
    likes: [],
    comments: [],
    createdAt: new Date().toISOString(),
  };
  store.data.posts.push(post);
  return mapPost(store.data, post, userId);
}

function toggleLike(store, userId, postId) {
  const data = store.data;
  const post = findPostOrThrow(data, postId);
  post.likes = post.likes || [];
  const index = post.likes.indexOf(userId);
  let liked;

  if (index === -1) {
    post.likes.push(userId);
    liked = true;
    if (post.authorId !== userId) {
      const liker = users.findUser(data, userId);
      notifications.createNotification(store, {
        userId: post.authorId,
        type: 'like',
        title: 'Новая отметка «Нравится»',
        text: `${liker.name} оценил(а) публикацию «${post.title}».`,
        link: 'community.html',
      });
    }
  } else {
    post.likes.splice(index, 1);
    liked = false;
  }

  return { likeCount: post.likes.length, likedByMe: liked };
}

function addComment(store, userId, postId, input) {
  const data = store.data;
  const post = findPostOrThrow(data, postId);
  const text = str(input.text);
  if (text.length < 1 || text.length > 500) {
    throw httpError(400, 'Комментарий должен содержать от 1 до 500 символов.');
  }

  const comment = {
    id: store.id('cm'),
    authorId: userId,
    text,
    createdAt: new Date().toISOString(),
  };
  post.comments = post.comments || [];
  post.comments.push(comment);

  if (post.authorId !== userId) {
    const author = users.findUser(data, userId);
    notifications.createNotification(store, {
      userId: post.authorId,
      type: 'comment',
      title: 'Новый комментарий',
      text: `${author.name} прокомментировал(а) публикацию «${post.title}».`,
      link: 'community.html',
    });
  }

  return mapComment(data, comment);
}

module.exports = { listPosts, createPost, toggleLike, addComment, UPLOAD_DIR };
