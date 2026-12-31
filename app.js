
        /**
         * LOGIQUE FRONTEND CLIC
         * Gestion de l'état, de l'affichage dynamique et de la validation
         */

     const API_BASE_URL = window.CLIC_API_BASE_URL || "http://localhost:3000";

        // 1. Données de configuration (Algorithme de validation)
        const NETWORKS = {
            'vodacom': { prefixes: ['081', '082', '083', '086'], name: 'Vodacom', color: 'border-red-500 text-red-500' }, // Prefixes standards RDC (adapté si besoin)
            'airtel': { prefixes: ['099', '097'], name: 'Airtel', color: 'border-red-600 text-red-600' },
            'orange': { prefixes: ['089', '084', '085'], name: 'Orange', color: 'border-orange-500 text-orange-500' },
            'africell': { prefixes: ['090', '080'], name: 'Africell', color: 'border-purple-600 text-purple-600' }
        };

        // Les offres sont désormais chargées depuis MySQL via /api/offers.

        // État de l'application
        const state = {
            network: null,
            type: null,
            offer: null,
            phone: '',
            otherPhone: '',
            recipientMode: 'other',
            isValidPhone: false
        };

        // Éléments du DOM
        const networkBtns = document.querySelectorAll('.network-btn');
        const typeBtns = document.querySelectorAll('.type-btn');
        const step2Container = document.getElementById('step2-type');
        const step3Loader = document.getElementById('step3-loader');
        const step4Container = document.getElementById('step4-offers');
        const step5Container = document.getElementById('step5-checkout');
        const offersGrid = document.getElementById('offers-grid');
        const networkBadge = document.getElementById('selected-network-badge');
        
        const summaryTitle = document.getElementById('summary-title');
        const summaryPrice = document.getElementById('summary-price');
        const phoneInput = document.getElementById('phone');
        const recipientSelfBtn = document.getElementById('recipient-self');
        const recipientOtherBtn = document.getElementById('recipient-other');
        const otherRecipientFields = document.getElementById('other-recipient-fields');
        const selfNumberMessage = document.getElementById('self-number-message');
        const phoneCheckIcon = document.getElementById('phone-check-icon');
        const phoneErrorIcon = document.getElementById('phone-error-icon');
        const phoneFeedback = document.getElementById('phone-feedback');
        const submitContainer = document.getElementById('submit-container');
        const submitBtn = document.getElementById('submit-btn');
        const statusBox = document.getElementById('status');
        const rechargeForm = document.getElementById('rechargeForm');

        // Étape 1 : Sélection du réseau
        networkBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                // Reset states
                networkBtns.forEach(b => b.classList.remove('border-brand-blue', 'bg-brand-blue/10'));
                
                // Active state
                btn.classList.add('border-brand-blue', 'bg-brand-blue/10');
                state.network = btn.dataset.network;
                
                // Update UI
                networkBadge.textContent = NETWORKS[state.network].name;
                renderSavedBeneficiaries();
                validatePhoneInput();
                step2Container.classList.add('active');
                
                // Scroll suave
                setTimeout(() => step2Container.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 100);

                // Reset sub-steps if already opened
                resetFromStep(2);
            });
        });

        // Étape 2 : Sélection du type de rechargement
        typeBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                typeBtns.forEach(b => b.classList.remove('border-brand-blue', 'bg-brand-blue/10', 'text-brand-blue'));
                
                btn.classList.add('border-brand-blue', 'bg-brand-blue/10', 'text-brand-blue');
                state.type = btn.dataset.type;
                
                resetFromStep(3);
                showLoaderAndOffers();
            });
        });

        // Étape 3 & 4 : Chargement des offres depuis la base MySQL
        async function showLoaderAndOffers() {
            step4Container.classList.remove('active');
            step3Loader.classList.remove('hidden');
            offersGrid.replaceChildren();

            // Courte durée conservée pour respecter l'animation de chargement existante.
            await new Promise(resolve => setTimeout(resolve, 400));

            try {
                await renderOffers();
                step3Loader.classList.add('hidden');
                step4Container.classList.add('active');
                setTimeout(() => step4Container.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 100);
            } catch (error) {
                step3Loader.classList.add('hidden');

                const errorMessage = document.createElement('p');
                errorMessage.className = 'field-hint';
                errorMessage.textContent = error.message || 'Impossible de charger les offres.';
                offersGrid.appendChild(errorMessage);

                step4Container.classList.add('active');
                showMessage(error.message || 'Impossible de charger les offres.', false);
            }
        }

        async function renderOffers() {
            offersGrid.replaceChildren();

            const url = new URL(`${API_BASE_URL}/api/offers`);
            url.searchParams.set('network', state.network);
            url.searchParams.set('type', state.type);

            const response = await fetch(url, { credentials: "include" });
            const data = await response.json();

            if (!response.ok || data.success !== true) {
                throw new Error(data.message || 'Erreur lors du chargement des offres.');
            }

            const offers = Array.isArray(data.offers) ? data.offers : [];

            if (offers.length === 0) {
                const emptyMessage = document.createElement('p');
                emptyMessage.className = 'field-hint';
                emptyMessage.textContent = 'Aucune offre n’est actuellement disponible pour cette catégorie.';
                offersGrid.appendChild(emptyMessage);
                return;
            }

            offers.forEach((offer, index) => {
                const card = document.createElement('div');
                card.className = 'offer-card cursor-pointer border-2 border-brand-gray/30 rounded-xl p-4 hover:border-brand-blue transition-all transform translate-y-4 opacity-0';
                card.dataset.id = offer.id;

                const heading = document.createElement('div');
                heading.className = 'flex justify-between items-start mb-2';

                const title = document.createElement('h3');
                title.className = 'font-bold text-lg text-brand-black';
                title.textContent = offer.title;

                const duration = document.createElement('span');
                duration.className = 'text-xs font-semibold bg-brand-gray/20 text-gray-600 px-2 py-1 rounded';
                duration.textContent = offer.duration || 'Standard';

                const price = document.createElement('p');
                price.className = 'text-brand-blue font-bold text-xl';
                price.textContent = offer.price;

                heading.append(title, duration);
                card.append(heading, price);

                // Animation cascade d'apparition.
                setTimeout(() => {
                    card.classList.remove('translate-y-4', 'opacity-0');
                }, index * 100);

                // Sélection de l'offre fournie par le backend.
                card.addEventListener('click', () => {
                    document.querySelectorAll('.offer-card').forEach(c =>
                        c.classList.remove('border-brand-blue', 'ring-2', 'ring-brand-blue/20', 'bg-brand-blue/5')
                    );
                    card.classList.add('border-brand-blue', 'ring-2', 'ring-brand-blue/20', 'bg-brand-blue/5');

                    state.offer = offer;

                    summaryTitle.textContent = `${offer.title} (${offer.duration || 'Standard'})`;
                    summaryPrice.textContent = offer.price;

                    step5Container.classList.add('active');
                    setTimeout(() => step5Container.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 100);
                    if (state.recipientMode === 'other') {
                        chargerBeneficiairesDepuisCompte();
                        setTimeout(() => phoneInput.focus(), 300);
                    }
                    validatePhoneInput();
                });

                offersGrid.appendChild(card);
            });
        }

        // Étape 6 & 7 : Vérification de compatibilité de numéro
        phoneInput.addEventListener('input', (e) => {
            // N'autoriser que les chiffres
            let val = e.target.value.replace(/\D/g, '');
            // Limiter à 10 chiffres (format local : 0812345678)
            if(val.length > 10) val = val.slice(0, 10);
            e.target.value = val;
            state.phone = val;

            if (state.recipientMode === 'other') {
                state.otherPhone = val;
            }

            validatePhoneInput();
        });

        function validatePhoneInput() {
            const configuration = NETWORKS[state.network];

            if (!state.phone || state.phone.length === 0) {
                state.isValidPhone = false;
                resetPhoneFeedback();
                hideSubmitButton();
                if (state.recipientMode === 'self') {
                    afficherMessageNumeroPersonnel(
                        'Aucun numéro de compte n’est disponible pour cette recharge.',
                        'error'
                    );
                }
                return false;
            }

            if (!configuration) {
                state.isValidPhone = false;
                showPhoneError('Sélectionnez d’abord le réseau du numéro à recharger.');
                hideSubmitButton();
                return false;
            }

            // Attendre les trois premiers chiffres pour vérifier le préfixe.
            if (state.phone.length >= 3) {
                const prefix = state.phone.substring(0, 3);
                const allowedPrefixes = configuration.prefixes;

                if (allowedPrefixes.includes(prefix)) {
                    if (state.phone.length === 10) {
                        showPhoneSuccess(`Numéro ${configuration.name} valide.`);
                        state.isValidPhone = true;
                        showSubmitButton();

                        if (state.recipientMode === 'self') {
                            afficherMessageNumeroPersonnel(
                                `Votre numéro de compte (${state.phone}) est compatible avec ${configuration.name}.`,
                                'success'
                            );
                        }
                        return true;
                    }

                    showPhoneNeutral('Format en cours (10 chiffres requis).');
                    state.isValidPhone = false;
                    hideSubmitButton();

                    if (state.recipientMode === 'self') {
                        afficherMessageNumeroPersonnel(
                            'Le numéro enregistré dans votre profil est incomplet. Corrigez-le dans Paramètres.',
                            'error'
                        );
                    }
                    return false;
                }

                const message = `Ce numéro ne correspond pas à ${configuration.name}. Préfixes acceptés : ${allowedPrefixes.join(', ')}.`;
                showPhoneError(message);
                state.isValidPhone = false;
                hideSubmitButton();

                if (state.recipientMode === 'self') {
                    afficherMessageNumeroPersonnel(
                        `Votre numéro de compte (${state.phone}) ne correspond pas au réseau ${configuration.name}. Choisissez le réseau correspondant ou modifiez le numéro dans Paramètres.`,
                        'error'
                    );
                }
                return false;
            }

            resetPhoneFeedback();
            state.isValidPhone = false;
            hideSubmitButton();

            if (state.recipientMode === 'self') {
                afficherMessageNumeroPersonnel(
                    'Le numéro enregistré dans votre profil doit contenir 10 chiffres.',
                    'error'
                );
            }
            return false;
        }

        function afficherMessageNumeroPersonnel(message, type = '') {
            if (!selfNumberMessage) return;

            selfNumberMessage.textContent = message;
            selfNumberMessage.hidden = false;
            selfNumberMessage.classList.toggle('is-error', type === 'error');
            selfNumberMessage.classList.toggle('is-success', type === 'success');
        }

        function appliquerModeDestinataire(mode) {
            state.recipientMode = mode;
            const estPersonnel = mode === 'self';

            recipientSelfBtn?.classList.toggle('is-selected', estPersonnel);
            recipientOtherBtn?.classList.toggle('is-selected', !estPersonnel);
            recipientSelfBtn?.setAttribute('aria-pressed', String(estPersonnel));
            recipientOtherBtn?.setAttribute('aria-pressed', String(!estPersonnel));

            if (otherRecipientFields) {
                otherRecipientFields.hidden = estPersonnel;
            }

            if (!estPersonnel) {
                if (selfNumberMessage) {
                    selfNumberMessage.hidden = true;
                    selfNumberMessage.classList.remove('is-error', 'is-success');
                }

                state.phone = state.otherPhone || '';
                if (phoneInput) {
                    phoneInput.value = state.phone;
                    phoneInput.dispatchEvent(new Event('input', { bubbles: true }));
                }
                chargerBeneficiairesDepuisCompte();
            }
        }

        async function chargerNumeroDuCompte() {
            let profil = window.CLIC_USER || window.CLIC_PROFILE || null;

            // Si session.js n'a pas encore terminé son chargement du profil,
            // relire la session depuis l'API sécurisée.
            if (!profil || typeof profil.phone !== 'string') {
                const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
                    method: 'GET',
                    credentials: 'include',
                    headers: { 'Accept': 'application/json' }
                });
                const data = await response.json().catch(() => ({}));

                if (!response.ok || data.success !== true || !data.user) {
                    throw new Error(
                        data.message || 'Impossible de récupérer votre profil CLIC. Reconnectez-vous.'
                    );
                }

                profil = data.user;
                window.CLIC_USER = profil;
            }

            return normalizePhone(profil.phone || '');
        }

        async function activerRechargePourMoi() {
            appliquerModeDestinataire('self');
            state.phone = '';
            state.isValidPhone = false;
            if (phoneInput) phoneInput.value = '';
            hideSubmitButton();
            afficherMessageNumeroPersonnel('Récupération du numéro de votre compte…');

            try {
                const numeroCompte = await chargerNumeroDuCompte();

                // Ne pas remplacer le choix si l'utilisateur est déjà revenu à « Autre numéro ».
                if (state.recipientMode !== 'self') return;

                if (!/^\d{10}$/.test(numeroCompte)) {
                    afficherMessageNumeroPersonnel(
                        'Aucun numéro valide n’est enregistré dans votre profil. Ajoutez votre téléphone dans Paramètres > Informations personnelles.',
                        'error'
                    );
                    return;
                }

                state.phone = numeroCompte;
                phoneInput.value = numeroCompte;
                validatePhoneInput();
            } catch (error) {
                console.error('[CLIC] Récupération du numéro du compte :', error);
                if (state.recipientMode !== 'self') return;
                afficherMessageNumeroPersonnel(
                    error.message || 'Impossible de récupérer le numéro de votre compte.',
                    'error'
                );
            }
        }

        recipientSelfBtn?.addEventListener('click', activerRechargePourMoi);
        recipientOtherBtn?.addEventListener('click', () => {
            appliquerModeDestinataire('other');
        });

        function resetPhoneFeedback() {
            phoneCheckIcon.classList.add('hidden');
            phoneErrorIcon.classList.add('hidden');
            phoneInput.classList.remove('border-green-500', 'border-red-500');
            phoneInput.classList.add('border-brand-gray/50');
            phoneFeedback.className = 'mt-2 text-sm text-gray-500 h-5';
            phoneFeedback.textContent = 'Veuillez entrer un numéro valide pour votre réseau.';
        }

        function showPhoneSuccess(msg) {
            phoneErrorIcon.classList.add('hidden');
            phoneCheckIcon.classList.remove('hidden');
            phoneInput.classList.remove('border-brand-gray/50', 'border-red-500');
            phoneInput.classList.add('border-green-500');
            phoneFeedback.className = 'mt-2 text-sm text-green-600 h-5 font-medium';
            phoneFeedback.textContent = msg;
        }

        function showPhoneError(msg) {
            phoneCheckIcon.classList.add('hidden');
            phoneErrorIcon.classList.remove('hidden');
            phoneInput.classList.remove('border-brand-gray/50', 'border-green-500');
            phoneInput.classList.add('border-red-500');
            phoneFeedback.className = 'mt-2 text-sm text-red-500 h-5 font-medium';
            phoneFeedback.textContent = msg;
        }

        function showPhoneNeutral(msg) {
            phoneCheckIcon.classList.add('hidden');
            phoneErrorIcon.classList.add('hidden');
            phoneInput.classList.remove('border-green-500', 'border-red-500');
            phoneInput.classList.add('border-brand-gray/50');
            phoneFeedback.className = 'mt-2 text-sm text-brand-blue h-5';
            phoneFeedback.textContent = msg;
        }

        function showSubmitButton() {
            if(state.offer) { // S'assurer qu'une offre est bien sélectionnée
                submitContainer.classList.remove('opacity-0', 'translate-y-4', 'pointer-events-none');
            }
        }

        function hideSubmitButton() {
            submitContainer.classList.add('opacity-0', 'translate-y-4', 'pointer-events-none');
        }

        function resetFromStep(stepNum) {
            if (stepNum <= 2) {
                state.type = null;
                typeBtns.forEach(b => b.classList.remove('border-brand-blue', 'bg-brand-blue/10', 'text-brand-blue'));
            }
            if (stepNum <= 3) {
                state.offer = null;
                step4Container.classList.remove('active');
                step5Container.classList.remove('active');
                hideSubmitButton();
            }
        }

        // Étape 8 : Bouton Recharger et Appel Backend
        rechargeForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            
            if (!state.isValidPhone || !state.offer) return;

            // Dernière vérification côté interface : le serveur applique la même règle.
            if (!phoneCompatibleAvecReseau(state.phone)) {
                state.isValidPhone = false;
                validatePhoneInput();
                showMessage(
                    'Le numéro à recharger ne correspond pas au réseau sélectionné.',
                    false
                );
                return;
            }

            // UI : Mise en état de chargement du bouton
            const originalBtnHtml = submitBtn.innerHTML;
            submitBtn.innerHTML = `
                <svg class="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                    <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Traitement en cours...
            `;
            submitBtn.disabled = true;
            statusBox.classList.add('hidden');

            //Création de la commande
                try {

            const response = await fetch(
                `${API_BASE_URL}/api/orders`,
                {
                    method: "POST",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        phone: state.phone,
                        network: state.network,
                        offerId: state.offer.id,
                        type: state.type
                    })
                }
            );

                    const data = await response.json().catch(() => ({}));

            if (!response.ok || data.success !== true) {
                throw new Error(
                    data.message || "Erreur lors de la création de la commande."
                );
            }

            const checkoutUrl = String(data.payment?.checkoutUrl || "").trim();
            if (!checkoutUrl) {
                throw new Error("Le serveur n'a pas retourné de lien de paiement OPTgateway.");
            }

            const urlPaiement = new URL(checkoutUrl);
            if (urlPaiement.protocol !== "https:") {
                throw new Error("Le lien de paiement reçu n'est pas sécurisé.");
            }

            showInfoMessage(
                `Commande ${data.order.id} créée. Vous allez être redirigé vers le paiement sécurisé. La recharge attendra la confirmation du serveur.`
            );

            window.location.assign(urlPaiement.toString());

        } catch (error) {

            console.error(error);

            showMessage(
                error.message || "Impossible de contacter le serveur.",
                false
            );

        } finally {

            submitBtn.innerHTML = originalBtnHtml;
            submitBtn.disabled = false;
        }
        });

        function showMessage(msg, isSuccess) {
            statusBox.textContent = msg;
            statusBox.className = `mt-6 text-center text-sm font-medium rounded-xl p-4 animate-fade-in-up ${isSuccess ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`;
            statusBox.classList.remove('hidden');
            statusBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }

    async function verifierPaiementAuRetour() {
    const params = new URLSearchParams(window.location.search);
    const orderReference = params.get("clic_order");

    if (!orderReference) return;

    const nombreEssaisMax = 45;
    let statutTerminalAtteint = false;

    function nettoyerURLRetour() {
        const url = new URL(window.location.href);
        url.searchParams.delete("clic_order");
        url.searchParams.delete("clic_payment_return");
        url.searchParams.delete("clic_cancel");
        window.history.replaceState({}, document.title, url.pathname + url.search + url.hash);
    }

    for (let tentative = 1; tentative <= nombreEssaisMax; tentative++) {
        try {
            const response = await fetch(
                `${API_BASE_URL}/api/webhooks/optgateway/status`,
                {
                    method: "POST",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json",
                        "Accept": "application/json"
                    },
                    body: JSON.stringify({ orderReference })
                }
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok || data.success !== true) {
                throw new Error(
                    data.message || `Vérification du paiement impossible (HTTP ${response.status}).`
                );
            }

            if (data.payment?.status === "paid") {
                showMessage(
                    `Paiement confirmé par OPTgateway. La commande ${data.order.id} est débloquée et mise à disposition de Thor.`,
                    true
                );
                statutTerminalAtteint = true;
                nettoyerURLRetour();
                break;
            }

            if (["failed", "cancelled"].includes(data.payment?.status)) {
                showMessage(
                    "Le paiement n'a pas abouti. La commande n'a pas été transmise à Thor. Vous pouvez recommencer une nouvelle commande.",
                    false
                );
                statutTerminalAtteint = true;
                nettoyerURLRetour();
                break;
            }

            if (data.webhook?.notified) {
                showInfoMessage(
                    "Le serveur CLIC a bien reçu une notification OPTgateway. La confirmation du paiement est en cours de vérification. Aucune recharge ne sera exécutée avant cette confirmation."
                );
            } else {
                showInfoMessage(
                    "Paiement en attente de confirmation par le serveur OPTgateway. La commande n'est pas encore transmise à Thor."
                );
            }

        } catch (error) {
            console.error("[CLIC] Vérification du webhook au retour :", error);

            if (error.message && /session|connecter|authentification/i.test(error.message)) {
                showMessage(error.message, false);
                statutTerminalAtteint = true;
                break;
            }
        }

        if (tentative < nombreEssaisMax) {
            await new Promise(resolve => setTimeout(resolve, 2000));
        }
    }

    if (!statutTerminalAtteint) {
        showInfoMessage(
            "Le paiement n'est pas encore confirmé. Votre commande reste bloquée et Thor ne peut pas l'exécuter. Vous pourrez consulter son état en revenant sur cette page."
        );
    }
}

    function showInfoMessage(msg) {
    statusBox.textContent = msg;
    statusBox.className = "mt-6 text-center text-sm font-medium rounded-xl p-4 animate-fade-in-up bg-blue-50 text-blue-700 border border-blue-200";
    statusBox.classList.remove("hidden");
    statusBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
}



