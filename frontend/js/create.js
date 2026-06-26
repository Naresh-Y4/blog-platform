import { api, isLoggedIn } from './api.js';
import { renderNavbar, showToast } from './index.js';

if (!isLoggedIn()) window.location.href = '/login.html';

renderNavbar();

const params  = new URLSearchParams(window.location.search);
const editId  = params.get('edit');
const isEdit  = !!editId;

const pageTitle    = document.getElementById('page-title');
const titleInput   = document.getElementById('post-title');
const contentInput = document.getElementById('post-content');
const coverInput   = document.getElementById('cover-input');
const coverPreview = document.getElementById('cover-preview');
const coverLabel   = document.getElementById('cover-label');
const submitBtn    = document.getElementById('submit-btn');
const cancelBtn    = document.getElementById('cancel-btn');

pageTitle.textContent = isEdit ? 'Edit story' : 'New story';
submitBtn.textContent = isEdit ? 'Update story' : 'Publish story';

if (isEdit) {
    (async () => {
        try {
            const { post } = await api.getPost(editId);
            titleInput.value   = post.title;
            contentInput.value = post.content;
            if (post.cover_image) {
                coverPreview.src = post.cover_image;
                coverPreview.style.display = 'block';
                coverLabel.style.display   = 'none';
            }
        } catch (err) {
            showToast('Failed to load post for editing', 'error');
        }
    })();
}

coverInput.addEventListener('change', () => {
    const file = coverInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        coverPreview.src = e.target.result;
        coverPreview.style.display = 'block';
        coverLabel.style.display   = 'none';
    };
    reader.readAsDataURL(file);
});

document.getElementById('cover-upload-area').addEventListener('click', () => coverInput.click());

titleInput.addEventListener('input', () => {
    titleInput.style.height = 'auto';
    titleInput.style.height = titleInput.scrollHeight + 'px';
});

submitBtn.addEventListener('click', async () => {
    const title   = titleInput.value.trim();
    const content = contentInput.value.trim();

    if (!title)   { showToast('Please add a title', 'error'); return; }
    if (!content) { showToast('Please write some content', 'error'); return; }

    submitBtn.disabled = true;
    submitBtn.textContent = isEdit ? 'Updating…' : 'Publishing…';

    try {
        const formData = new FormData();
        formData.append('title', title);
        formData.append('content', content);
        if (coverInput.files[0]) formData.append('cover_image', coverInput.files[0]);

        if (isEdit) {
            await api.updatePost(editId, formData);
            showToast('Story updated!');
            setTimeout(() => window.location.href = `/post.html?id=${editId}`, 800);
        } else {
            const data = await api.createPost(formData);
            showToast('Story published!');
            setTimeout(() => window.location.href = `/post.html?id=${data.post.id}`, 800);
        }
    } catch (err) {
        showToast(err.message, 'error');
        submitBtn.disabled = false;
        submitBtn.textContent = isEdit ? 'Update story' : 'Publish story';
    }
});

cancelBtn.addEventListener('click', () => history.back());