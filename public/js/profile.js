let currentOwnerId = null;
let currentPetId = null;

document.addEventListener('DOMContentLoaded', async () => {
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if (user) {
        document.getElementById('header-user-name').innerText = user.name || 'Пользователь';
        if (user.avatar_url) {
            document.getElementById('header-user-avatar').innerHTML = `<img src="${user.avatar_url}" style="width:100%;height:100%;object-fit:cover;" alt="" onerror="this.src='images/user.png'">`;
        }
    }

    const params = new URLSearchParams(location.search);
    let petId = params.get('id');

    if (!petId && user && user.id) {
        try {
            const res = await fetch(`/api/users/${user.id}/pets`);
            const pets = await res.json();
            if (pets && pets.length > 0) {
                petId = pets[0].id;
            } else {
                document.getElementById('pet-name').innerText = 'У вас пока нет питомцев';
                document.getElementById('pet-breed').innerText = 'Создайте объявление в каталоге';
                document.getElementById('pet-description').innerText = '';
                
                const tagsContainer = document.getElementById('pet-tags');
                if (tagsContainer) tagsContainer.innerHTML = '';
                
                if (user.id) await loadOwnerData(user.id);
                setupButtons();
                setupReviewForm(user.id);
                return;
            }
        } catch (e) {
            console.error("Ошибка загрузки питомцев пользователя:", e);
        }
    }

    if (!petId) {
        document.getElementById('pet-name').innerText = 'Питомец не найден';
        return;
    }

    currentPetId = petId;

    try {
        const res = await fetch(`/api/pets/${petId}`);
        if (!res.ok) throw new Error(`Сервер вернул ошибку: ${res.status}`);

        const pet = await res.json();

        if (!pet || !pet.id) {
            document.getElementById('pet-name').innerText = 'Питомец не найден в базе';
            return;
        }

        document.getElementById('pet-name').innerText = pet.name;
        document.getElementById('pet-price').innerText = pet.price > 0 ? pet.price.toLocaleString('ru-RU') + ' ₽' : 'В добрые руки';
        document.getElementById('pet-breed').innerText = pet.breed || '—';
        document.getElementById('pet-breed2').innerText = pet.breed || '—';
        document.getElementById('pet-city').innerText = pet.city || '—';

        let ageText = '—';
        if (pet.age_months) {
            if (pet.age_months >= 12) {
                const years = Math.floor(pet.age_months / 12);
                ageText = years + ' ' + (years === 1 ? 'год' : (years < 5 ? 'года' : 'лет'));
            } else ageText = pet.age_months + ' мес.';
        } else if (pet.age_text) {
            ageText = pet.age_text;
        }

        document.getElementById('pet-age').innerText = ageText;
        document.getElementById('pet-gender').innerText = pet.gender || '—';
        document.getElementById('pet-size').innerText = pet.size || '—';
        document.getElementById('pet-species').innerText = pet.species || '—';
        document.getElementById('pet-color').innerText = pet.color || '—';
        document.getElementById('pet-description').innerText = pet.description || '—';

        const tagsContainer = document.getElementById('pet-tags');
        if (tagsContainer) {
            tagsContainer.innerHTML = ''; 
            if (pet.vaccinated || pet.vet_passport) {
                tagsContainer.innerHTML += '<span>✓ Прививки по возрасту</span>';
            }
            if (pet.vet_passport) {
                tagsContainer.innerHTML += '<span>✓ Ветпаспорт</span>';
            }
            if (pet.pedigree) {
                tagsContainer.innerHTML += '<span>✓ Родословная</span>';
            }
        }

        const mainPhotoEl = document.getElementById('pet-main-photo');
        const thumbsEl = document.getElementById('pet-thumbs');
        const photoCounter = document.getElementById('photo-counter');

        let fallbackImg = 'images/place.png';
        
        if (pet.id < 37) {
            if (pet.species && pet.species.toLowerCase().includes('кошка')) {
                fallbackImg = `images/cat${Math.floor(Math.random() * 3) + 1}.jpg`;
            } else if (pet.species && pet.species.toLowerCase().includes('собака')) {
                fallbackImg = `images/dog${Math.floor(Math.random() * 3) + 1}.jpg`;
            }
        }

        let photoArray = pet.photos || [];
        if (typeof photoArray === 'string') {
            try { photoArray = JSON.parse(photoArray); } catch(e) { photoArray = []; }
        }
        
        const hasRealPhotos = Array.isArray(photoArray) && photoArray.length > 0 && photoArray[0];

        mainPhotoEl.style.width = '100%';
        mainPhotoEl.style.height = '100%';
        mainPhotoEl.style.objectFit = 'contain';
        mainPhotoEl.style.backgroundColor = '#E7DDD7';
        mainPhotoEl.style.borderRadius = '16px';

        if (hasRealPhotos) {
            mainPhotoEl.src = photoArray[0];
            if (photoCounter) photoCounter.innerText = `1/${photoArray.length}`;

            thumbsEl.innerHTML = photoArray.map((url, i) => `
                <img src="${url}" class="${i === 0 ? 'active' : ''}" style="object-fit: contain; background-color: #E7DDD7; border-radius: 8px;" onclick="
                    document.getElementById('pet-main-photo').src='${url}';
                    document.getElementById('photo-counter').innerText='${i + 1}/${photoArray.length}';
                    document.querySelectorAll('.pet-gallery-thumbs img').forEach(el => el.classList.remove('active'));
                    this.classList.add('active');
                " onerror="this.src='${fallbackImg}'">
            `).join('');
        } else {
            mainPhotoEl.src = fallbackImg;
            if (photoCounter) photoCounter.innerText = `1/1`;

            thumbsEl.innerHTML = `
                <img src="${fallbackImg}" class="active" style="object-fit: contain; background-color: #E7DDD7; border-radius: 8px;">
            `;
        }

        mainPhotoEl.onerror = function () {
            this.src = 'images/place.png';
            this.style.objectFit = 'contain';
            this.style.padding = '20px';
        };

        await loadOwnerData(pet.owner_id);
        loadReviews(pet.owner_id);
        loadOtherPets(pet.owner_id, pet.id);
        setupReviewForm(pet.owner_id);
    } catch (err) {
        console.error("Ошибка загрузки профиля питомца:", err);
        document.getElementById('pet-name').innerText = 'Ошибка загрузки данных';
        document.getElementById('pet-breed').innerText = 'Проверьте подключение к серверу';
    } finally {
        setupButtons();
    }
});