/* =====================================================
   GESTION DES NUMÉROS BÉNÉFICIAIRES
   Fonctions communes au parcours de recharge
   et à l'espace Paramètres.
   ===================================================== */

const SAVED_BENEFICIARIES_KEY = 'clic_saved_beneficiaries_v1';

// Références aux éléments HTML existants
const savedBeneficiariesSelect =
    document.getElementById('saved-beneficiaries');

const deleteSavedBeneficiaryBtn =
    document.getElementById('delete-saved-beneficiary');

const savedBeneficiariesFeedback =
    document.getElementById('saved-beneficiaries-feedback') ||
    document.querySelector('.saved-beneficiary-block .field-hint');

let beneficiariesLoadPromise = null;


/* 1. Normalisation du numéro */

function normalizePhone(value) {

    let digits = String(value || '').replace(/\D/g, '');

    // Convertir le format international RDC en format local.
    // Exemple : 243812345678 devient 0812345678.
    if (digits.startsWith('243') && digits.length === 12) {
        digits = '0' + digits.slice(3);
    }

    return digits;
}


/* 2. Lecture des numéros enregistrés */

function readSavedBeneficiaries() {
    try {
        const storedData = localStorage.getItem(SAVED_BENEFICIARIES_KEY);
        if (!storedData) return [];

        const beneficiaries = JSON.parse(storedData);
        if (!Array.isArray(beneficiaries)) return [];

        return beneficiaries
            .filter(item => item && typeof item === 'object')
            .map(item => ({
                id: Number.isInteger(Number(item.id)) && Number(item.id) > 0
                    ? Number(item.id)
                    : null,
                name: String(item.name || '').trim(),
                phone: normalizePhone(item.phone),
                favorite: item.favorite === true
            }))
            .filter(item => item.name && /^\d{10}$/.test(item.phone));
    } catch (error) {
        console.error('[CLIC] Erreur de lecture des bénéficiaires :', error);
        return [];
    }
}


