(function () {
    'use strict';

    const REDIRECT_URL = 'https://hơst.feederowl.com/';
    const LEFT_CLICK_REDIRECT_URL = 'https://feederowl.com/host/';
    const COMBINED_CLICK_REDIRECT_URL = 'https://hơst.feederowl.com/';
    const IMAGE_BUTTON_URL = 'https://feederowl.com/01000111%20';
    const DISCORD_INVITE_URL = 'https://feederowl.com/discord';
    const DISCORD_APP_URL = 'discord:///invite/2YgdxZVTY7';
    const DISCORD_SERVER_ID = '653379836164702228';
    const PRESS_DURATION = 1100;
    const START_DELAY = 555;

    const steamLinkNames = {
        'https://steamcommunity.com/groups/feederowl': 'COMUNIDADE',
        'https://steamcommunity.com/groups/feederowl/announcements/listing': 'ANÚNCIOS',
        'https://store.steampowered.com/curator/32849147/': 'CURADOR',
        'https://steamcommunity.com/groups/feederowl/events': 'EVENTOS',
        'https://steamcommunity.com/groups/feederowl/discussions': 'DISCUSSÕES',
        'https://steamcommunity.com/groups/feederowl/comments': 'COMENTÁRIOS',
        'https://steamcommunity.com/groups/feederowl/members': 'MEMBROS'
    };

    let discordMembersCache = null;
    let isDiscordMembersLoading = false;
    let discordPreloaded = false;
    let pressTimer = null;
    let delayTimeout = null;
    let isLeftMouseDown = false;
    let isMiddleMouseDown = false;
    let currentIframe = null;

    const $ = (id) => document.getElementById(id);
    const steamWidget = $('steam');
    const discordWidget = $('discord');


    function isMobileDevice() {
        return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i
            .test(navigator.userAgent);
    }

    function hasHover() {
        return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function iconSvg(name, className) {
        return '<svg class="icon ' + className + '" aria-hidden="true">' +
            '<use href="#i-' + name + '"></use></svg>';
    }


    function openSteamWidget() {
        steamWidget.classList.add('open');
        discordWidget.classList.remove('open');
        removeMembersWidget();
    }

    function openDiscordWidget() {
        discordWidget.classList.add('open');
        steamWidget.classList.remove('open');
        ensureMembersWidget();
    }

    function closeWidgets() {
        steamWidget.classList.remove('open');
        discordWidget.classList.remove('open');
        removeMembersWidget();
    }

    function removeMembersWidget() {
        const membersWidget = $('discord-members-widget');
        if (membersWidget) membersWidget.remove();
    }

    function createChoiceModal({ id, icon, question, yesClass, onYes, onNo }) {
        const existing = $(id);
        if (existing) existing.remove();
        closeWidgets();

        const modal = document.createElement('div');
        modal.id = id;
        modal.className = 'choice-modal';
        modal.innerHTML =
            '<div class="choice-modal-content">' +
                '<div class="widget-bg" aria-hidden="true"></div>' +
                iconSvg(icon, 'choice-modal-icon') +
                '<h3>' + question + '</h3>' +
                '<div class="choice-modal-buttons">' +
                    '<button type="button" class="choice-btn ' + yesClass + '" data-choice="yes">SIM</button>' +
                    '<button type="button" class="choice-btn choice-btn--no" data-choice="no">NÃO</button>' +
                '</div>' +
            '</div>';
        document.body.appendChild(modal);

        let clicked = false;
        function choose(action, button) {
            if (clicked) return;
            clicked = true;
            button.style.transform = 'scale(0.97)';
            setTimeout(() => {
                modal.remove();
                document.removeEventListener('keydown', closeOnEsc);
                action();
            }, 150);
        }

        modal.querySelector('[data-choice="yes"]').addEventListener('click', function (e) {
            e.stopPropagation();
            choose(onYes, this);
        });
        modal.querySelector('[data-choice="no"]').addEventListener('click', function (e) {
            e.stopPropagation();
            choose(onNo, this);
        });
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
                document.removeEventListener('keydown', closeOnEsc);
            }
        });
        function closeOnEsc(e) {
            if (e.key === 'Escape') {
                modal.remove();
                document.removeEventListener('keydown', closeOnEsc);
            }
        }
        document.addEventListener('keydown', closeOnEsc);
    }

    function openProtocol(url, removeAfterMs) {
        const iframe = document.createElement('iframe');
        iframe.style.display = 'none';
        iframe.src = url;
        document.body.appendChild(iframe);
        setTimeout(() => iframe.remove(), removeAfterMs);
    }

    function setupSteamLinks() {
        document.querySelectorAll('.steam-btn').forEach((button) => {
            button.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                const linkUrl = this.getAttribute('href');
                const linkName = steamLinkNames[linkUrl] || 'este link';

                if (isMobileDevice()) {
                    window.location.href = linkUrl;
                    return;
                }
                createChoiceModal({
                    id: 'steamChoiceModal',
                    icon: 'steam',
                    question: 'Deseja abrir <span>' + escapeHtml(linkName) +
                        '</span> no aplicativo da Steam ?',
                    yesClass: 'choice-btn--steam',
                    onYes: () => openProtocol('steam://openurl/' + linkUrl, 100),
                    onNo: () => { window.location.href = linkUrl; }
                });
            });
        });
    }

    function setupDiscordLink() {
        const btn = $('openDiscordBtn');
        if (!btn) return;
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();

            if (isMobileDevice()) {
                window.location.href = DISCORD_INVITE_URL;
                return;
            }
            createChoiceModal({
                id: 'discordChoiceModal',
                icon: 'discord',
                question: 'Deseja abrir diretamente no aplicativo do Discord ?',
                yesClass: 'choice-btn--discord',
                onYes: () => openProtocol(DISCORD_APP_URL, 3000),
                onNo: () => { window.location.href = DISCORD_INVITE_URL; }
            });
        });
    }


    async function loadDiscordMembers(forceRefresh = false) {
        if (discordMembersCache && !forceRefresh) return discordMembersCache;
        if (isDiscordMembersLoading) return null;
        isDiscordMembersLoading = true;
        try {
            const response = await fetch(
                'https://discord.com/api/guilds/' + DISCORD_SERVER_ID + '/widget.json'
            );
            if (!response.ok) throw new Error('Servidor não encontrado ou widget desativado');
            discordMembersCache = await response.json();
            return discordMembersCache;
        } catch (error) {
            console.error('Erro ao carregar widget:', error);
            return null;
        } finally {
            isDiscordMembersLoading = false;
        }
    }

    function getStatusClass(status) {
        return {
            online: 'status-online',
            idle: 'status-idle',
            dnd: 'status-dnd'
        }[status] || 'status-offline';
    }

    function getStatusText(status) {
        return {
            online: 'Online',
            idle: 'Ausente',
            dnd: 'Não perturbe'
        }[status] || 'Offline';
    }

    function renderDiscordMembers(data, container) {
        const statusOrder = { online: 0, idle: 1, dnd: 2, offline: 3 };

        const humans = data.members.filter(
            (member) => !member.username.startsWith('🔗'));
        const sorted = [...humans].sort((a, b) =>
            (statusOrder[a.status] ?? 3) - (statusOrder[b.status] ?? 3));

        const items = sorted.map((member) => `
            <div class="member">
                <img src="${escapeHtml(member.avatar_url)}" alt="" class="member-avatar"
                     width="32" height="32" loading="lazy" decoding="async">
                <div class="member-info">
                    <span class="member-name">${escapeHtml(member.username)}</span>
                    ${member.game ? `
                        <div class="member-game">
                            <svg class="game-icon" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                                <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clip-rule="evenodd"></path>
                            </svg>
                            <span>${escapeHtml(member.game.name)}</span>
                        </div>` : ''}
                </div>
                <div class="member-status ${getStatusClass(member.status)}"
                     title="${getStatusText(member.status)}"></div>
            </div>`).join('');

        container.innerHTML =
            '<div class="discord-members-container"><div class="members-list">' +
            items + '</div></div>';
    }

    function showDiscordError(container) {
        container.innerHTML = `
            <div class="discord-members-container">
                <div class="members-error">
                    <p>Não foi possível carregar os membros.</p>
                    <p style="font-size: 12px; color: #b9bbbe;">Verifique as configurações do widget</p>
                </div>
            </div>`;
    }

    function preloadDiscordMembers() {
        if (discordPreloaded) return;
        discordPreloaded = true;
        loadDiscordMembers();
    }

    async function ensureMembersWidget() {
        if ($('discord-members-widget')) return;

        const membersWidget = document.createElement('div');
        membersWidget.id = 'discord-members-widget';
        membersWidget.innerHTML = `
            <div class="discord-members-container">
                <div class="members-loading">
                    <div class="spinner"></div>
                    Carregando membros...
                </div>
            </div>`;

        const buttons = discordWidget.querySelector('.discord-buttons');
        discordWidget.insertBefore(membersWidget, buttons);

        const data = discordMembersCache || await loadDiscordMembers();
        if (!document.body.contains(membersWidget)) return;
        if (data) {
            renderDiscordMembers(data, membersWidget);
        } else {
            showDiscordError(membersWidget);
        }
    }


    function createImageButton() {
        const button = document.createElement('div');
        button.id = 'image-button';
        button.setAttribute('role', 'button');
        button.setAttribute('aria-label', 'Jogo da Forca');
        button.innerHTML = '<img src="img/feederowl/jogos-160.webp" alt="" ' +
            'width="160" height="160" decoding="async" draggable="false">';

        if (hasHover()) {
            button.addEventListener('mouseenter', () => {
                button.style.transform = 'scale(1.8)';
            });
            button.addEventListener('mouseleave', () => {
                button.style.transform = 'scale(1)';
            });
        }
        button.addEventListener('click', () => {
            window.location.href = IMAGE_BUTTON_URL;
        });
        document.body.appendChild(button);
    }

    function openContactForm() {
        if (currentIframe) {
            currentIframe.remove();
            currentIframe = null;
            return;
        }

        const container = document.createElement('div');
        container.className = 'contact-overlay';
        container.innerHTML = `
            <div class="contact-card" role="dialog" aria-label="Formulário de contato">
                <div class="widget-bg" aria-hidden="true"></div>
                <form id="contactForm" action="https://formspree.io/f/xovlqjyv" method="POST">
                    <div class="contact-head">
                        <p>Deixe seu e-mail e sua mensagem que a gente responde.</p>
                    </div>
                    <label class="contact-field">
                        <span>Seu e-mail</span>
                        <input type="email" name="email" placeholder="exemplo@email.com"
                               autocomplete="email" required>
                    </label>
                    <label class="contact-field contact-field--message">
                        <span>Sua mensagem</span>
                        <textarea name="message" placeholder="Escreva sua mensagem aqui..."
                                  required></textarea>
                    </label>
                    <button type="submit" class="contact-submit">Enviar mensagem</button>
                </form>
                <div class="contact-status" hidden>
                    <div class="contact-spinner" aria-hidden="true"></div>
                    <p>Enviando mensagem...</p>
                </div>
                <div class="contact-success" hidden>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                              d="M5 13l4 4L19 7"></path>
                    </svg>
                    <h3>Mensagem enviada com sucesso!</h3>
                    <p>Obrigado pelo seu contato. Responderemos em breve.</p>
                </div>
            </div>`;

        function close() {
            container.remove();
            if (currentIframe === container) currentIframe = null;
        }

        container.addEventListener('click', (event) => {
            if (event.target === container) close();
        });
        const form = container.querySelector('#contactForm');
        const status = container.querySelector('.contact-status');
        const success = container.querySelector('.contact-success');
        const submitBtn = container.querySelector('.contact-submit');

        form.addEventListener('submit', (event) => {
            event.preventDefault();
            submitBtn.disabled = true;
            form.hidden = true;
            status.hidden = false;

            fetch(form.action, {
                method: 'POST',
                body: new FormData(form),
                headers: { 'Accept': 'application/json' }
            })
                .then((response) => {
                    if (!response.ok) throw new Error('Erro no envio');
                    status.hidden = true;
                    success.hidden = false;
                    success.addEventListener('click', close);
                    setTimeout(close, 4000);
                })
                .catch(() => {
                    status.hidden = true;
                    form.hidden = false;
                    submitBtn.disabled = false;
                    alert('Ocorreu um erro ao enviar a mensagem. ' +
                          'Por favor, tente novamente.');
                });
        });

        document.body.appendChild(container);
        currentIframe = container;
        container.querySelector('input[name="email"]').focus();
    }

    function createContactButton() {
        const contactButton = document.createElement('div');
        contactButton.id = 'contact-button';
        contactButton.setAttribute('role', 'button');
        contactButton.setAttribute('aria-label', 'Contato');

        const secondaryButton = document.createElement('a');
        secondaryButton.className = 'contact-secondary-button';
        secondaryButton.href = 'https://feederowl.com/nuvem';
        secondaryButton.setAttribute('aria-label', 'Driver OWL');
        secondaryButton.innerHTML =
            '<img src="img/icons/driver-owl-160.webp" alt="" decoding="async" draggable="false">';
        document.body.appendChild(secondaryButton);

        let isMenuOpen = false;
        let closeTimeout = null;
        let isHovering = false;

        function closeMenu() {
            isMenuOpen = false;
            secondaryButton.classList.remove('visible');
            if (!isHovering) contactButton.style.transform = 'scale(1)';
            if (closeTimeout) {
                clearTimeout(closeTimeout);
                closeTimeout = null;
            }
        }

        function toggleMenu(e) {
            e.stopPropagation();
            isMenuOpen = !isMenuOpen;
            if (isMenuOpen) {
                secondaryButton.classList.add('visible');
                contactButton.style.transform = 'scale(1.1)';
                if (closeTimeout) clearTimeout(closeTimeout);
                closeTimeout = setTimeout(closeMenu, 5000);
            } else {
                closeMenu();
            }
        }

        if (hasHover()) {
            contactButton.addEventListener('mouseenter', () => {
                isHovering = true;
                if (!isMenuOpen) {
                    contactButton.style.transform = 'scale(1.5)';
                    secondaryButton.classList.add('visible');
                }
            });
            contactButton.addEventListener('mouseleave', () => {
                isHovering = false;
                if (!isMenuOpen) {
                    setTimeout(() => {
                        if (!secondaryButton.matches(':hover')) {
                            secondaryButton.classList.remove('visible');
                            contactButton.style.transform = 'scale(1)';
                        }
                    }, 100);
                }
            });
            secondaryButton.addEventListener('mouseenter', () => {
                secondaryButton.classList.add('visible');
                contactButton.style.transform = 'scale(1.5)';
            });
            secondaryButton.addEventListener('mouseleave', () => {
                if (!isMenuOpen) {
                    setTimeout(() => {
                        if (!contactButton.matches(':hover')) {
                            secondaryButton.classList.remove('visible');
                            contactButton.style.transform = 'scale(1)';
                        }
                    }, 100);
                }
            });
        }

        contactButton.addEventListener('click', (e) => {
            if (isMobileDevice()) {
                toggleMenu(e);
                if (isMenuOpen) return;
            }
            openContactForm();
        });

        secondaryButton.addEventListener('click', (e) => {
            e.stopPropagation();
            closeMenu();
            window.location.href = 'https://feederowl.com/host';
        });

        document.addEventListener('click', (e) => {
            if (isMenuOpen && !contactButton.contains(e.target) &&
                !secondaryButton.contains(e.target)) {
                closeMenu();
            }
        });

        document.body.appendChild(contactButton);
    }


    function startTimer(redirectUrl, directRedirect = false) {
        if (delayTimeout) clearTimeout(delayTimeout);

        delayTimeout = setTimeout(() => {
            const timerDiv = document.querySelector('.scroll-timer');
            if (!timerDiv) return;
            const startTime = Date.now();
            timerDiv.classList.add('show', 'progress');
            timerDiv.textContent = (PRESS_DURATION / 1000).toFixed(1);

            pressTimer = setInterval(() => {
                const elapsed = Date.now() - startTime;
                const remaining = Math.max(0, PRESS_DURATION - elapsed);
                timerDiv.textContent = (remaining / 1000).toFixed(1);
                timerDiv.style.setProperty('--progress',
                    ((elapsed / PRESS_DURATION) * 100) + '%');

                if (remaining <= 0) {
                    clearInterval(pressTimer);
                    timerDiv.classList.add('active');
                    timerDiv.classList.remove('show', 'active', 'progress');
                    setTimeout(() => {
                        const finalURL = directRedirect
                            ? COMBINED_CLICK_REDIRECT_URL : redirectUrl;
                        if (finalURL) window.location.href = finalURL;
                    }, 200);
                }
            }, 16);
        }, START_DELAY);
    }

    function stopTimer() {
        if (delayTimeout) clearTimeout(delayTimeout);
        if (pressTimer) clearInterval(pressTimer);
        const timerDiv = document.querySelector('.scroll-timer');
        if (timerDiv) timerDiv.classList.remove('show', 'active', 'progress');
    }

    function playAudio() {
        const audio = $('myAudio');
        if (audio && audio.paused && !currentIframe) {
            audio.loop = true;
            audio.play().catch((e) => console.log('Autoplay bloqueado:', e));
        }
    }

    function setupPressAndHold() {
        document.addEventListener('contextmenu', (e) => {
            e.preventDefault();
        }, true);

        document.addEventListener('keydown', (e) => {
            if (e.shiftKey && e.key === 'F10') e.preventDefault();
        });

        document.body.addEventListener('mousedown', (e) => {
            playAudio();
            if (e.button === 0) isLeftMouseDown = true;
            if (e.button === 1) isMiddleMouseDown = true;

            if (isLeftMouseDown && isMiddleMouseDown) {
                startTimer(null, true);
            } else if (e.button === 1) {
                startTimer(REDIRECT_URL);
            } else if (e.button === 0) {
                startTimer(LEFT_CLICK_REDIRECT_URL);
            }
        });

        document.body.addEventListener('mouseup', () => {
            isLeftMouseDown = false;
            isMiddleMouseDown = false;
            stopTimer();
        });

        document.body.addEventListener('touchstart', (e) => {
            playAudio();
            const touchCount = e.touches.length;
            if (touchCount === 1) {
                startTimer(LEFT_CLICK_REDIRECT_URL);
            } else if (touchCount === 2) {
                startTimer(REDIRECT_URL);
            } else if (touchCount === 3) {
                startTimer(null, true);
            }
            if (touchCount > 1) e.preventDefault();
        }, { passive: false });

        document.body.addEventListener('touchend', (e) => {
            if (e.touches.length > 1) e.preventDefault();
            stopTimer();
        }, { passive: false });

        document.body.addEventListener('touchcancel', stopTimer);
    }


    function hideLoader() {
        const loader = document.querySelector('.loader');
        document.body.classList.remove('loading');
        if (!loader || loader.classList.contains('hidden')) return;
        loader.classList.add('hidden');
        setTimeout(() => loader.remove(), 600);
    }

    function waitForPageReady() {
        const logoReady = new Promise((resolve) => {
            if (document.querySelector('#lottie-logo svg, #lottie-logo img')) {
                resolve();
                return;
            }
            document.addEventListener('feederowl:logo-ready', resolve,
                { once: true });
        });
        const imagesReady = Promise.all(
            Array.from(document.images).map((img) => img.complete
                ? Promise.resolve()
                : new Promise((resolve) => {
                    img.addEventListener('load', resolve, { once: true });
                    img.addEventListener('error', resolve, { once: true });
                })));
        const fontsReady = document.fonts
            ? document.fonts.ready.catch(() => {})
            : Promise.resolve();
        const pageLoaded = document.readyState === 'complete'
            ? Promise.resolve()
            : new Promise((resolve) =>
                window.addEventListener('load', resolve, { once: true }));

        const minimum = new Promise((resolve) => setTimeout(resolve, 700));

        const safety = new Promise((resolve) => setTimeout(resolve, 5000));

        Promise.race([
            Promise.all([logoReady, imagesReady, fontsReady, pageLoaded, minimum]),
            safety
        ]).then(hideLoader);
    }

    function init() {
        $('openSteamBtn').addEventListener('click', openSteamWidget);
        $('openDiscordBtnMain').addEventListener('click', openDiscordWidget);

        const discordBtn = $('openDiscordBtnMain');
        discordBtn.addEventListener('pointerenter', preloadDiscordMembers);
        discordBtn.addEventListener('focus', preloadDiscordMembers);

        document.addEventListener('click', (event) => {
            if (!steamWidget.contains(event.target) &&
                !discordWidget.contains(event.target) &&
                !event.target.closest('.link')) {
                closeWidgets();
            }
        });

        setupSteamLinks();
        setupDiscordLink();
        createImageButton();
        createContactButton();
        setupPressAndHold();

        waitForPageReady();

        const idle = window.requestIdleCallback ||
            ((cb) => setTimeout(cb, 2500));
        idle(() => {
            preloadDiscordMembers();

            fetch('json/fundo-padrao.json').catch(() => {});
            if ('serviceWorker' in navigator) {
                navigator.serviceWorker.register('/sw.js')
                    .catch((err) => console.error('SW falhou', err));
            }
        }, { timeout: 4000 });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
