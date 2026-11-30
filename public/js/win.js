(function() {
    function createContainers() {
        if (!document.getElementById('custom-modal-container')) {
            const modalDiv = document.createElement('div');
            modalDiv.id = 'custom-modal-container';
            document.body.appendChild(modalDiv);
        }
    }

    function showModal(type, message, defaultValue = '') {
        return new Promise((resolve) => {
            createContainers();
            const container = document.getElementById('custom-modal-container');
            
            const overlay = document.createElement('div');
            overlay.className = 'custom-modal-overlay';
            
            const box = document.createElement('div');
            box.className = 'custom-modal-box';
            
            let contentHtml = `<div class="custom-modal-text">${message}</div>`;
            
            if (type === 'prompt') {
                contentHtml += `<input type="text" class="custom-modal-input" id="modal-prompt-input" value="${defaultValue || ''}">`;
            }

            if (type === 'alert') {
                contentHtml += `
                    <div class="custom-modal-actions">
                        <button class="custom-btn-ok" id="modal-btn-ok">ОК</button>
                    </div>
                `;
            } else {
                contentHtml += `
                    <div class="custom-modal-actions">
                        <button class="custom-btn-yes" id="modal-btn-yes">Да</button>
                        <button class="custom-btn-no" id="modal-btn-no">Отмена</button>
                    </div>
                `;
            }
            
            box.innerHTML = contentHtml;
            overlay.appendChild(box);
            container.appendChild(overlay);
            
            setTimeout(() => overlay.classList.add('show'), 10);

            const close = (value) => {
                overlay.classList.remove('show');
                setTimeout(() => overlay.remove(), 200);
                resolve(value);
            };

            if (type === 'alert') {
                const btnOk = box.querySelector('#modal-btn-ok');
                btnOk.focus();
                btnOk.onclick = () => close(true);
                document.addEventListener('keydown', function handler(e) {
                    if (e.key === 'Enter') { close(true); document.removeEventListener('keydown', handler); }
                });
            } else {
                box.querySelector('#modal-btn-yes').onclick = () => {
                    if (type === 'prompt') {
                        close(document.getElementById('modal-prompt-input').value);
                    } else {
                        close(true);
                    }
                };
                box.querySelector('#modal-btn-no').onclick = () => close(type === 'prompt' ? null : false);
                
                if (type === 'prompt') {
                    const input = box.querySelector('#modal-prompt-input');
                    input.focus();
                    input.select();
                    input.addEventListener('keydown', (e) => {
                        if (e.key === 'Enter') box.querySelector('#modal-btn-yes').click();
                    });
                }
            }
        });
    }

    window.showToast = function(message) {
        showModal('alert', message);
    };

    window.alert = function(message) {
        showModal('alert', message);
    };

    window.confirm = function(message) {
        return showModal('confirm', message);
    };

    window.prompt = function(message, defaultValue) {
        return showModal('prompt', message, defaultValue);
    };
})();