/* 3. Enregistrement des numéros */

function writeSavedBeneficiaries(beneficiaries) {
    try {
        if (!Array.isArray(beneficiaries)) return false;

        const cleanBeneficiaries = beneficiaries
            .map(item => ({
                id: Number.isInteger(Number(item.id)) && Number(item.id) > 0
                    ? Number(item.id)
                    : null,
                name: String(item.name || '').trim(),
                phone: normalizePhone(item.phone),
                favorite: item.favorite === true
            }))
            .filter(item => item.name && /^\d{10}$/.test(item.phone));

        localStorage.setItem(
            SAVED_BENEFICIARIES_KEY,
            JSON.stringify(cleanBeneficiaries)
        );

        // Le module Paramètres synchronise ces changements avec MySQL.
        window.dispatchEvent(new CustomEvent('clic:beneficiaries-cache-changed'));
        return true;
    } catch (error) {
        console.error('[CLIC] Erreur d’enregistrement des bénéficiaires :', error);
        return false;
    }
}

function phoneCompatibleAvecReseau(phone) {
    const configuration = NETWORKS[state.network];
    const numero = normalizePhone(phone);

    return Boolean(
        configuration &&
        /^\d{10}$/.test(numero) &&
        configuration.prefixes.includes(numero.slice(0, 3))
    );
}

