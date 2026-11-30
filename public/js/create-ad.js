document.addEventListener('DOMContentLoaded', () => {
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if (!user || !user.id) return location.href = 'login.html';

    function parseAgeMonths(raw) {
        if (!raw) return 0;
        const s = raw.toString().toLowerCase().trim();
        const match = s.match(/\d+/);
        if (!match) return 0;
        const num = parseInt(match[0]);
        if (isNaN(num)) return 0;
        
        if (s.includes('год') || s.includes('лет') || s.includes('года')) {
            return num * 12;
        }
        return num;
    }

    const bind = (inputId, targetId, defaultVal = '—') => {
        const inp = document.getElementById(inputId);
        const tgt = document.getElementById(targetId);
        if (inp && tgt) {
            inp.addEventListener('input', () => {
                tgt.innerText = inp.value.trim() || defaultVal;
            });
        }
    };

    bind('ad-name', 'preview-name', 'Имя питомца');
    bind('ad-breed', 'preview-breed', 'Порода');
    bind('ad-age', 'preview-age', 'Возраст');
    bind('ad-gender', 'preview-gender', 'Пол');
    bind('ad-city', 'preview-city', 'Город');

    const genderSelect = document.getElementById('ad-gender');
    if (genderSelect) {
        genderSelect.addEventListener('change', (e) => {
            const previewGender = document.getElementById('preview-gender');
            if (previewGender) previewGender.innerText = e.target.value;
        });
    }

    const priceInput = document.getElementById('ad-price');
    let adType = 'sell';

    function updatePrice() {
        if (!priceInput) return;
        const v = +priceInput.value;
        const previewPrice = document.getElementById('preview-price');
        if (previewPrice) {
            previewPrice.innerText = (adType === 'give' || !v) 
                ? 'В добрые руки' 
                : v.toLocaleString('ru-RU') + ' ₽';
        }
    }
    
    if (priceInput) {
        priceInput.addEventListener('input', updatePrice);
        updatePrice(); 
    }
    
    const typeBtns = document.getElementById('ad-type-buttons');
    if (typeBtns) {
        typeBtns.addEventListener('click', e => {
            if (e.target.tagName !== 'BUTTON') return;
            typeBtns.querySelectorAll('button').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            adType = e.target.dataset.type;
            
            if (adType === 'give') {
                if (priceInput) {
                    priceInput.value = 0;
                    priceInput.disabled = true;
                }
            } else {
                if (priceInput) priceInput.disabled = false;
            }
            updatePrice();
        });
    }

    let base64Photos = [];
    const photoGrid = document.getElementById('photo-grid');
    const fileInput = document.getElementById('ad-photos');

    if (fileInput) {
        document.addEventListener('click', (e) => {
            if (e.target.closest('.photo-add')) {
                fileInput.click();
            }
        });

        fileInput.addEventListener('change', () => {
            const files = Array.from(fileInput.files);
            let processed = 0;

            if (base64Photos.length + files.length > 10) {
                showToast('Максимум 10 фото', 'error');
                return;
            }

            files.forEach(file => {
                const reader = new FileReader();
                reader.onload = (event) => {
                    base64Photos.push(event.target.result);
                    processed++;
                    if (processed === files.length) {
                        fileInput.value = '';
                        renderPhotos();
                    }
                };
                reader.readAsDataURL(file);
            });
        });
    }

    function renderPhotos() {
        if (!photoGrid) return;
        photoGrid.innerHTML = '';
        
        base64Photos.forEach((src, i) => {
            const div = document.createElement('div');
            div.className = 'photo-item';
            div.innerHTML = `
                <img src="${src}">
                ${i === 0 ? '<span class="main-label">Главное фото</span>' : ''}
                <button class="btn-delete-photo" onclick="removePhoto(${i})">✕</button>
            `;
            photoGrid.appendChild(div);
        });
        
        if (base64Photos.length < 10) {
            const addDiv = document.createElement('div');
            addDiv.className = 'photo-add';
            addDiv.innerHTML = `
                <div class="add-icon">+</div>
                <div class="add-text">
                    <strong>Добавить фото</strong>
                    <span>Снимайте при дневном свете</span>
                </div>
            `;
            photoGrid.appendChild(addDiv);
        }
        
        const previewImg = document.getElementById('preview-photo');
        if (previewImg) {
            if (base64Photos.length) {
                previewImg.src = base64Photos[0];
                previewImg.style.objectFit = 'cover';
                previewImg.style.backgroundColor = 'transparent';
                previewImg.style.padding = '0';
            } else {
                previewImg.src = 'images/place.png';
                previewImg.style.objectFit = 'contain';
                previewImg.style.backgroundColor = '#E7DDD7';
                previewImg.style.padding = '20px';
            }
        }
    }
    
    window.removePhoto = (index) => {
        base64Photos.splice(index, 1);
        renderPhotos();
    };
    
    renderPhotos();

    const btnPublish = document.getElementById('btn-publish');
    if (btnPublish) {
        btnPublish.addEventListener('click', async () => {
            const rawAge = document.getElementById('ad-age') ? document.getElementById('ad-age').value.trim() : '';
            
            const data = {
                name: document.getElementById('ad-name') ? document.getElementById('ad-name').value.trim() : '',
                city: document.getElementById('ad-city') ? document.getElementById('ad-city').value.trim() : '',
                species: document.getElementById('ad-species') ? document.getElementById('ad-species').value : '',
                breed: document.getElementById('ad-breed') ? document.getElementById('ad-breed').value.trim() : '',
                age_months: parseAgeMonths(rawAge),
                age_text: rawAge,
                gender: document.getElementById('ad-gender') ? document.getElementById('ad-gender').value : '',
                price: adType === 'give' ? 0 : (document.getElementById('ad-price') ? (+document.getElementById('ad-price').value || 0) : 0),
                size: document.getElementById('ad-size') ? document.getElementById('ad-size').value : '',
                color: document.getElementById('ad-color') ? document.getElementById('ad-color').value.trim() : '',
                description: document.getElementById('ad-description') ? document.getElementById('ad-description').value.trim() : '',
                vet_passport: document.getElementById('ad-vet-passport') ? document.getElementById('ad-vet-passport').checked : false, 
                vaccinated: document.getElementById('ad-vaccinated') ? document.getElementById('ad-vaccinated').checked : false,   
                pedigree: document.getElementById('ad-pedigree') ? document.getElementById('ad-pedigree').checked : false,      
                photos: base64Photos
            };

            if (!data.name || !data.city) {
                showToast('Заполните имя питомца и город', 'error');
                return;
            }

            try {
                const res = await fetch(`/api/pets?userId=${user.id}`, {
                    method: 'POST', 
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data)
                });
                
                if (res.ok) {
                    const result = await res.json();
                    showToast('Объявление опубликовано!', 'success');
                    setTimeout(() => location.href = `profile.html?id=${result.id}`, 1000);
                } else {
                    const err = await res.json();
                    showToast('Ошибка сервера: ' + err.error, 'error');
                }
            } catch (e) {
                console.error(e);
                showToast('Ошибка подключения к серверу', 'error');
            }
        });
    }

    const btnClear = document.getElementById('btn-clear');
    if (btnClear) {
        btnClear.addEventListener('click', async () => {
            const isConfirmed = await confirm('Вы уверены, что хотите очистить все поля?');
            if (!isConfirmed) return;
            
            document.querySelectorAll('.create-form input[type="text"], .create-form input[type="number"], .create-form textarea').forEach(el => el.value = '');
            
            if (document.getElementById('ad-species')) document.getElementById('ad-species').selectedIndex = 0;
            if (document.getElementById('ad-gender')) document.getElementById('ad-gender').selectedIndex = 0;
            if (document.getElementById('ad-size')) document.getElementById('ad-size').selectedIndex = 0;
            
            base64Photos = [];
            renderPhotos();
            
            adType = 'sell';
            if (typeBtns) {
                typeBtns.querySelectorAll('button').forEach(b => b.classList.remove('active'));
                const sellBtn = typeBtns.querySelector('button[data-type="sell"]');
                if (sellBtn) sellBtn.classList.add('active');
            }
            if (priceInput) {
                priceInput.disabled = false;
                priceInput.value = 0;
            }
            
            if (document.getElementById('preview-name')) document.getElementById('preview-name').innerText = 'Имя питомца';
            if (document.getElementById('preview-price')) document.getElementById('preview-price').innerText = 'В добрые руки';
            if (document.getElementById('preview-breed')) document.getElementById('preview-breed').innerText = 'Порода';
            if (document.getElementById('preview-age')) document.getElementById('preview-age').innerText = 'Возраст';
            if (document.getElementById('preview-gender')) document.getElementById('preview-gender').innerText = 'Пол';
            if (document.getElementById('preview-city')) document.getElementById('preview-city').innerText = 'Город';
            
            const previewImg = document.getElementById('preview-photo');
            if (previewImg) {
                previewImg.src = 'images/place.png';
                previewImg.style.objectFit = 'contain';
                previewImg.style.backgroundColor = '#E7DDD7';
                previewImg.style.padding = '20px';
            }
        });
    }
});