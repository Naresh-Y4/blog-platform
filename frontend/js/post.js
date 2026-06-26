import { api, isLoggedIn, getUser } from './api.js';
import { renderNavbar, showToast, formatDate, avatarHTML, heartSVG, escapeHTML } from './index.js';

renderNavbar();

const params = new URLSearchParams(window.location.search);
const postId = params.get('id');
if (!postId) window.location.href = '/index.html';

const postContainer = document.getElementById('post-container');
const commentsContainer = document.getElementById('comments-container');

async function loadPost() {
    try {
        const { post } = await api.getPost(postId);
        renderPost(post);
        loadComments();
    } catch (err) {
        postContainer.innerHTML = `<p class="text-danger">Failed to load post: ${err.message}</p>`;
    }
}

function renderPost(post) {
    const user = getUser();
    const isOwner = user && user.id === post.author_id;
    const liked = post.liked_by_me == 1;

    document.title = `${post.title} — InkFlow`;

    postContainer.innerHTML = `
        ${post.cover_image
            ? `<img class="post-cover-img" src="${post.cover_image}" alt="Cover image">`
            : ''}
        <div class="post-header">
            <h1 class="post-title">${escapeHTML(post.title)}</h1>
        </div>

        <div class="post-byline">
            ${avatarHTML(post.author_name, post.avatar_color, 'lg')}
            <div class="post-byline-info">
                <div class="post-byline-name">${escapeHTML(post.author_name)}</div>
                <div class="post-byline-date">${formatDate(post.created_at)}${post.updated_at !== post.created_at ? ' · Updated ' + formatDate(post.updated_at) : ''}</div>
            </div>
            <div class="post-actions">
                <button class="post-action-btn ${liked ? 'liked' : ''}" id="like-post-btn">
                    ${heartSVG(liked)} <span id="like-count">${post.like_count || 0}</span>
                </button>
                ${isOwner ? `
                    <a href="/create.html?edit=${post.id}" class="post-action-btn">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                        </svg>
                        Edit
                    </a>
                    <button class="post-action-btn" id="delete-post-btn" style="color:#e53e3e;border-color:#e53e3e">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
                            <polyline points="3 6 5 6 21 6"/>
                            <path d="M19 6l-1 14H6L5 6"/>
                            <path d="M10 11v6M14 11v6"/>
                            <path d="M9 6V4h6v2"/>
                        </svg>
                        Delete
                    </button>
                ` : ''}
            </div>
        </div>

        <div class="post-content">${renderContent(post.content)}</div>
    `;

    document.getElementById('like-post-btn')?.addEventListener('click', async () => {
        if (!isLoggedIn()) { showToast('Sign in to like posts', 'error'); return; }
        try {
            const { liked, like_count } = await api.togglePostLike(postId);
            const btn = document.getElementById('like-post-btn');
            btn.classList.toggle('liked', liked);
            btn.innerHTML = `${heartSVG(liked)} <span id="like-count">${like_count}</span>`;
        } catch (err) { showToast(err.message, 'error'); }
    });

    document.getElementById('delete-post-btn')?.addEventListener('click', async () => {
        if (!confirm('Delete this post? This cannot be undone.')) return;
        try {
            await api.deletePost(postId);
            showToast('Post deleted');
            setTimeout(() => window.location.href = '/index.html', 800);
        } catch (err) { showToast(err.message, 'error'); }
    });
}