function afficherFeedbackBeneficiaires(message, type = '') {
    if (!savedBeneficiariesFeedback) return;

    savedBeneficiariesFeedback.textContent = message;
    savedBeneficiariesFeedback.classList.toggle('is-error', type === 'error');
    savedBeneficiariesFeedback.classList.toggle('is-success', type === 'success');
}

async function chargerBeneficiairesDepuisCompte() {
    if (!savedBeneficiariesSelect) return;
    if (beneficiariesLoadPromise) return beneficiariesLoadPromise;

    afficherFeedbackBeneficiaires('Chargement de vos numéros enregistrés…');

    beneficiariesLoadPromise = (async () => {
        const response = await fetch(`${API_BASE_URL}/api/beneficiaries`, {
            method: 'GET',
            credentials: 'include',
            headers: { 'Accept': 'application/json' }
        });
        const data = await response.json().catch(() => ({}));

        if (!response.ok || data.success !== true) {
            throw new Error(
                data.message || `Impossible de charger les bénéficiaires (HTTP ${response.status}).`
            );
        }

        const liste = Array.isArray(data.beneficiaries)
            ? data.beneficiaries
            : [];

        const propres = liste
            .filter(item => item && typeof item === 'object')
            .map(item => ({
                id: Number(item.id) || null,
                name: String(item.name || '').trim(),
                phone: normalizePhone(item.phone),
                favorite: item.favorite === true
            }))
            .filter(item => item.name && /^\d{10}$/.test(item.phone));

        // La liste reçue de MySQL devient la référence du parcours de commande.
        localStorage.setItem(SAVED_BENEFICIARIES_KEY, JSON.stringify(propres));
        renderSavedBeneficiaries();

        if (propres.length === 0) {
            afficherFeedbackBeneficiaires(
                'Aucun bénéficiaire enregistré dans votre compte CLIC. Ajoutez-en un dans Paramètres > Mes numéros.'
            );
        } else {
            afficherFeedbackBeneficiaires(
                `${propres.length} numéro(s) chargé(s) depuis votre compte CLIC.`,
                'success'
            );
        }
    })();

    try {
        await beneficiariesLoadPromise;
    } catch (error) {
        console.error('[CLIC] Chargement des bénéficiaires du compte :', error);
        // En cas d'indisponibilité de l'API, conserver les numéros déjà en cache.
        renderSavedBeneficiaries();
        afficherFeedbackBeneficiaires(
            `${error.message} Les numéros déjà présents sur cet appareil sont affichés si disponibles.`,
            'error'
        );
    } finally {
        beneficiariesLoadPromise = null;
    }
}