async function loadOwnerData(ownerId) {
    if (!ownerId) return;
    currentOwnerId = ownerId;
    try {
        const res = await fetch(`/api/me?userId=${ownerId}`);
        if (res.ok) {
            const owner = await res.json();
            document.getElementById('owner-name').innerText = owner.name || 'Имя не указано';
            document.getElementById('owner-city').innerText = owner.city || 'Город не указан';
            document.getElementById('owner-phone').innerText = owner.phone || '—';
            document.getElementById('owner-email').innerText = owner.email || '—';

            const avatarEl = document.getElementById('owner-avatar');
            if (owner.avatar_url && !owner.avatar_url.includes('unsplash')) {
                avatarEl.innerHTML = `<img src="${owner.avatar_url}" style="width:100%;height:100%;object-fit:cover;" onerror="this.src='images/user.png'" alt="">`;
            } else {
                avatarEl.innerHTML = `<img src="images/user.png" style="width:100%;height:100%;object-fit:cover;" alt="">`;
            }
        }
    } catch (e) {
        console.error("Ошибка загрузки данных владельца:", e);
    }
}

async function loadReviews(ownerId) {
    const container = document.getElementById('reviews-container');
    const ratingEl = document.getElementById('owner-rating');
    if (!container || !ratingEl) return;

    const currentUser = JSON.parse(localStorage.getItem('user') || 'null');
    const isAdmin = currentUser && currentUser.role === 'admin';

    try {
        const res = await fetch(`/api/reviews/${ownerId}`);
        const reviews = await res.json();
        if (!Array.isArray(reviews) || reviews.length === 0) {
            container.innerHTML = '<p style="color:#7a6b66;">Отзывов пока нет.</p>';
            ratingEl.innerHTML = '★ Нет отзывов';
            return;
        }
        const avgRating = (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1);
        ratingEl.innerHTML = `★ ${avgRating} · ${reviews.length} отзывов`;

        container.innerHTML = reviews.map(r => {
            const isAuthor = currentUser && r.author_id == currentUser.id;
            const isOwnerPage = currentUser && currentUser.id == ownerId;
            const canDelete = isAdmin || isAuthor || isOwnerPage;

            return `
                <div class="review-item" data-review-id="${r.id}">
                    <div class="avatar" style="overflow:hidden;">
                        <img src="images/user.png" style="width:100%;height:100%;object-fit:cover;" alt="">
                    </div>
                    <div class="review-content" style="position: relative; width: 100%;">
                        <div class="review-header" style="display: flex; justify-content: space-between; align-items: center;">
                            <strong>${r.author_name || 'Пользователь'}</strong>
                            ${canDelete ? `<button class="btn-delete-review" data-id="${r.id}" title="Удалить отзыв"
                                style="width:24px;height:24px;padding:0;border-radius:50%;background:#a33;color:#fff;border:none;font-size:12px;line-height:1;display:flex;align-items:center;justify-content:center;cursor:pointer;">✕</button>` : ''}
                        </div>
                        <div class="review-stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</div>
                        <p>${r.text}</p>
                    </div>
                </div>
            `;
        }).join('');

        container.querySelectorAll('.btn-delete-review').forEach(btn => {
            btn.addEventListener('click', () => deleteReview(btn.dataset.id));
        });
    } catch (e) {
        container.innerHTML = '<p>Ошибка загрузки отзывов.</p>';
    }
}

