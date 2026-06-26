// auth.js — handles login.html and register.html behaviour
import { api, saveAuth, isLoggedIn } from './api.js';
import { showToast } from './index.js';

// Redirect if already logged in
if (isLoggedIn()) window.location.href = '/index.html';

// ── Determine which page we're on ────────────────────────────
const isRegister = window.location.pathname.includes('register');

// ── DOM references ────────────────────────────────────────────
const form      = document.getElementById('auth-form');
const btn       = document.getElementById('auth-btn');
const errorBox  = document.getElementById('auth-error');

function showError(msg) {
    errorBox.textContent = msg;
    errorBox.classList.remove('hidden');
}
function hideError() {
    errorBox.classList.add('hidden');
}

// ── Form submit ───────────────────────────────────────────────
form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideError();
    btn.disabled = true;
    btn.textContent = isRegister ? 'Creating account…' : 'Signing in…';

    try {
        let data;
        if (isRegister) {
            const name     = document.getElementById('name').value.trim();
            const email    = document.getElementById('email').value.trim();
            const password = document.getElementById('password').value;
            const bio      = document.getElementById('bio').value.trim();
            data = await api.register(name, email, password, bio);
        } else {
            const email    = document.getElementById('email').value.trim();
            const password = document.getElementById('password').value;
            data = await api.login(email, password);
        }

        saveAuth(data.token, data.user);
        window.location.href = '/index.html';

    } catch (err) {
        showError(err.message);
        btn.disabled = false;
        btn.textContent = isRegister ? 'Create account' : 'Sign in';
    }
});