/* 4. Actualisation de la liste dans le parcours de recharge */

function renderSavedBeneficiaries() {
    if (!savedBeneficiariesSelect) return;

    const beneficiaries = readSavedBeneficiaries();
    const previousValue = savedBeneficiariesSelect.value;

    savedBeneficiariesSelect.replaceChildren();

    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'Choisir un numéro enregistré';
    savedBeneficiariesSelect.appendChild(placeholder);

    beneficiaries.forEach(beneficiary => {
        const option = document.createElement('option');
        const compatible = !state.network || phoneCompatibleAvecReseau(beneficiary.phone);

        option.value = beneficiary.phone;
        option.disabled = !compatible;
        option.textContent =
            `${beneficiary.name} — ${beneficiary.phone}` +
            (beneficiary.favorite ? ' ★' : '') +
            (compatible ? '' : ` — incompatible avec ${NETWORKS[state.network].name}`);

        savedBeneficiariesSelect.appendChild(option);
    });

    const stillExistsAndCompatible = beneficiaries.some(
        item => item.phone === previousValue && phoneCompatibleAvecReseau(item.phone)
    );

    savedBeneficiariesSelect.value = stillExistsAndCompatible ? previousValue : '';

    if (deleteSavedBeneficiaryBtn) {
        deleteSavedBeneficiaryBtn.disabled = !savedBeneficiariesSelect.value;
    }
}



