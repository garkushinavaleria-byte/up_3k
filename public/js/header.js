document.addEventListener('DOMContentLoaded', () => {
    const user = JSON.parse(localStorage.getItem('user') || 'null');

    const nameEl = document.getElementById('header-user-name');
    const avatarEl = document.getElementById('header-user-avatar');

    const displayName = (user && user.name) ? user.name : 'Пользователь';
    if (nameEl) nameEl.innerText = displayName;

    if (avatarEl) {
    const avatarSrc = (user && user.avatar_url && user.avatar_url !== 'null') ? user.avatar_url : 'images/user.png';
        avatarEl.innerHTML = `
            <img src="${avatarSrc}" 
                style="width:100%;height:100%;object-fit:cover;border-radius:50%;" 
                alt="${displayName}"
                onerror="this.src='images/user.png'">
        `;
    }

    const nav = document.querySelector('.main-nav');
    if (!nav) return;

    if (user && user.role === 'admin' && !document.getElementById('nav-admin')) {
        const adminLink = document.createElement('a');
        adminLink.href = 'admin.html';
        adminLink.className = 'nav-link';
        adminLink.id = 'nav-admin';
        adminLink.innerText = '⚙️ Админка';
        
        const createBtn = nav.querySelector('.btn-create');
        if (createBtn) {
            nav.insertBefore(adminLink, createBtn);
        } else {
            nav.appendChild(adminLink);
        }
    }

    const currentPath = window.location.pathname.split('/').pop() || 'catalog.html';
    
    nav.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
    });

    nav.querySelectorAll('.nav-link').forEach(link => {
        const linkPath = link.getAttribute('href');
        if (linkPath === currentPath) {
            link.classList.add('active');
        }
    });
});