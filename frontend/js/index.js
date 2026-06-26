import { api, isLoggedIn, getUser, clearAuth } from './api.js';

// ── Toast ─────────────────────────────────────────────────────
export function showToast(message, type = 'success') {
    let container = document.querySelector('.toast-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'toast-container';
        document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

// ── Helpers ───────────────────────────────────────────────────
export function formatDate(dateStr) {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function avatarHTML(name, color, size = '') {
    const initial = (name || '?')[0].toUpperCase();
    return `<div class="avatar ${size}" style="background:${color || '#333'}">${initial}</div>`;
}

export function heartSVG(filled = false) {
    return filled
        ? `<svg viewBox="0 0 24 24" fill="#e53e3e" stroke="#e53e3e" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`
        : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`;
}

export function commentSVG() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;
}

export function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
}

// ── Navbar ────────────────────────────────────────────────────
export function renderNavbar() {
    const nav = document.getElementById('navbar');
    if (!nav) return;

    const user = getUser();
    const loggedIn = isLoggedIn();

    nav.innerHTML = `
    <div class="nav-inner">
        <a href="/index.html" class="nav-logo">Ink<span>Flow</span></a>
        <nav class="nav-links">
            ${loggedIn ? `
                <a href="/create.html" class="nav-btn write">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M12 5v14M5 12h14"/>
                    </svg>
                    Write
                </a>
                <div class="nav-avatar" style="background:${user?.avatar_color || '#333'}">
                    ${(user?.name || '?')[0].toUpperCase()}
                    <div class="nav-dropdown">
                        <a href="/profile.html">My Profile</a>
                        <button id="logout-btn">Sign out</button>
                    </div>
                </div>
            ` : `
                <a href="/login.html" class="nav-btn outline">Sign in</a>
                <a href="/register.html" class="nav-btn solid">Get started</a>
            `}
        </nav>
    </div>`;

    document.getElementById('logout-btn')?.addEventListener('click', () => {
        clearAuth();
        window.location.href = '/index.html';
    });
}

// ── Feed page ─────────────────────────────────────────────────
async function initFeed() {
    const feedEl = document.getElementById('posts-grid');
    if (!feedEl) return;

    renderNavbar();

    feedEl.innerHTML = `<div class="loading-center" style="grid-column:1/-1"><div class="spinner"></div></div>`;

    try {
        const { posts } = await api.getFeed();

        if (posts.length === 0) {
            feedEl.innerHTML = `
                <div class="empty-state" style="grid-column:1/-1">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                        <path d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
                    </svg>
                    <h3>No stories yet</h3>
                    <p>Be the first to publish something.</p>
                </div>`;
            return;
        }

        feedEl.innerHTML = posts.map(post => postCardHTML(post)).join('');

        // Like buttons
        feedEl.querySelectorAll('.like-btn[data-post-id]').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                e.stopPropagation();
                if (!isLoggedIn()) {
                    showToast('Sign in to like posts', 'error');
                    return;
                }
                try {
                    const postId = btn.dataset.postId;
                    const { liked, like_count } = await api.togglePostLike(postId);
                    btn.classList.toggle('liked', liked);
                    btn.innerHTML = `${heartSVG(liked)} ${like_count}`;
                } catch (err) {
                    showToast(err.message, 'error');
                }
            });
        });

        // Card click → open post
        feedEl.querySelectorAll('.post-card').forEach(card => {
            card.addEventListener('click', () => {
                window.location.href = `/post.html?id=${card.dataset.postId}`;
            });
        });

    } catch (err) {
        feedEl.innerHTML = `<p class="text-danger" style="grid-column:1/-1">Failed to load posts: ${err.message}</p>`;
    }
}

function postCardHTML(post) {
    const liked = post.liked_by_me == 1;
    const coverHTML = post.cover_image
        ? `<img class="post-card-cover" src="${post.cover_image}" alt="cover" loading="lazy">`
        : `<div class="post-card-cover-placeholder">✍</div>`;

    return `
    <div class="post-card" data-post-id="${post.id}">
        ${coverHTML}
        <div class="post-card-body">
            <div class="post-card-meta">
                ${avatarHTML(post.author_name, post.avatar_color)}
                <span class="post-card-author">${escapeHTML(post.author_name)}</span>
                <span class="post-card-date">${formatDate(post.created_at)}</span>
            </div>
            <h2 class="post-card-title">${escapeHTML(post.title)}</h2>
            <p class="post-card-excerpt">${escapeHTML(post.excerpt || '')}</p>
            <div class="post-card-footer">
                <button class="like-btn ${liked ? 'liked' : ''}" data-post-id="${post.id}">
                    ${heartSVG(liked)} ${post.like_count || 0}
                </button>
                <span class="comment-count">${commentSVG()} ${post.comment_count || 0}</span>
            </div>
        </div>
    </div>`;
}

initFeed();