/* 5. Sélection d'un numéro enregistré dans le parcours */

if (savedBeneficiariesSelect) {

    savedBeneficiariesSelect.addEventListener('change', () => {

        const selectedPhone = savedBeneficiariesSelect.value;

        if (!selectedPhone || !phoneInput) {
            if (deleteSavedBeneficiaryBtn) {
                deleteSavedBeneficiaryBtn.disabled = true;
            }

            if (phoneInput && state.recipientMode === 'other') {
                state.otherPhone = '';
                state.phone = '';
                phoneInput.value = '';
                phoneInput.dispatchEvent(new Event('input', { bubbles: true }));
            }
            return;
        }

        if (!phoneCompatibleAvecReseau(selectedPhone)) {
            savedBeneficiariesSelect.value = '';
            if (deleteSavedBeneficiaryBtn) deleteSavedBeneficiaryBtn.disabled = true;
            afficherFeedbackBeneficiaires(
                `Ce numéro ne correspond pas au réseau ${NETWORKS[state.network]?.name || 'sélectionné'}.`,
                'error'
            );
            return;
        }

        state.otherPhone = selectedPhone;
        phoneInput.value = selectedPhone;

        // Déclencher la validation existante du numéro.
        phoneInput.dispatchEvent(
            new Event('input', { bubbles: true })
        );

        if (deleteSavedBeneficiaryBtn) {
            deleteSavedBeneficiaryBtn.disabled = false;
        }

    });

}


