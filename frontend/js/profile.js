import { api, isLoggedIn, getUser } from './api.js';
import { renderNavbar, showToast, formatDate, avatarHTML, heartSVG, commentSVG, escapeHTML } from './index.js';

if (!isLoggedIn()) window.location.href = '/login.html';

renderNavbar();

const user     = getUser();
const headerEl = document.getElementById('profile-header');
const postsEl  = document.getElementById('profile-posts');

headerEl.innerHTML = `
    ${avatarHTML(user.name, user.avatar_color, 'lg')}
    <div class="profile-info">
        <h2>${escapeHTML(user.name)}</h2>
        <p>${escapeHTML(user.bio || 'No bio yet.')}</p>
    </div>
    <a href="/create.html" class="nav-btn solid" style="margin-left:auto;padding:10px 22px">
        + New story
    </a>
`;

async function loadMyPosts() {
    postsEl.innerHTML = `<div class="loading-center" style="grid-column:1/-1"><div class="spinner"></div></div>`;
    try {
        const { posts } = await api.getMyPosts();

        if (posts.length === 0) {
            postsEl.innerHTML = `
                <div class="empty-state" style="grid-column:1/-1">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                        <path d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
                    </svg>
                    <h3>No stories yet</h3>
                    <p><a href="/create.html" style="font-weight:600;border-bottom:1px solid">Write your first story →</a></p>
                </div>`;
            return;
        }

        postsEl.innerHTML = posts.map(post => `
            <div class="post-card" onclick="window.location.href='/post.html?id=${post.id}'">
                ${post.cover_image
                    ? `<img class="post-card-cover" src="${post.cover_image}" alt="cover" loading="lazy">`
                    : `<div class="post-card-cover-placeholder">✍</div>`}
                <div class="post-card-body">
                    <div class="post-card-meta">
                        <span class="post-card-date">${formatDate(post.created_at)}</span>
                    </div>
                    <h2 class="post-card-title">${escapeHTML(post.title)}</h2>
                    <p class="post-card-excerpt">${escapeHTML(post.excerpt || '')}</p>
                    <div class="post-card-footer">
                        <span class="like-btn">${heartSVG(false)} ${post.like_count || 0}</span>
                        <span class="comment-count">${commentSVG()} ${post.comment_count || 0}</span>
                        <a href="/create.html?edit=${post.id}"
                           onclick="event.stopPropagation()"
                           style="margin-left:auto;font-size:0.8rem;color:var(--text-muted);border-bottom:1px solid var(--border)">
                            Edit
                        </a>
                    </div>
                </div>
            </div>
        `).join('');

    } catch (err) {
        postsEl.innerHTML = `<p class="text-danger" style="grid-column:1/-1">Failed to load posts: ${err.message}</p>`;
    }
}

loadMyPosts();