function renderContent(content) {
    return content
        .split(/\n\n+/)
        .map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`)
        .join('');
}

async function loadComments() {
    try {
        const { comments } = await api.getComments(postId);
        renderComments(comments);
    } catch (err) {
        commentsContainer.innerHTML += `<p class="text-danger">Failed to load comments.</p>`;
    }
}

function renderComments(comments) {
    const user = getUser();

    commentsContainer.innerHTML = `
        <div class="comments-section">
            <h2 class="comments-title">Responses (${comments.length})</h2>

            ${isLoggedIn() ? `
                <div class="comment-form">
                    ${avatarHTML(user?.name, user?.avatar_color)}
                    <input type="text" class="comment-input" id="comment-input"
                        placeholder="Add a response…" maxlength="1000">
                    <button class="comment-submit-btn" id="comment-submit">Post</button>
                </div>
            ` : `
                <p style="margin-bottom:24px;color:var(--text-secondary);font-size:0.9rem">
                    <a href="/login.html" style="font-weight:600;border-bottom:1px solid">Sign in</a>
                    to join the conversation.
                </p>
            `}

            <div class="comments-list" id="comments-list">
                ${comments.length === 0
                    ? `<p class="text-muted" style="padding:24px 0">No responses yet. Be the first!</p>`
                    : comments.map(c => commentHTML(c, user)).join('')}
            </div>
        </div>
    `;

    document.getElementById('comment-submit')?.addEventListener('click', submitComment);
    document.getElementById('comment-input')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') submitComment();
    });

    commentsContainer.querySelectorAll('.comment-like-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const cid = btn.dataset.commentId;
            try {
                const { liked, like_count } = await api.toggleCommentLike(cid);
                btn.classList.toggle('liked', liked);
                btn.innerHTML = `${heartSVG(liked)} ${like_count}`;
            } catch (err) { showToast(err.message, 'error'); }
        });
    });

    commentsContainer.querySelectorAll('.comment-delete-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const cid = btn.dataset.commentId;
            if (!confirm('Delete this comment?')) return;
            try {
                await api.deleteComment(cid);
                btn.closest('.comment-item').remove();
                showToast('Comment deleted');
            } catch (err) { showToast(err.message, 'error'); }
        });
    });
}

function commentHTML(c, currentUser) {
    const isOwner = currentUser && currentUser.id === c.author_id;
    const liked = c.liked_by_me == 1;
    return `
    <div class="comment-item" id="comment-${c.id}">
        ${avatarHTML(c.author_name, c.avatar_color)}
        <div class="comment-body">
            <div class="comment-header">
                <span class="comment-author">${escapeHTML(c.author_name)}</span>
                <span class="comment-time">${formatDate(c.created_at)}</span>
            </div>
            <p class="comment-text">${escapeHTML(c.content)}</p>
            <div class="comment-actions">
                ${isLoggedIn() ? `
                    <button class="comment-like-btn ${liked ? 'liked' : ''}" data-comment-id="${c.id}">
                        ${heartSVG(liked)} ${c.like_count || 0}
                    </button>
                ` : `<span class="text-muted" style="font-size:0.75rem">${heartSVG(false)} ${c.like_count || 0}</span>`}
                ${isOwner ? `<button class="comment-delete-btn" data-comment-id="${c.id}">Delete</button>` : ''}
            </div>
        </div>
    </div>`;
}

async function submitComment() {
    const input = document.getElementById('comment-input');
    const content = input?.value.trim();
    if (!content) return;

    try {
        const { comment } = await api.addComment(postId, content);
        input.value = '';

        const list = document.getElementById('comments-list');
        const emptyMsg = list.querySelector('p');
        if (emptyMsg) emptyMsg.remove();

        const user = getUser();
        list.insertAdjacentHTML('afterbegin', commentHTML(comment, user));

        const newItem = list.querySelector(`#comment-${comment.id}`);
        newItem.querySelector('.comment-like-btn')?.addEventListener('click', async (e) => {
            const btn = e.currentTarget;
            const cid = btn.dataset.commentId;
            const { liked, like_count } = await api.toggleCommentLike(cid);
            btn.classList.toggle('liked', liked);
            btn.innerHTML = `${heartSVG(liked)} ${like_count}`;
        });
        newItem.querySelector('.comment-delete-btn')?.addEventListener('click', async (e) => {
            if (!confirm('Delete this comment?')) return;
            await api.deleteComment(e.currentTarget.dataset.commentId);
            newItem.remove();
        });

        showToast('Response posted!');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

loadPost();