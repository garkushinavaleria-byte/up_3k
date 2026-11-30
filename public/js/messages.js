document.addEventListener('DOMContentLoaded', async () => {
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if (!user) return location.href = 'login.html';

    const chatsEl = document.getElementById('chat-items');
    const emptyEl = document.getElementById('chat-empty');
    const activeEl = document.getElementById('chat-active');
    const nameEl = document.getElementById('active-chat-name');
    const context = document.getElementById('chat-pet-context');
    const divider = document.getElementById('chat-date-divider');
    const msgsEl = document.getElementById('chat-messages');

    let activeChat = null;     
    let allChats = [];
    let currentTab = 'all';
    let autoUpdateInterval = null;
    let lastMessageCount = 0;

    const getRandomAvatar = (id) => 'images/user.png'; 
    
    function getRandomPetPhoto(id, isDog = false) {
        const n = (id % 3) + 1;
        return isDog ? `images/dog${n}.jpg` : `images/cat${n}.jpg`;
    }

    const demoChat = {
        id: 999,
        name: 'Анна Смирнова',
        avatar_url: 'images/user.png', 
        preview: 'Да, завтра в 12:00 удобно!',
        time: '14:32',
        pet_id: 1,
        pet_name: 'Мило',
        pet_breed: 'Шотландская вислоухая',
        pet_photo: getRandomPetPhoto(1) 
    };

    async function loadChats(isAutoUpdate = false) {
        let dbChats = [];
        try {
            const res = await fetch('/api/chats?userId=' + user.id);
            if (res.ok) dbChats = await res.json();
        } catch (e) { console.error('Ошибка загрузки чатов', e); }

        const urlParams = new URLSearchParams(location.search);
        const toUserId = urlParams.get('to');
        const petIdParam = urlParams.get('pet_id');

        if (toUserId && !isAutoUpdate) {
            const existing = dbChats.find(c => c.id == toUserId);
            if (!existing) {
                try {
                    const createRes = await fetch('/api/chats', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            user1_id: user.id,
                            user2_id: +toUserId,
                            pet_id: petIdParam ? +petIdParam : null
                        })
                    });
                    if (createRes.ok) {
                        const userRes = await fetch('/api/me?userId=' + toUserId);
                        const owner = userRes.ok ? await userRes.json() : {};
                        
                        let petInfo = {};
                        if (petIdParam) {
                            const petRes = await fetch('/api/pets/' + petIdParam);
                            if (petRes.ok) petInfo = await petRes.json();
                        }

                        dbChats.unshift({
                            id: +toUserId,
                            name: owner.name || 'Владелец',
                            avatar_url: owner.avatar_url || getRandomAvatar(toUserId),
                            preview: 'Нет сообщений',
                            time: '',
                            pet_id: petIdParam ? +petIdParam : null,
                            pet_name: petInfo.name || null,
                            pet_breed: petInfo.breed || null,
                            pet_photo: petInfo.main_photo || (petIdParam ? getRandomPetPhoto(petIdParam, petInfo.species === 'Собака') : null)
                        });
                    }
                } catch (e) { console.error('Ошибка создания чата', e); }
            }
        }

        const currentIds = allChats.map(c => c.id).join(',');
        allChats = [demoChat, ...dbChats.filter(c => c.id != 999)];
        const newIds = allChats.map(c => c.id).join(',');

        if (currentIds !== newIds || !isAutoUpdate) {
            renderChats();
        }

        if (!isAutoUpdate) {
            window.history.replaceState({}, '', 'messages.html');
            if (toUserId) {
                const el = document.querySelector(`.chat-item[data-id="${toUserId}"]`);
                if (el) openChat(toUserId, el.dataset.name, el);
            }
        }
    }

    function renderChats() {
        let filteredChats = allChats;

        if (!filteredChats.length) {
            chatsEl.innerHTML = '<p style="color:#7a6b66; font-size:13px; text-align:center; margin-top:20px;">Нет чатов</p>';
            return;
        }

        chatsEl.innerHTML = filteredChats.map(c => {
            const avatarSrc = (c.id == 999 || !c.avatar_url) ? 'images/user.png' : c.avatar_url;
            const isActive = activeChat == c.id ? 'active' : '';
            
            return `
                <div class="chat-item ${isActive}" data-id="${c.id}" data-name="${c.name}" style="position: relative;">
                    <div class="avatar">
                        <img src="${avatarSrc}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" onerror="this.src='images/user.png'">
                    </div>
                    <div class="chat-info" style="padding-right: 20px;">
                        <div class="chat-name">${c.name}</div>
                        <div class="chat-pet">${c.pet_name ? c.pet_name : ''}</div>
                        <div class="chat-preview">${c.preview || ''}</div>
                    </div>
                    <div style="display: flex; flex-direction: column; align-items: flex-end;">
                        <div class="chat-time">${c.time || ''}</div>
                    </div>
                </div>
            `;
        }).join('');

        chatsEl.querySelectorAll('.chat-item').forEach(el => {
            el.addEventListener('click', (e) => {
                openChat(el.dataset.id, el.dataset.name, el);
            });
        });
    }

    async function loadMessages(isAutoUpdate = false) {
        if (!activeChat || activeChat == 999) return;

        try {
            const res = await fetch(`/api/messages/${user.id}/${activeChat}`);
            const msgs = res.ok ? await res.json() : [];

            if (!msgs.length) {
                if (!isAutoUpdate) {
                    if (divider) divider.style.display = 'none';
                    msgsEl.innerHTML = '<p style="text-align:center; color:#7a6b66; margin-top:20px;">Нет сообщений. Напишите первым!</p>';
                    lastMessageCount = 0;
                }
                return;
            }

            if (isAutoUpdate && msgs.length === lastMessageCount) {
                return;
            }

            const isScrolledToBottom = msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight < 50;

            if (divider) divider.style.display = 'block';
            
            msgsEl.innerHTML = msgs.map(m => `
                <div class="message ${m.sender_id === user.id ? 'outgoing' : 'incoming'}" data-msg-id="${m.id}">
                    ${m.text}
                    <span class="msg-time">${new Date(m.created_at).toLocaleTimeString('ru-RU', {hour:'2-digit',minute:'2-digit'})}</span>
                    ${m.sender_id === user.id ? `<button class="btn-delete-msg" data-id="${m.id}" title="Удалить сообщение">✕</button>` : ''}
                </div>
            `).join('');

            lastMessageCount = msgs.length;

            msgsEl.querySelectorAll('.btn-delete-msg').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    deleteMessage(btn.dataset.id);
                });
            });

            if (!isAutoUpdate || isScrolledToBottom) {
                msgsEl.scrollTop = msgsEl.scrollHeight;
            }

            const chatInfo = allChats.find(c => c.id == activeChat);
            if (chatInfo && msgs.length > 0) {
                const lastMsg = msgs[msgs.length - 1];
                chatInfo.preview = lastMsg.text;
                chatInfo.time = new Date(lastMsg.created_at).toLocaleTimeString('ru-RU', {hour:'2-digit',minute:'2-digit'});
                renderChats();
            }
        } catch (e) {
            if (!isAutoUpdate) msgsEl.innerHTML = '<p style="text-align:center; color:#a33;">Ошибка загрузки сообщений</p>';
        }
    }

    async function deleteMessage(msgId) {
        const isConfirmed = await confirm('Удалить это сообщение?');
        if (!isConfirmed) return;

        try {
            const res = await fetch(`/api/messages/${msgId}?userId=${user.id}`, {
                method: 'DELETE'
            });

            if (res.ok) {
                const msgEl = msgsEl.querySelector(`.message[data-msg-id="${msgId}"]`);
                if (msgEl) {
                    msgEl.remove();
                    lastMessageCount--;
                }
                
                if (msgsEl.children.length === 0) {
                    msgsEl.innerHTML = '<p style="text-align:center; color:#7a6b66; margin-top:20px;">Нет сообщений. Напишите первым!</p>';
                    if (divider) divider.style.display = 'none';
                }
            } else {
                const err = await res.json();
                showToast('Ошибка удаления: ' + (err.error || 'Неизвестно'));
            }
        } catch (e) {
            showToast('Ошибка сети при удалении сообщения');
        }
    }

    async function openChat(id, name, el) {
        activeChat = id;
        lastMessageCount = 0;
        
        document.querySelectorAll('.chat-item').forEach(i => i.classList.remove('active'));
        if (el) el.classList.add('active');

        if (emptyEl) emptyEl.style.display = 'none';
        if (activeEl) activeEl.style.display = 'flex';
        if (nameEl) nameEl.innerText = name;

        const activeHeaderAvatar = document.querySelector('.chat-active-header .avatar');
        const currentChatInfo = allChats.find(c => c.id == id);
        
        if (activeHeaderAvatar) {
            const imgSrc = currentChatInfo?.avatar_url || getRandomAvatar(id);
            activeHeaderAvatar.innerHTML = `<img src="${imgSrc}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" onerror="this.src='images/place.png'">`;
        }
    
        if (currentChatInfo && currentChatInfo.pet_name && context) {
            context.style.display = 'flex';
            document.getElementById('chat-pet-name').innerText = `${currentChatInfo.pet_name} · ${currentChatInfo.pet_breed || ''}`;
            document.getElementById('chat-pet-age').innerText = `Посмотреть объявление`;
            
            const petPhoto = currentChatInfo.pet_photo || getRandomPetPhoto(currentChatInfo.pet_id);
            document.getElementById('chat-pet-img').src = petPhoto;
            document.getElementById('chat-pet-img').onerror = function() { this.src = 'images/place.png'; };
            
            document.getElementById('chat-pet-link').onclick = () => {
                location.href = `profile.html?id=${currentChatInfo.pet_id}`;
            };
        } else if (context) {
            context.style.display = 'none';
        }

        if (id == 999) {
            if (divider) divider.style.display = 'block';
            if (msgsEl) {
                msgsEl.innerHTML = `
                    <div class="message incoming">Здравствуйте! Мило ещё ищет дом? Подскажите, пожалуйста, сделаны ли прививки?<span class="msg-time">14:24</span></div>
                    <div class="message outgoing">Здравствуйте! Да, малыш пока с нами. Все прививки по возрасту сделаны, ветпаспорт есть.<span class="msg-time">14:26 ✓✓</span><button class="btn-delete-msg" data-id="demo1" title="Удалить">✕</button></div>
                    <div class="message incoming">Какой чудесный! Можно познакомиться с ним завтра?<span class="msg-time">14:28</span></div>
                    <div class="message outgoing">Конечно! Мы в Москве, рядом с м. Сокол. Вам будет удобно завтра в 12:00?<span class="msg-time">14:30 ✓✓</span><button class="btn-delete-msg" data-id="demo2" title="Удалить">✕</button></div>
                    <div class="message incoming">Да, завтра в 12:00 удобно!<span class="msg-time">14:32</span></div>
                `;
                msgsEl.scrollTop = msgsEl.scrollHeight;

                msgsEl.querySelectorAll('.btn-delete-msg').forEach(btn => {
                    btn.addEventListener('click', async (e) => {
                        e.stopPropagation();
                        const isConfirmed = await confirm('Удалить это сообщение?');
                        if (isConfirmed) {
                            btn.closest('.message').remove();
                        }
                    });
                });
            }
        } else {
            await loadMessages();
        }
    }

    async function autoUpdate() {
        if (document.hidden) return;
        await loadChats(true);
        if (activeChat && activeChat != 999) {
            await loadMessages(true);
        }
    }

    if (autoUpdateInterval) clearInterval(autoUpdateInterval);
    autoUpdateInterval = setInterval(autoUpdate, 3000);

    document.getElementById('btn-send-msg').addEventListener('click', async () => {
        const input = document.getElementById('msg-input');
        const text = input.value.trim();
        if (!text || !activeChat) return;

        const time = new Date().toLocaleTimeString('ru-RU', {hour:'2-digit',minute:'2-digit'});

        if (msgsEl.innerHTML.includes('Нет сообщений')) {
            msgsEl.innerHTML = '';
            if (divider) divider.style.display = 'block';
        }

        const tempId = 'temp_' + Date.now();

        msgsEl.insertAdjacentHTML('beforeend', `
            <div class="message outgoing" data-msg-id="${tempId}">
                ${text}
                <span class="msg-time">${time}</span>
                <button class="btn-delete-msg" data-id="${tempId}" title="Удалить">✕</button>
            </div>
        `);
        
        lastMessageCount++;

        const newBtn = msgsEl.querySelector(`.message[data-msg-id="${tempId}"] .btn-delete-msg`);
        if (newBtn) {
            newBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                deleteMessage(tempId);
            });
        }

        input.value = '';
        msgsEl.scrollTop = msgsEl.scrollHeight;

        const chatInfo = allChats.find(c => c.id == activeChat);
        if (chatInfo) {
            chatInfo.preview = text;
            chatInfo.time = time;
            renderChats();
        }

        if (activeChat != 999) {
            try {
                const currentPetId = chatInfo ? chatInfo.pet_id : null;
                const res = await fetch('/api/messages', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ 
                        sender_id: user.id, 
                        receiver_id: +activeChat, 
                        text: text,
                        pet_id: currentPetId 
                    })
                });

                if (res.ok) {
                    const savedMsg = await res.json();
                    const el = msgsEl.querySelector(`.message[data-msg-id="${tempId}"]`);
                    if (el) {
                        el.dataset.msgId = savedMsg.id;
                        const btn = el.querySelector('.btn-delete-msg');
                        if (btn) btn.dataset.id = savedMsg.id;
                    }
                }
            } catch (e) { console.error('Ошибка отправки', e); }
        }
    });

    const btnAttach = document.getElementById('btn-attach-file');
    const fileInput = document.getElementById('chat-file-input');

    if (btnAttach && fileInput) {
        btnAttach.addEventListener('click', () => {
            if (!activeChat) {
                showToast('Сначала выберите чат');
                return;
            }
            fileInput.click();
        });

        fileInput.addEventListener('change', () => {
            const file = fileInput.files[0];
            if (!file) return;

            if (file.size > 5 * 1024 * 1024) {
                showToast('Файл слишком большой. Максимум 5 МБ.');
                fileInput.value = '';
                return;
            }

            const reader = new FileReader();
            reader.onload = async (e) => {
                const base64Url = e.target.result;
                const time = new Date().toLocaleTimeString('ru-RU', {hour:'2-digit',minute:'2-digit'});

                if (msgsEl.innerHTML.includes('Нет сообщений')) {
                    msgsEl.innerHTML = ''; 
                    if (divider) divider.style.display = 'block';
                }

                let fileHtml = '';
                if (file.type.startsWith('image/')) {
                    fileHtml = `<img src="${base64Url}" alt="Вложение" style="max-width:100%; border-radius:8px;">`;
                } else {
                    fileHtml = `<a href="${base64Url}" download="${file.name}" class="message-file">${file.name}</a>`;
                }

                const tempId = 'temp_' + Date.now();

                msgsEl.insertAdjacentHTML('beforeend', `
                    <div class="message outgoing" data-msg-id="${tempId}">
                        ${fileHtml}
                        <span class="msg-time">${time}</span>
                        <button class="btn-delete-msg" data-id="${tempId}" title="Удалить">✕</button>
                    </div>
                `);
                
                lastMessageCount++;

                const newBtn = msgsEl.querySelector(`.message[data-msg-id="${tempId}"] .btn-delete-msg`);
                if (newBtn) {
                    newBtn.addEventListener('click', (ev) => {
                        ev.stopPropagation();
                        deleteMessage(tempId);
                    });
                }

                msgsEl.scrollTop = msgsEl.scrollHeight;
                fileInput.value = ''; 

                const chatInfo = allChats.find(c => c.id == activeChat);
                if (chatInfo) {
                    chatInfo.preview = `Файл: ${file.name}`;
                    chatInfo.time = time;
                    renderChats();
                }

                if (activeChat != 999) {
                    const currentPetId = chatInfo ? chatInfo.pet_id : null;
                    const res = await fetch('/api/messages', {
                        method: 'POST', headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ 
                            sender_id: user.id, 
                            receiver_id: +activeChat, 
                            text: `Прикреплен файл: ${file.name}`,
                            pet_id: currentPetId 
                        })
                    });

                    if (res.ok) {
                        const savedMsg = await res.json();
                        const el = msgsEl.querySelector(`.message[data-msg-id="${tempId}"]`);
                        if (el) {
                            el.dataset.msgId = savedMsg.id;
                            const btn = el.querySelector('.btn-delete-msg');
                            if (btn) btn.dataset.id = savedMsg.id;
                        }
                    }
                }
            };
            reader.readAsDataURL(file);
        });
    }

    document.getElementById('msg-input').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') document.getElementById('btn-send-msg').click();
    });

    loadChats();
});