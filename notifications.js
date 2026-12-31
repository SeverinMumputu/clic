/* =========================================================
   CLIC — CENTRE DE NOTIFICATIONS
   ========================================================= */

(() => {
    'use strict';

    const API_BASE_URL = String(
        window.CLIC_API_BASE_URL || 'https://backend-clic.vercel.app'
    ).replace(/\/+$/, '');

    const toggle = document.getElementById('notifications-toggle');
    const badge = document.getElementById('notifications-badge');
    const center = document.getElementById('notifications-center');
    const centerBackdrop = document.getElementById('notifications-backdrop');
    const centerClose = document.getElementById('notifications-center-close');
    const centerStatus = document.getElementById('notifications-center-status');
    const sectionBackdrop = document.getElementById('notifications-section-backdrop');
    const sectionModal = document.getElementById('notifications-section-modal');
    const sectionTitle = document.getElementById('notifications-section-title');
    const sectionDescription = document.getElementById('notifications-section-description');
    const sectionIcon = document.getElementById('notifications-section-icon');
    const sectionList = document.getElementById('notifications-message-list');
    const sectionClose = document.getElementById('notifications-section-close');
    const sectionCloseBottom = document.getElementById('notifications-section-close-bottom');
    const markAllButton = document.getElementById('notifications-mark-all');

    const CATEGORY = {
        alerte: {
            label: 'Alertes',
            description: 'Avertissements et opérations non abouties',
            detail: 'Les avertissements et les opérations qui nécessitent votre attention.',
            empty: 'Aucune alerte. Les avertissements et opérations non abouties apparaîtront ici.',
            icon: 'alert'
        },
        rappel: {
            label: 'Rappels',
            description: 'Abonnements et règles d’achat',
            detail: 'Les échéances, durées restantes et rappels utiles à vos achats.',
            empty: 'Aucun rappel pour le moment. Nous vous informerons des échéances importantes.',
            icon: 'clock'
        },
        confirmation: {
            label: 'Confirmations',
            description: 'Paiements et achats confirmés',
            detail: 'Les confirmations officielles de vos paiements et achats CLIC.',
            empty: 'Aucune confirmation à afficher pour le moment.',
            icon: 'check'
        },
        information: {
            label: 'Informations',
            description: 'Nouveautés et actualités CLIC',
            detail: 'Les messages de CLIC : nouveautés, améliorations et informations utiles.',
            empty: 'Aucune information CLIC pour le moment.',
            icon: 'info'
        }
    };

    if (!toggle || !badge || !center || !centerBackdrop || !sectionBackdrop ||
        !sectionModal || !sectionList || !sectionTitle || !sectionDescription ||
        !sectionIcon || !sectionClose) {
        console.error('[CLIC Notifications] Structure HTML incomplète.');
        return;
    }

    let notifications = [];
    let unreadCounts = { alerte: 0, rappel: 0, confirmation: 0, information: 0 };
    let activeCategory = null;
    let centerOpen = false;
    let sectionOpen = false;
    let centerPreviousFocus = null;
    let sectionPreviousFocus = null;
    let activeRequest = 0;
    let notificationsSessionReady = false;

    const SVG = {
        bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>',
        alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2.8 19a1.3 1.3 0 0 0 1.1 2h16.2a1.3 1.3 0 0 0 1.1-2L12 3Z"/><path d="M12 9v4.5M12 17h.01"/></svg>',
        clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>',
        check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12 2.6 2.6L16.5 9"/></svg>',
        info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
        chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'
    };

    function setCenterStatus(message, isError = false) {
        if (!centerStatus) return;
        centerStatus.textContent = message || '';
        centerStatus.classList.toggle('is-error', Boolean(isError));
    }

    function formatDate(value) {
        if (!value) return '';
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        return new Intl.DateTimeFormat('fr-FR', {
            day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
        }).format(date);
    }

    function formatRelativeTime(value) {
        if (!value) return '';
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
        if (seconds < 60) return "À l'instant";
        if (seconds < 3600) return `Il y a ${Math.floor(seconds / 60)} min`;
        if (seconds < 86400) return `Il y a ${Math.floor(seconds / 3600)} h`;
        if (seconds < 7 * 86400) return `Il y a ${Math.floor(seconds / 86400)} j`;
        return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short' }).format(date);
    }

    async function api(path, options = {}) {
        const response = await fetch(`${API_BASE_URL}${path}`, {
            credentials: 'include',
            ...options,
            headers: {
                Accept: 'application/json',
                ...(options.body ? { 'Content-Type': 'application/json' } : {}),
                ...(options.headers || {})
            }
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || data.success !== true) {
            const message = response.status === 401
                ? 'Votre session CLIC a expiré. Reconnectez-vous pour consulter vos notifications.'
                : (data.message || `Impossible de charger les notifications (HTTP ${response.status}).`);
            throw new Error(message);
        }
        return data;
    }

    function updateBadges() {
        const total = Object.values(unreadCounts).reduce((sum, count) => sum + Number(count || 0), 0);
        badge.textContent = total > 99 ? '99+' : String(total);
        badge.hidden = total <= 0;
        toggle.setAttribute('aria-label', total > 0
            ? `Ouvrir les notifications, ${total} non lue${total > 1 ? 's' : ''}`
            : 'Ouvrir les notifications');

        document.querySelectorAll('[data-category-count]').forEach(element => {
            const category = element.dataset.categoryCount;
            const count = Number(unreadCounts[category] || 0);
            element.textContent = count > 99 ? '99+' : String(count);
            element.classList.toggle('is-unread', count > 0);
            element.hidden = count <= 0;
        });
    }

    async function loadNotifications(category = null) {
        const requestId = ++activeRequest;
        const query = category ? `?category=${encodeURIComponent(category)}` : '';
        const data = await api(`/api/notifications${query}`);
        if (requestId !== activeRequest) return;

        notificationsSessionReady = true;
        notifications = Array.isArray(data.notifications) ? data.notifications : [];
        const counts = data.unreadCounts || {};
        unreadCounts = {
            alerte: Number(counts.alerte || 0),
            rappel: Number(counts.rappel || 0),
            confirmation: Number(counts.confirmation || 0),
            information: Number(counts.information || 0)
        };
        updateBadges();
        return notifications;
    }

    function openCenter() {
        if (centerOpen) return;
        centerPreviousFocus = document.activeElement;
        center.hidden = false;
        centerBackdrop.hidden = false;
        center.inert = false;
        center.setAttribute('aria-hidden', 'false');
        requestAnimationFrame(() => {
            center.classList.add('is-open');
            centerBackdrop.classList.add('is-visible');
        });
        centerOpen = true;
        document.body.classList.add('notifications-open');
        toggle.setAttribute('aria-expanded', 'true');
        centerClose?.focus();
        setCenterStatus('Chargement de vos notifications…');

        loadNotifications().then(() => {
            if (centerOpen) setCenterStatus('Vos messages CLIC sont classés par catégorie.');
        }).catch(error => {
            console.error('[CLIC Notifications] Lecture impossible :', error);
            if (centerOpen) setCenterStatus(error.message, true);
        });
    }

    function closeCenter(restoreFocus = true) {
        if (!centerOpen) return;
        center.classList.remove('is-open');
        centerBackdrop.classList.remove('is-visible');
        center.inert = true;
        center.setAttribute('aria-hidden', 'true');
        centerOpen = false;
        toggle.setAttribute('aria-expanded', 'false');
        document.body.classList.remove('notifications-open');
        window.setTimeout(() => {
            if (!centerOpen) {
                center.hidden = true;
                centerBackdrop.hidden = true;
            }
        }, 190);
        if (restoreFocus && centerPreviousFocus?.focus) centerPreviousFocus.focus();
    }

    function createMessageNode(item) {
        const category = CATEGORY[item.categorie] ? item.categorie : 'information';
        const row = document.createElement('article');
        row.className = 'notification-message';
        row.classList.toggle('is-unread', !item.lue);
        row.dataset.id = String(item.id);

        const icon = document.createElement('span');
        icon.className = 'notification-message-icon';
        icon.dataset.tone = category;
        icon.innerHTML = SVG[CATEGORY[category].icon] || SVG.info;

        const content = document.createElement('div');
        content.className = 'notification-message-content';

        const heading = document.createElement('div');
        heading.className = 'notification-message-heading';
        const title = document.createElement('strong');
        title.textContent = item.titre || 'Notification CLIC';
        const time = document.createElement('time');
        time.className = 'notification-message-time';
        time.dateTime = item.dateCreation || '';
        time.textContent = formatRelativeTime(item.dateCreation);
        if (item.dateCreation) time.title = formatDate(item.dateCreation);
        heading.append(title, time);

        const summary = document.createElement('p');
        summary.className = 'notification-message-summary';
        summary.textContent = item.resume || '';

        const expanded = document.createElement('div');
        expanded.className = 'notification-message-expanded';
        expanded.hidden = true;
        const fullText = document.createElement('p');
        fullText.textContent = item.message || item.resume || '';
        expanded.appendChild(fullText);

        const readState = document.createElement('span');
        readState.className = 'notification-message-read-state';
        readState.textContent = item.lue ? 'Déjà consultée' : 'Non lue';
        expanded.appendChild(readState);

        content.append(heading, summary, expanded);

        const expand = document.createElement('button');
        expand.type = 'button';
        expand.className = 'notification-expand';
        expand.setAttribute('aria-label', 'Développer le message');
        expand.setAttribute('aria-expanded', 'false');
        expand.innerHTML = SVG.chevron;
        expand.addEventListener('click', async () => {
            const shouldOpen = expanded.hidden;
            expanded.hidden = !shouldOpen;
            expand.setAttribute('aria-expanded', String(shouldOpen));
            expand.setAttribute('aria-label', shouldOpen ? 'Rétracter le message' : 'Développer le message');

            if (shouldOpen && !item.lue) {
                expand.disabled = true;
                try {
                    await api(`/api/notifications/${encodeURIComponent(item.id)}/read`, { method: 'PATCH' });
                    item.lue = true;
                    row.classList.remove('is-unread');
                    readState.textContent = 'Déjà consultée';
                    await loadNotifications(activeCategory);
                } catch (error) {
                    console.error('[CLIC Notifications] Marquage comme lue impossible :', error);
                    setCenterStatus(error.message, true);
                } finally {
                    expand.disabled = false;
                }
            }
        });

        row.append(icon, content, expand);
        return row;
    }

    function renderSection(category, list) {
        sectionList.replaceChildren();
        if (!list.length) {
            const empty = document.createElement('p');
            empty.className = 'notifications-empty';
            empty.textContent = CATEGORY[category].empty;
            sectionList.appendChild(empty);
            return;
        }
        list.forEach(item => sectionList.appendChild(createMessageNode(item)));
    }

    async function openSection(category) {
        if (!CATEGORY[category]) return;
        activeCategory = category;
        sectionPreviousFocus = document.activeElement;
        const config = CATEGORY[category];
        sectionTitle.textContent = config.label;
        sectionDescription.textContent = config.detail;
        sectionIcon.innerHTML = SVG[config.icon];
        sectionList.replaceChildren();
        const loading = document.createElement('p');
        loading.className = 'notifications-loading';
        loading.textContent = 'Chargement de vos messages…';
        sectionList.appendChild(loading);
        closeCenter(false);
        sectionBackdrop.hidden = false;
        requestAnimationFrame(() => sectionBackdrop.classList.add('is-visible'));
        sectionOpen = true;
        document.body.classList.add('notifications-open');
        sectionClose.focus();

        try {
            await loadNotifications(category);
            if (!sectionOpen || activeCategory !== category) return;
            const filtered = notifications.filter(item => item.categorie === category);
            renderSection(category, filtered);
        } catch (error) {
            console.error('[CLIC Notifications] Chargement de la catégorie impossible :', error);
            sectionList.replaceChildren();
            const message = document.createElement('p');
            message.className = 'notifications-error';
            message.textContent = error.message;
            sectionList.appendChild(message);
        }
    }

    function closeSection(returnToCenter = true) {
        if (!sectionOpen) return;
        sectionBackdrop.classList.remove('is-visible');
        sectionOpen = false;
        document.body.classList.remove('notifications-open');
        window.setTimeout(() => {
            if (!sectionOpen) sectionBackdrop.hidden = true;
        }, 190);
        if (returnToCenter) {
            openCenter();
            // À la fermeture du centre, rendre le focus à la cloche d'en-tête.
            centerPreviousFocus = toggle;
        } else if (sectionPreviousFocus?.focus) sectionPreviousFocus.focus();
    }

    async function markCategoryRead() {
        if (!activeCategory || !markAllButton) return;
        markAllButton.disabled = true;
        try {
            await api('/api/notifications/read-all', {
                method: 'PATCH',
                body: JSON.stringify({ categorie: activeCategory })
            });
            await loadNotifications(activeCategory);
            renderSection(activeCategory, notifications.filter(item => item.categorie === activeCategory));
        } catch (error) {
            const message = document.createElement('p');
            message.className = 'notifications-error';
            message.textContent = error.message;
            sectionList.prepend(message);
        } finally {
            markAllButton.disabled = false;
        }
    }

    toggle.addEventListener('click', () => centerOpen ? closeCenter() : openCenter());
    centerClose?.addEventListener('click', () => closeCenter());
    centerBackdrop.addEventListener('click', () => closeCenter());
    sectionClose.addEventListener('click', () => closeSection(true));
    sectionCloseBottom?.addEventListener('click', () => closeSection(true));
    sectionBackdrop.addEventListener('click', event => {
        if (event.target === sectionBackdrop) closeSection(true);
    });
    markAllButton?.addEventListener('click', markCategoryRead);

    document.querySelectorAll('[data-notification-category]').forEach(button => {
        button.addEventListener('click', () => openSection(button.dataset.notificationCategory));
    });

    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
            if (sectionOpen) {
                event.preventDefault();
                closeSection(true);
            } else if (centerOpen) {
                event.preventDefault();
                closeCenter();
            }
            return;
        }

        if (event.key !== 'Tab' || (!sectionOpen && !centerOpen)) return;
        const scope = sectionOpen ? sectionModal : center;
        const focusable = Array.from(scope.querySelectorAll(
            'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])'
        )).filter(element => !element.hidden);
        if (!focusable.length) {
            event.preventDefault();
            scope.focus();
            return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    });

    // Maintient le badge à jour lorsque l'utilisateur revient sur la page.
    window.addEventListener('focus', () => {
        if (!centerOpen && !sectionOpen) {
            loadNotifications().catch(error => {
                console.warn('[CLIC Notifications] Actualisation différée :', error.message);
            });
        }
    });

    // Premier chargement léger : permet d'afficher le badge dès l'arrivée,
    // sans bloquer le rendu principal ni créer de notifications fictives.
    window.CLICNotificationsRefresh = () => loadNotifications().catch(error => {
        console.warn('[CLIC Notifications] Actualisation impossible :', error.message);
    });

    window.addEventListener('load', () => {
        loadNotifications().catch(error => {
            console.info('[CLIC Notifications] Badge indisponible avant connexion :', error.message);
        });
    }, { once: true });

    // Actualisation discrète du badge et de la catégorie ouverte, sans recharger
    // la page. Le polling ne commence qu'après une première réponse authentifiée.
    window.setInterval(() => {
        if (!notificationsSessionReady || document.hidden) return;
        const category = sectionOpen ? activeCategory : null;
        loadNotifications(category).then(() => {
            if (sectionOpen && activeCategory) {
                renderSection(activeCategory, notifications.filter(item => item.categorie === activeCategory));
            }
        }).catch(error => {
            console.warn('[CLIC Notifications] Actualisation périodique impossible :', error.message);
        });
    }, 60000);
})();
