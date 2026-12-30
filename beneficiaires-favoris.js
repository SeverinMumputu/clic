/* =========================================================
   CLIC — SÉLECTION DES NUMÉROS FAVORIS
   ========================================================= */

(() => {
    'use strict';

    const modal = document.getElementById('favorite-beneficiaries-modal');
    const modalPanel = modal?.querySelector('.favorite-modal');
    const closeButton = document.getElementById('favorite-modal-close');
    const cancelButton = document.getElementById('favorite-modal-cancel');
    const confirmButton = document.getElementById('favorite-modal-confirm');
    const listContainer = document.getElementById('favorite-beneficiaries-list');
    const feedback = document.getElementById('favorite-modal-feedback');
    const sourceFeedback = document.getElementById('saved-beneficiaries-feedback');
    const otherRecipientButton = document.getElementById('recipient-other');

    if (
        !modal ||
        !modalPanel ||
        !closeButton ||
        !cancelButton ||
        !confirmButton ||
        !listContainer ||
        !feedback ||
        !otherRecipientButton
    ) {
        console.error('[CLIC] Le sélecteur de numéros favoris est incomplet dans index.html.');
        return;
    }

    let selectedPhone = '';
    let favoriteNumbers = [];
    let previousFocus = null;
    let openRequestId = 0;
    let closeTimer = null;

    function setFeedback(message, type = '') {
        feedback.textContent = message;
        feedback.classList.toggle('is-error', type === 'error');
        feedback.classList.toggle('is-success', type === 'success');
    }

    function currentNetworkName() {
        return state.network && NETWORKS[state.network]
            ? NETWORKS[state.network].name
            : 'le réseau sélectionné';
    }

    function isCompatible(phone) {
        return typeof phoneCompatibleAvecReseau === 'function'
            ? phoneCompatibleAvecReseau(phone)
            : false;
    }

    function createEmptyMessage(message) {
        const paragraph = document.createElement('p');
        paragraph.className = 'favorite-modal-empty';
        paragraph.textContent = message;
        listContainer.replaceChildren(paragraph);
    }

    function renderFavoriteNumbers() {
        const allBeneficiaries = typeof readSavedBeneficiaries === 'function'
            ? readSavedBeneficiaries()
            : [];

        favoriteNumbers = allBeneficiaries
            .filter(item => item && item.favorite === true)
            .filter(item => item.name && /^\d{10}$/.test(item.phone));

        favoriteNumbers.sort((a, b) =>
            a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' })
        );

        listContainer.replaceChildren();
        selectedPhone = '';
        confirmButton.disabled = true;

        if (favoriteNumbers.length === 0) {
            createEmptyMessage(
                'Aucun numéro favori n’est enregistré dans votre compte CLIC. ' +
                'Ajoutez un bénéficiaire et marquez-le comme favori dans Paramètres > Mes numéros.'
            );
            return 0;
        }

        favoriteNumbers.forEach(beneficiary => {
            const compatible = isCompatible(beneficiary.phone);
            const option = document.createElement('button');
            option.type = 'button';
            option.className = 'favorite-beneficiary-option';
            option.setAttribute('aria-pressed', 'false');
            option.disabled = !compatible;

            const copy = document.createElement('span');
            copy.className = 'favorite-beneficiary-copy';

            const name = document.createElement('strong');
            name.textContent = beneficiary.name;

            const phone = document.createElement('span');
            phone.textContent = beneficiary.phone;

            copy.append(name, phone);

            const status = document.createElement('span');
            status.className = 'favorite-beneficiary-status';
            status.textContent = compatible
                ? '★ Favori'
                : `Incompatible avec ${currentNetworkName()}`;

            option.append(copy, status);

            if (compatible) {
                option.addEventListener('click', () => {
                    selectedPhone = beneficiary.phone;

                    listContainer
                        .querySelectorAll('.favorite-beneficiary-option')
                        .forEach(button => {
                            const selected = button === option;
                            button.classList.toggle('is-selected', selected);
                            button.setAttribute('aria-pressed', String(selected));
                            const label = button.querySelector('.favorite-beneficiary-status');
                            if (label) {
                                label.textContent = selected ? '✓ Sélectionné' : '★ Favori';
                            }
                        });

                    confirmButton.disabled = false;
                });
            }

            listContainer.appendChild(option);
        });

        return favoriteNumbers.length;
    }

    function openModal() {
        if (closeTimer !== null) {
            window.clearTimeout(closeTimer);
            closeTimer = null;
        }
        previousFocus = document.activeElement;
        selectedPhone = '';
        confirmButton.disabled = true;

        modal.hidden = false;
        document.body.classList.add('favorite-modal-open');
        setFeedback('Chargement de vos numéros favoris…');
        createEmptyMessage('Chargement de vos numéros favoris…');

        // Permet au navigateur d'appliquer l'état initial avant l'animation.
        requestAnimationFrame(() => {
            modal.classList.add('is-open');
            closeButton.focus();
        });

        const requestId = ++openRequestId;

        // app.js déclenche déjà le chargement au clic sur « Autre numéro ».
        // On attend la même promesse afin d'afficher les données synchronisées du compte.
        (async () => {
            try {
                if (typeof chargerBeneficiairesDepuisCompte === 'function') {
                    await chargerBeneficiairesDepuisCompte();
                }

                if (requestId !== openRequestId || modal.hidden) return;

                const count = renderFavoriteNumbers();
                const apiHadError = sourceFeedback?.classList.contains('is-error');

                if (apiHadError) {
                    setFeedback(
                        count > 0
                            ? 'Synchronisation indisponible. Les favoris déjà enregistrés sur cet appareil sont affichés.'
                            : (sourceFeedback.textContent || 'Impossible de charger vos numéros favoris.'),
                        'error'
                    );
                } else if (count > 0) {
                    setFeedback(
                        `${count} numéro${count > 1 ? 's' : ''} favori${count > 1 ? 's' : ''} disponible${count > 1 ? 's' : ''}.`,
                        'success'
                    );
                } else {
                    setFeedback('Vos numéros favoris apparaîtront ici après leur enregistrement.');
                }
            } catch (error) {
                console.error('[CLIC] Chargement du sélecteur des favoris :', error);

                if (requestId !== openRequestId || modal.hidden) return;

                const count = renderFavoriteNumbers();
                setFeedback(
                    count > 0
                        ? 'Impossible de synchroniser le compte. Les favoris en cache sont affichés.'
                        : (error.message || 'Impossible de charger les numéros favoris.'),
                    'error'
                );
            }
        })();
    }

    function closeModal() {
        if (modal.hidden) return;

        openRequestId++;
        modal.classList.remove('is-open');
        document.body.classList.remove('favorite-modal-open');

        // Laisser la transition se terminer avant de retirer la fenêtre de l'accessibilité.
        closeTimer = window.setTimeout(() => {
            modal.hidden = true;
            closeTimer = null;
            if (previousFocus && typeof previousFocus.focus === 'function') {
                previousFocus.focus();
            }
            previousFocus = null;
        }, 220);
    }

    function confirmSelection() {
        const beneficiary = favoriteNumbers.find(item => item.phone === selectedPhone);

        if (!beneficiary) {
            setFeedback('Sélectionnez un numéro favori avant de confirmer.', 'error');
            confirmButton.disabled = true;
            return;
        }

        // Revalidation au moment de la confirmation : le réseau peut avoir changé.
        if (!isCompatible(beneficiary.phone)) {
            setFeedback(
                `Ce numéro n’est pas compatible avec ${currentNetworkName()}.`,
                'error'
            );
            renderFavoriteNumbers();
            return;
        }

        if (!phoneInput) {
            setFeedback('Le champ du numéro à recharger est introuvable.', 'error');
            return;
        }

        // On réutilise le champ et l'événement input déjà gérés par app.js.
        state.otherPhone = beneficiary.phone;
        state.phone = beneficiary.phone;
        phoneInput.value = beneficiary.phone;
        phoneInput.dispatchEvent(new Event('input', { bubbles: true }));

        closeModal();
    }

    otherRecipientButton.addEventListener('click', openModal);
    closeButton.addEventListener('click', closeModal);
    cancelButton.addEventListener('click', closeModal);
    confirmButton.addEventListener('click', confirmSelection);

    modal.addEventListener('click', event => {
        if (event.target === modal) closeModal();
    });

    document.addEventListener('keydown', event => {
        if (modal.hidden) return;

        if (event.key === 'Escape') {
            event.preventDefault();
            closeModal();
            return;
        }

        if (event.key !== 'Tab') return;

        const focusable = Array.from(
            modalPanel.querySelectorAll(
                'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])'
            )
        ).filter(element => !element.hidden);

        if (focusable.length === 0) {
            event.preventDefault();
            modalPanel.focus();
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

    // Actualiser la liste si les bénéficiaires sont modifiés depuis Paramètres.
    window.addEventListener('clic:beneficiaries-cache-changed', () => {
        if (modal.hidden) return;

        const count = renderFavoriteNumbers();
        setFeedback(
            count > 0
                ? `${count} numéro${count > 1 ? 's' : ''} favori${count > 1 ? 's' : ''} disponible${count > 1 ? 's' : ''}.`
                : 'Aucun numéro favori enregistré.',
            count > 0 ? 'success' : ''
        );
    });
})();