async function deleteReview(reviewId) {
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if (!user || !user.id) {
        showToast('Вы не авторизованы');
        return;
    }

    const isConfirmed = await confirm('Удалить этот отзыв?');
    if (!isConfirmed) return;

    try {
        const res = await fetch(`/api/reviews/${reviewId}?userId=${user.id}`, {
            method: 'DELETE'
        });

        if (res.ok) {
            showToast('Отзыв удалён');
            const el = document.querySelector(`.review-item[data-review-id="${reviewId}"]`);
            if (el) el.remove();
            if (currentOwnerId) loadReviews(currentOwnerId);
        } else {
            let errMsg = 'Неизвестно';
            try {
                const data = await res.json();
                errMsg = data.error || data.message || errMsg;
            } catch (e) { }
            showToast('Ошибка удаления: ' + errMsg + ' (' + res.status + ')');
        }
    } catch (e) {
        console.error('FETCH ERROR:', e);
        showToast('Ошибка сети: ' + e.message);
    }
}

function setupReviewForm(ownerId) {
    const starsContainer = document.getElementById('stars-input');
    const textArea = document.getElementById('review-text');
    const sendBtn = document.getElementById('btn-send-review');
    if (!starsContainer || !textArea || !sendBtn) return;
    let currentRating = 0;

    function renderStars(r) {
        let html = '';
        for (let i = 1; i <= 5; i++) {
            const active = i <= r;
            const starSymbol = active ? '★' : '☆';
            const color = active ? '#695E5B' : '#a69b98';
            html += `<span style="cursor:pointer; font-size:24px; color:${color}; transition:color 0.15s;">${starSymbol}</span>`;
        }
        starsContainer.innerHTML = html;

        starsContainer.querySelectorAll('span').forEach((star, index) => {
            star.addEventListener('click', () => {
                currentRating = index + 1;
                renderStars(currentRating);
            });
        });
    }

    renderStars(0);

    const newBtn = sendBtn.cloneNode(true);
    sendBtn.parentNode.replaceChild(newBtn, sendBtn);

    newBtn.addEventListener('click', async () => {
        const text = textArea.value.trim();
        const user = JSON.parse(localStorage.getItem('user') || 'null');
        const targetId = ownerId || (user ? user.id : null);
        if (!text || currentRating === 0 || !user || !targetId) {
            showToast('Заполните все поля');
            return;
        }
        try {
            const res = await fetch(`/api/reviews?userId=${user.id}`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ target_user_id: targetId, rating: currentRating, text })
            });
            if (res.ok) {
                showToast('Отзыв сохранен!');
                textArea.value = '';
                currentRating = 0;
                renderStars(0);
                loadReviews(targetId);
            }
        } catch (e) { showToast('Сервер недоступен'); }
    });
}

