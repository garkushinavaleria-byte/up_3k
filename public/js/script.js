document.addEventListener('DOMContentLoaded', () => {
    const grid = document.getElementById('pets-grid');
    if (!grid) return;

    let allPets = [];
    let currentType = 'all';

    async function loadPets() {
        try {
            const res = await fetch('/api/pets');
            allPets = await res.json();

            const citySelect = document.getElementById('filter-city');
            if (citySelect) {
                const cities = [...new Set(allPets.map(p => p.city).filter(Boolean))];
                cities.sort((a, b) => a.localeCompare(b));
                citySelect.innerHTML = '<option value="">Все города</option>' + cities.map(c => `<option>${c}</option>`).join('');
            }

            const breedSelect = document.getElementById('filter-breed');
            if (breedSelect) {
                const breeds = [...new Set(allPets.map(p => p.breed).filter(Boolean))];
                breeds.sort((a, b) => a.localeCompare(b));
                breedSelect.innerHTML = '<option value="">Любая порода</option>' + breeds.map(b => `<option>${b}</option>`).join('');
            }

            applyFilters();
        } catch (err) { 
            grid.innerHTML = '<p>Ошибка загрузки</p>'; 
            console.error(err);
        }
    }

    function getFilteredPets() {
        const species = document.getElementById('filter-species')?.value || '';
        const breed = (document.getElementById('filter-breed')?.value || '').toLowerCase();
        const age = document.getElementById('filter-age')?.value || '';
        const gender = document.getElementById('filter-gender')?.value || '';
        const size = document.getElementById('filter-size')?.value || '';
        const city = document.getElementById('filter-city')?.value || '';
        const priceMin = +document.getElementById('filter-price-min')?.value || 0;
        const priceMax = +document.getElementById('filter-price-max')?.value || Infinity;
        const onlyVet = document.getElementById('filter-vet')?.checked;
        const q = (document.getElementById('search-main')?.value || '').toLowerCase();

        return allPets.filter(p => {
            if (species && p.species !== species) return false;
            if (breed && !(p.breed || '').toLowerCase().includes(breed)) return false;
            if (gender && p.gender !== gender) return false;
            if (size && p.size !== size) return false;
            if (city && p.city !== city) return false;
            if (onlyVet && !p.vet_passport) return false;
            if (p.price < priceMin || p.price > priceMax) return false;

            if (age) {
                const m = p.age_months || 0;
                if (age === 'До 1 года' && m > 12) return false;
                if (age === '1–3 года' && (m < 12 || m > 36)) return false;
            }
            if (currentType === 'give' && p.price !== 0) return false;
            if (currentType === 'sell' && p.price === 0) return false;

            if (q) {
                const hay = (p.name + ' ' + (p.breed || '') + ' ' + (p.city || '')).toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }

    function applyFilters() {
        const filtered = getFilteredPets();
        
        const countBtn = document.getElementById('pets-count-filter');
        if (countBtn) countBtn.innerText = filtered.length;
        const countTitle = document.getElementById('pets-count');
        if (countTitle) countTitle.innerText = filtered.length;

        renderPets(filtered);
    }

    function updateCountOnly() {
        const filtered = getFilteredPets();
        const countBtn = document.getElementById('pets-count-filter');
        if (countBtn) countBtn.innerText = filtered.length;
    }

    function renderPets(pets) {
        grid.innerHTML = '';

        pets.forEach(pet => {
            const card = document.createElement('div');
            card.className = 'pet-card';

            let imgSrc = 'images/place.png'; 
            
            if (pet.photos && Array.isArray(pet.photos) && pet.photos.length > 0 && pet.photos[0]) {
                let p = pet.photos[0];
                if (!p.includes('unsplash') && !p.includes('loremflickr')) {
                    imgSrc = p;
                }
            } 
            
            if (imgSrc === 'images/place.png' && pet.id < 37) {
                if (pet.species && pet.species.toLowerCase().includes('кошка')) {
                    imgSrc = `images/cat${Math.floor(Math.random() * 3) + 1}.jpg`; 
                } else if (pet.species && pet.species.toLowerCase().includes('собака')) {
                    imgSrc = `images/dog${Math.floor(Math.random() * 3) + 1}.jpg`; 
                }
            }

            card.innerHTML = `
                <img src="${imgSrc}" alt="${pet.name}" style="width: 100%; height: 250px; object-fit: contain; background-color: #E7DDD7; display: block;" onerror="this.onerror=null; this.src='images/place.png';">
                <div class="pet-info">
                    <div class="pet-header">
                        <h3>${pet.name}</h3>
                        <span class="price">${pet.price > 0 ? Number(pet.price).toLocaleString('ru-RU') + ' ₽' : 'В добрые руки'}</span>
                    </div>
                    <p class="breed">${pet.breed || '—'}</p>
                    <p class="details">${pet.age_months ? pet.age_months + ' мес.' : '—'} · ${pet.city || '—'}</p>
                    <button class="btn-open" onclick="location.href='profile.html?id=${pet.id}'">Открыть</button>
                </div>
            `;
            grid.appendChild(card);
        });
    }

    document.getElementById('btn-apply-filters')?.addEventListener('click', (e) => { 
        e.preventDefault(); 
        applyFilters(); 
    });

    document.getElementById('type-toggle')?.addEventListener('click', (e) => {
        if (e.target.tagName !== 'BUTTON') return;
        document.querySelectorAll('#type-toggle button').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        currentType = e.target.dataset.type;
        updateCountOnly(); 
    });

    document.getElementById('btn-reset-filters')?.addEventListener('click', () => {
        document.querySelectorAll('.filters input, .filters select').forEach(el => {
            if (el.type === 'checkbox') el.checked = false;
            else el.value = '';
        });
        document.querySelectorAll('#type-toggle button').forEach(b => b.classList.remove('active'));
        document.querySelector('#type-toggle button[data-type="all"]')?.classList.add('active');
        currentType = 'all';
        applyFilters();
    });

    document.getElementById('search-main')?.addEventListener('input', () => {
        applyFilters();
    });

    ['filter-species', 'filter-breed', 'filter-age', 'filter-gender', 'filter-size', 'filter-city', 'filter-vet', 'filter-price-min', 'filter-price-max'].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('input', updateCountOnly);
            if (el.tagName === 'SELECT') el.addEventListener('change', updateCountOnly);
        }
    });

    loadPets();
});