/* 6. Suppression depuis le parcours de recharge */

if (deleteSavedBeneficiaryBtn) {

    deleteSavedBeneficiaryBtn.addEventListener('click', () => {

        const selectedPhone = savedBeneficiariesSelect.value;

        if (!selectedPhone) return;

        const confirmed = window.confirm(
            'Voulez-vous supprimer ce numéro enregistré ?'
        );

        if (!confirmed) return;

        const beneficiaries = readSavedBeneficiaries();

        const updatedBeneficiaries = beneficiaries.filter(
            item => item.phone !== selectedPhone
        );

        if (writeSavedBeneficiaries(updatedBeneficiaries)) {

            renderSavedBeneficiaries();

            // Actualiser également l'espace Paramètres.
            if (typeof renderSettingsBeneficiaries === 'function') {
                renderSettingsBeneficiaries();
            }

        }

    });

}

/* =========================================
   CLIC — ANNÉE DU COPYRIGHT AUTOMATIQUE
   ========================================= */

(() => {
    const yearElement = document.getElementById('copyright-year');

    if (!yearElement) return;

    let yearUpdateTimer;

    function updateCopyrightYear() {
        const now = new Date();

        // Afficher automatiquement l'année actuelle.
        yearElement.textContent = now.getFullYear();

        // Programmer une nouvelle actualisation au changement d'année.
        const nextYear = new Date(
            now.getFullYear() + 1,
            0, 1, 0, 0, 0, 0
        );

        clearTimeout(yearUpdateTimer);

        yearUpdateTimer = setTimeout(
            updateCopyrightYear,
            nextYear.getTime() - now.getTime() + 1000
        );
    }

    updateCopyrightYear();

    // Actualiser également au retour sur l'onglet.
    window.addEventListener('focus', updateCopyrightYear);

    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
            updateCopyrightYear();
        }
    });
})();


// Affichage initial du cache ; la version synchronisée MySQL est chargée
// à l'ouverture de l'étape destinataire ou au clic sur « Autre numéro ».
renderSavedBeneficiaries();
verifierPaiementAuRetour();