function setupButtons() {
    const shareBtn = document.getElementById('btn-share');
    if (shareBtn) {
        const newShareBtn = shareBtn.cloneNode(true);
        shareBtn.parentNode.replaceChild(newShareBtn, shareBtn);
        newShareBtn.addEventListener('click', async () => {
            try {
                if (navigator.share) await navigator.share({ title: 'SoulPet', url: window.location.href });
                else { await navigator.clipboard.writeText(window.location.href); showToast('Ссылка скопирована!'); }
            } catch (e) { }
        });
    }

    const contactBtn = document.getElementById('btn-contact-owner');
    if (contactBtn) {
        const newContactBtn = contactBtn.cloneNode(true);
        contactBtn.parentNode.replaceChild(newContactBtn, contactBtn);
        newContactBtn.addEventListener('click', async () => {
            const user = JSON.parse(localStorage.getItem('user') || 'null');
            if (!user || !user.id) {
                showToast('Войдите в аккаунт');
                return;
            }
            if (!currentOwnerId) {
                showToast('Владелец не найден');
                return;
            }
            if (user.id === currentOwnerId) {
                showToast('Это ваш питомец');
                return;
            }

            try {
                const res = await fetch('/api/chats', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        user1_id: user.id,
                        user2_id: currentOwnerId,
                        pet_id: currentPetId || null
                    })
                });

                if (res.ok) {
                    const petParam = currentPetId ? `&pet_id=${currentPetId}` : '';
                    location.href = `messages.html?to=${currentOwnerId}${petParam}`;
                } else {
                    const err = await res.json().catch(() => ({}));
                    showToast('Не удалось создать чат: ' + (err.error || 'Ошибка сервера'));
                }
            } catch (e) {
                console.error(e);
                showToast('Ошибка соединения с сервером');
            }
        });
    }
}

async function loadOtherPets(ownerId, currentPetIdArg) {
    const container = document.getElementById('other-pets-list');
    if (!container) return;
    try {
        const res = await fetch(`/api/users/${ownerId}/pets`);
        const pets = await res.json();
        const other = pets.filter(p => p.id !== currentPetIdArg);

        if (!other.length) {
            container.innerHTML = '<p style="color:#695E5B;font-size:13px;">Других питомцев нет.</p>';
            return;
        }

        container.innerHTML = other.map(p => {
            let fallbackImg = 'images/place.png';
            if (p.id < 37) {
                if (p.species && p.species.toLowerCase().includes('кошка')) {
                    fallbackImg = `images/cat${Math.floor(Math.random() * 3) + 1}.jpg`;
                } else if (p.species && p.species.toLowerCase().includes('собака')) {
                    fallbackImg = `images/dog${Math.floor(Math.random() * 3) + 1}.jpg`;
                }
            }
            
            let img = p.photos && p.photos.length > 0 && p.photos[0] ? p.photos[0] : fallbackImg;

            return `
                <div class="other-pet">
                    <img src="${img}" alt="" onerror="this.src='images/place.png'">
                    <div class="other-pet-info">
                        <h4>${p.name}</h4>
                        <p>${p.breed || '—'}</p>
                        <p>${p.city || '—'} · ${p.age_text || '—'}</p>
                    </div>
                    <a href="profile.html?id=${p.id}" class="other-pet-link">Открыть →</a>
                </div>
            `;
        }).join('');
    } catch (e) {
        console.error("Ошибка загрузки других питомцев:", e);
        container.innerHTML = '<p style="color:#695E5B;font-size:13px;">Ошибка загрузки.</p>';
    }
}