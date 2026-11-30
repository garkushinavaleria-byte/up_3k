document.addEventListener('DOMContentLoaded', async () => {
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    
    if (!user || !user.id) {
        showToast('Вы не авторизованы. Пожалуйста, зарегистрируйтесь.', 'error');
        setTimeout(() => location.href = 'index.html', 1500);
        return;
    }

    try {
        const res = await fetch(`/api/me?userId=${user.id}`);
        if (res.ok) {
            const data = await res.json();
            if(document.getElementById('owner-input-name')) document.getElementById('owner-input-name').value = data.name || '';
            if(document.getElementById('owner-input-city')) document.getElementById('owner-input-city').value = data.city || '';
            if(document.getElementById('owner-input-phone')) document.getElementById('owner-input-phone').value = data.phone || '';
            if(document.getElementById('owner-input-email')) document.getElementById('owner-input-email').value = data.email || '';
            if(document.getElementById('owner-input-avatar')) document.getElementById('owner-input-avatar').value = data.avatar_url || '';
            
            if(document.getElementById('header-user-name')) document.getElementById('header-user-name').innerText = data.name || 'Пользователь';
            if (data.avatar_url && document.getElementById('header-user-avatar')) {
                document.getElementById('header-user-avatar').innerHTML = `<img src="${data.avatar_url}" alt="">`;
            }
        }
    } catch (e) { 
        console.error('Ошибка загрузки данных:', e); 
    }

    async function saveProfile(e) {
        if (e) e.preventDefault(); 
        
        const statusEl = document.getElementById('save-status');
        if (statusEl) {
            statusEl.innerText = 'Сохранение...';
            statusEl.style.color = '#7a6b66';
        }

        const payload = {
            name: document.getElementById('owner-input-name')?.value.trim() || '',
            city: document.getElementById('owner-input-city')?.value.trim() || '',
            phone: document.getElementById('owner-input-phone')?.value.trim() || '',
            email: document.getElementById('owner-input-email')?.value.trim() || '',
            avatar_url: document.getElementById('owner-input-avatar')?.value.trim() || ''
        };

        try {
            const res = await fetch(`/api/me?userId=${user.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();

            if (res.ok) {
                localStorage.setItem('user', JSON.stringify({ ...user, ...data }));
                if (statusEl) {
                    statusEl.innerText = 'Данные успешно сохранены ✓';
                    statusEl.style.color = '#4a7a3a';
                }
                showToast('Данные успешно сохранены', 'success');
                setTimeout(() => location.href = 'profile.html', 1000);
            } else {
                if (statusEl) {
                    statusEl.innerText = `Ошибка: ${data.error || 'Неизвестно'}`;
                    statusEl.style.color = '#a33';
                }
                showToast('Ошибка базы данных: ' + (data.error || 'Неизвестно'), 'error');
            }
        } catch (err) {
            console.error('Ошибка сети:', err);
            if (statusEl) {
                statusEl.innerText = 'Ошибка сети';
                statusEl.style.color = '#a33';
            }
            showToast('Ошибка сети. Сервер точно включен?', 'error');
        }
    }

    const form = document.getElementById('owner-form');
    if (form) {
        form.addEventListener('submit', saveProfile);
    } else {
        console.warn('Форма не найдена, ищем кнопку сохранения...');
    }

    const saveButtons = document.querySelectorAll('button, input[type="submit"]');
    saveButtons.forEach(btn => {
        const text = btn.innerText.toLowerCase();
        if (text.includes('сохранить') || text.includes('обновить')) {
            btn.addEventListener('click', saveProfile);
        }
    });

    const btnLogout = document.getElementById('btn-logout');
    if (btnLogout) {
        btnLogout.addEventListener('click', async () => {
            const isConfirmed = await confirm('Вы уверены, что хотите выйти из аккаунта?');
            if (isConfirmed) {
                localStorage.removeItem('user');
                window.location.href = 'login.html';
            }
        });
    }
});