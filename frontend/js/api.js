// ============================================================
//  api.js — All fetch calls to the backend live here
//  Base URL auto-detects: same origin in production,
//  localhost:5000 during development.
// ============================================================

const BASE_URL = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:5000'
    : '';

// ── Token helpers ─────────────────────────────────────────────
export const getToken = () => localStorage.getItem('blog_token');
export const getUser  = () => {
    try { return JSON.parse(localStorage.getItem('blog_user')); }
    catch { return null; }
};

export const saveAuth = (token, user) => {
    localStorage.setItem('blog_token', token);
    localStorage.setItem('blog_user', JSON.stringify(user));
};

export const clearAuth = () => {
    localStorage.removeItem('blog_token');
    localStorage.removeItem('blog_user');
};

export const isLoggedIn = () => !!getToken();

// ── Core fetch wrapper ────────────────────────────────────────
async function request(method, endpoint, body = null, isFormData = false) {
    const headers = {};
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (!isFormData) headers['Content-Type'] = 'application/json';

    const options = { method, headers };
    if (body) options.body = isFormData ? body : JSON.stringify(body);

    const res = await fetch(`${BASE_URL}${endpoint}`, options);
    const data = await res.json();

    if (!res.ok) throw new Error(data.error || 'Something went wrong');
    return data;
}

// ── Auth API ──────────────────────────────────────────────────
export const api = {
    // Auth
    register: (name, email, password, bio) =>
        request('POST', '/api/auth/register', { name, email, password, bio }),

    login: (email, password) =>
        request('POST', '/api/auth/login', { email, password }),

    getMe: () =>
        request('GET', '/api/auth/me'),

    // Posts
    getFeed: () =>
        request('GET', '/api/posts'),

    getPost: (id) =>
        request('GET', `/api/posts/${id}`),

    createPost: (formData) =>
        request('POST', '/api/posts', formData, true),

    updatePost: (id, formData) =>
        request('PUT', `/api/posts/${id}`, formData, true),

    deletePost: (id) =>
        request('DELETE', `/api/posts/${id}`),

    togglePostLike: (id) =>
        request('POST', `/api/posts/${id}/like`),

    getMyPosts: () =>
        request('GET', '/api/posts/mine'),

    // Comments
    getComments: (postId) =>
        request('GET', `/api/comments/${postId}`),

    addComment: (postId, content) =>
        request('POST', `/api/comments/${postId}`, { content }),

    deleteComment: (commentId) =>
        request('DELETE', `/api/comments/${commentId}`),

    toggleCommentLike: (commentId) =>
        request('POST', `/api/comments/${commentId}/like`),
};