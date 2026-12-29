(() => {
    "use strict";

    const API_BASE_URL = String(
    window.CLIC_API_BASE_URL ||
    "https://backend-clic.vercel.app"
).replace(/\/+$/, "");

    const CLE_BENEFICIAIRES = "clic_saved_beneficiaries_v1";

    // =====================================================
    // ÉLÉMENTS DU MENU ET DU PROFIL
    // =====================================================

    const menuToggle = document.getElementById("menu-toggle");
    const settingsDrawer = document.getElementById("settings-drawer");
    const settingsBackdrop = document.getElementById("settings-backdrop");
    const settingsCloseBtn = document.getElementById("settings-close");

    const settingsUserName = document.getElementById("settings-user-name");
    const settingsAccountStatus = document.getElementById("settings-account-status");
    const settingsProfileName = document.getElementById("settings-profile-name");
    const settingsProfilePhone = document.getElementById("settings-profile-phone");
    const settingsProfileEmail = document.getElementById("settings-profile-email");
    const settingsPhoneVerification = document.getElementById("settings-phone-verification");
    const settingsEmailVerification = document.getElementById("settings-email-verification");

    const profileEditBtn = document.getElementById("settings-edit-profile");
    const profileForm = document.getElementById("settings-profile-form");
    const profileFirstName = document.getElementById("settings-profile-first-name");
    const profileLastName = document.getElementById("settings-profile-last-name");
    const profilePhone = document.getElementById("settings-profile-phone-input");
    const profileFeedback = document.getElementById("settings-profile-feedback");
    const profileCancelBtn = document.getElementById("settings-profile-cancel");

    // =====================================================
    // BÉNÉFICIAIRES
    // =====================================================

    const settingsBeneficiariesList =
        document.getElementById("settings-beneficiaries-list");
    const settingsAddBeneficiaryBtn =
        document.getElementById("settings-add-beneficiary");
    const settingsBeneficiaryForm =
        document.getElementById("settings-beneficiary-form");
    const settingsBeneficiaryName =
        document.getElementById("settings-beneficiary-name");
    const settingsBeneficiaryPhone =
        document.getElementById("settings-beneficiary-phone");
    const settingsBeneficiaryFeedback =
        document.getElementById("settings-beneficiary-feedback");
    const settingsCancelBeneficiaryBtn =
        document.getElementById("settings-cancel-beneficiary");

    let beneficiairesServeur = [];
    let beneficiaireEnEditionId = null;
    let settingsCloseTimer = null;
    let settingsPreviousFocus = null;
    let initialisationEnCours = false;
    let synchronisationEnCours = Promise.resolve();

    // =====================================================
    // PRÉFÉRENCES ET SESSIONS
    // =====================================================

    const preferencesFeedback =
        document.getElementById("settings-preferences-feedback");

    const preferencesElements = {
        notificationsConfirmation: document.getElementById("settings-notify-success"),
        notificationsEchecs: document.getElementById("settings-notify-failure"),
        notificationsCommerciales: document.getElementById("settings-notify-marketing")
    };

    const sessionsLoadBtn = document.getElementById("settings-load-sessions");
    const sessionsList = document.getElementById("settings-sessions-list");

    const PREFERENCES_PAR_DEFAUT = {
        notificationsConfirmation: true,
        notificationsEchecs: true,
        notificationsCommerciales: false
    };

    // =====================================================
    // OUTILS API
    // =====================================================

    async function apiJSON(chemin, options = {}) {
        const entetes = {
            Accept: "application/json",
            ...(options.body ? { "Content-Type": "application/json" } : {}),
            ...(options.headers || {})
        };

        const response = await fetch(`${API_BASE_URL}${chemin}`, {
            credentials: "include",
            ...options,
            headers: entetes
        });

        let data = {};
        try {
            data = await response.json();
        } catch (_) {
            // Une réponse non JSON sera signalée ci-dessous.
        }

        if (!response.ok) {
            throw new Error(
                data.message || `La requête a échoué (HTTP ${response.status}).`
            );
        }

        return data;
    }

    function normaliserTelephone(value) {
        let chiffres = String(value || "").replace(/\D/g, "");

        if (chiffres.startsWith("243") && chiffres.length === 12) {
            chiffres = `0${chiffres.slice(3)}`;
        }

        return chiffres;
    }

    function afficherFeedback(element, message, type = "error") {
        if (!element) return;
        element.textContent = message;
        element.classList.toggle("is-error", type === "error");
        element.classList.toggle("is-success", type === "success");
    }

    function getSettingsProfile() {
        const profile = window.CLIC_USER || window.CLIC_PROFILE || null;
        return profile && typeof profile === "object" ? profile : null;
    }

    function getVerificationLabel(value) {
        if (value === true) return "Vérifié par Google";
        if (value === false) return "Non vérifié";
        return "Statut indisponible";
    }

    // =====================================================
    // AFFICHAGE DU PROFIL
    // =====================================================

    function renderSettingsProfile() {
        const profile = getSettingsProfile();

        if (!profile) {
            if (settingsUserName) settingsUserName.textContent = "Compte CLIC";
            if (settingsAccountStatus) settingsAccountStatus.textContent = "Connexion requise";
            if (settingsProfileName) settingsProfileName.textContent = "Non renseigné";
            if (settingsProfilePhone) settingsProfilePhone.textContent = "Non renseigné";
            if (settingsProfileEmail) settingsProfileEmail.textContent = "Non renseignée";
            if (settingsPhoneVerification) settingsPhoneVerification.textContent = "";
            if (settingsEmailVerification) settingsEmailVerification.textContent = "";
            return;
        }

        const nomComplet =
            profile.name ||
            [profile.firstName, profile.lastName].filter(Boolean).join(" ") ||
            profile.email ||
            "Compte CLIC";

        if (settingsUserName) settingsUserName.textContent = nomComplet;
        if (settingsAccountStatus) {
            settingsAccountStatus.textContent = "Compte connecté avec Google";
        }
        if (settingsProfileName) {
            settingsProfileName.textContent = nomComplet;
        }
        const telephoneProfil = String(profile.phone ?? "").trim();
        if (settingsProfilePhone) {
            settingsProfilePhone.textContent = telephoneProfil || "Non renseigné";
        }
        if (settingsProfileEmail) {
            settingsProfileEmail.textContent =
                profile.email && profile.email.trim()
                    ? profile.email
                    : "Non renseignée";
        }
        if (settingsPhoneVerification) {
            settingsPhoneVerification.textContent = profile.phone
                ? (profile.phoneVerified ? "Vérifié" : "")
                : "À renseigner";
        }
        if (settingsEmailVerification) {
            settingsEmailVerification.textContent =
                getVerificationLabel(profile.emailVerified);
        }
    }

    function ouvrirEditionProfil() {
        const profile = getSettingsProfile();
        if (!profile || !profileForm) return;

        if (profileFirstName) profileFirstName.value = profile.firstName || "";
        if (profileLastName) profileLastName.value = profile.lastName || "";
        if (profilePhone) profilePhone.value = profile.phone || "";

        afficherFeedback(profileFeedback, "");
        profileForm.hidden = false;
        if (profileEditBtn) {
            profileEditBtn.hidden = true;
            profileEditBtn.setAttribute("aria-expanded", "true");
        }
        profileFirstName?.focus();
    }

    function annulerEditionProfil() {
        profileForm?.reset();
        if (profileForm) profileForm.hidden = true;
        if (profileEditBtn) {
            profileEditBtn.hidden = false;
            profileEditBtn.setAttribute("aria-expanded", "false");
        }
        afficherFeedback(profileFeedback, "");
    }

    async function enregistrerProfil(event) {
        event.preventDefault();

        const firstName = String(profileFirstName?.value || "").trim();
        const lastName = String(profileLastName?.value || "").trim();
        const phone = normaliserTelephone(profilePhone?.value || "");

        if (!firstName && !lastName) {
            afficherFeedback(
                profileFeedback,
                "Veuillez renseigner au moins le prénom ou le nom."
            );
            return;
        }

        if (phone && !/^\d{10}$/.test(phone)) {
            afficherFeedback(
                profileFeedback,
                "Le numéro doit contenir 10 chiffres (ex. : 0812345678)."
            );
            return;
        }

        const submitBtn = profileForm.querySelector('[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;

        try {
            const data = await apiJSON("/api/profile", {
                method: "PATCH",
                body: JSON.stringify({ firstName, lastName, phone })
            });

            window.CLIC_USER = data.user;
            renderSettingsProfile();

            // Garder le formulaire ouvert afin que le message de confirmation
            // reste visible à l'utilisateur.
            if (profileFirstName) profileFirstName.value = data.user.firstName || "";
            if (profileLastName) profileLastName.value = data.user.lastName || "";
            if (profilePhone) profilePhone.value = data.user.phone || "";

            // Le numéro du profil est aussi celui proposé par « Pour moi ».
            document.dispatchEvent(new CustomEvent("clic:profile-updated"));

            afficherFeedback(
                profileFeedback,
                "Vos informations ont été enregistrées.",
                "success"
            );
        } catch (error) {
            afficherFeedback(profileFeedback, error.message);
        } finally {
            if (submitBtn) submitBtn.disabled = false;
        }
    }

    // =====================================================
    // CHARGEMENT ET CACHE DES BÉNÉFICIAIRES
    // =====================================================

    function mettreAJourCacheBeneficiaires(liste) {
        const cache = liste.map(item => ({
            name: String(item.name || "").trim(),
            phone: normaliserTelephone(item.phone),
            favorite: Boolean(item.favorite)
        }));

        localStorage.setItem(CLE_BENEFICIAIRES, JSON.stringify(cache));

        if (typeof renderSavedBeneficiaries === "function") {
            renderSavedBeneficiaries();
        }

        return cache;
    }

    async function obtenirBeneficiairesServeur() {
        const data = await apiJSON("/api/beneficiaries");
        return Array.isArray(data.beneficiaries) ? data.beneficiaries : [];
    }

    async function chargerBeneficiairesServeur() {
        let distants = await obtenirBeneficiairesServeur();

        // Migration unique : si la base ne contient encore aucun bénéficiaire,
        // importer les anciens numéros conservés localement sur cet appareil.
        const anciensLocaux =
            typeof readSavedBeneficiaries === "function"
                ? readSavedBeneficiaries()
                : [];

        if (distants.length === 0 && anciensLocaux.length > 0) {
            for (const item of anciensLocaux) {
                try {
                    await apiJSON("/api/beneficiaries", {
                        method: "POST",
                        body: JSON.stringify({
                            name: item.name,
                            phone: item.phone,
                            favorite: item.favorite
                        })
                    });
                } catch (error) {
                    // Un doublon éventuel ne doit pas interrompre la migration.
                    console.warn("[CLIC] Migration bénéficiaire :", error.message);
                }
            }

            distants = await obtenirBeneficiairesServeur();
        }

        beneficiairesServeur = distants;
        mettreAJourCacheBeneficiaires(distants);
        renderSettingsBeneficiaries();

        return distants;
    }

    // Quand le parcours de recharge supprime un numéro depuis son cache,
    // répercuter la différence dans MySQL.
    async function synchroniserCacheBeneficiairesVersServeur() {
        const locaux =
            typeof readSavedBeneficiaries === "function"
                ? readSavedBeneficiaries()
                : [];

        const distants = await obtenirBeneficiairesServeur();
        const numerosLocaux = new Set(locaux.map(item => item.phone));
        const numerosDistants = new Map(distants.map(item => [item.phone, item]));

        for (const distant of distants) {
            if (!numerosLocaux.has(distant.phone)) {
                await apiJSON(`/api/beneficiaries/${distant.id}`, {
                    method: "DELETE"
                });
            }
        }

        for (const local of locaux) {
            const distant = numerosDistants.get(local.phone);

            if (!distant) {
                await apiJSON("/api/beneficiaries", {
                    method: "POST",
                    body: JSON.stringify(local)
                });
            } else if (
                distant.name !== local.name ||
                Boolean(distant.favorite) !== Boolean(local.favorite)
            ) {
                await apiJSON(`/api/beneficiaries/${distant.id}`, {
                    method: "PUT",
                    body: JSON.stringify(local)
                });
            }
        }

        await chargerBeneficiairesServeur();
    }

    window.addEventListener("clic:beneficiaries-cache-changed", () => {
        // Sérialiser les synchronisations pour éviter deux écritures simultanées.
        synchronisationEnCours = synchronisationEnCours
            .then(synchroniserCacheBeneficiairesVersServeur)
            .catch(error => {
                console.error("[CLIC] Synchronisation des bénéficiaires :", error);
            });
    });

    // =====================================================
    // AFFICHAGE ET ACTIONS SUR LES BÉNÉFICIAIRES
    // =====================================================

    function renderSettingsBeneficiaries() {
        if (!settingsBeneficiariesList) return;

        settingsBeneficiariesList.replaceChildren();

        if (beneficiairesServeur.length === 0) {
            const emptyMessage = document.createElement("p");
            emptyMessage.className = "settings-empty";
            emptyMessage.textContent = "Aucun numéro enregistré.";
            settingsBeneficiariesList.appendChild(emptyMessage);
            return;
        }

        beneficiairesServeur.forEach(beneficiary => {
            const row = document.createElement("div");
            row.className = "settings-beneficiary";

            const info = document.createElement("div");
            info.className = "settings-beneficiary-info";

            const name = document.createElement("strong");
            name.textContent = beneficiary.name || "Bénéficiaire";

            const phone = document.createElement("span");
            phone.textContent = beneficiary.phone || "";

            info.append(name, phone);

            const actions = document.createElement("div");
            actions.className = "settings-beneficiary-actions";

            const favoriteBtn = document.createElement("button");
            favoriteBtn.type = "button";
            favoriteBtn.dataset.settingsAction = "favorite";
            favoriteBtn.dataset.id = String(beneficiary.id);
            favoriteBtn.textContent = beneficiary.favorite
                ? "Favori"
                : "Définir favori";
            favoriteBtn.classList.toggle(
                "is-favorite",
                Boolean(beneficiary.favorite)
            );

            const editBtn = document.createElement("button");
            editBtn.type = "button";
            editBtn.dataset.settingsAction = "edit";
            editBtn.dataset.id = String(beneficiary.id);
            editBtn.textContent = "Modifier";

            const deleteBtn = document.createElement("button");
            deleteBtn.type = "button";
            deleteBtn.dataset.settingsAction = "delete";
            deleteBtn.dataset.id = String(beneficiary.id);
            deleteBtn.textContent = "Supprimer";

            actions.append(favoriteBtn, editBtn, deleteBtn);
            row.append(info, actions);
            settingsBeneficiariesList.appendChild(row);
        });
    }

    function ouvrirFormulaireBeneficiaire(beneficiary = null) {
        beneficiaireEnEditionId = beneficiary ? Number(beneficiary.id) : null;

        settingsBeneficiaryForm?.reset();
        if (settingsBeneficiaryName) {
            settingsBeneficiaryName.value = beneficiary?.name || "";
        }
        if (settingsBeneficiaryPhone) {
            settingsBeneficiaryPhone.value = beneficiary?.phone || "";
        }

        afficherFeedback(settingsBeneficiaryFeedback, "");
        if (settingsAddBeneficiaryBtn) settingsAddBeneficiaryBtn.hidden = true;
        if (settingsBeneficiaryForm) settingsBeneficiaryForm.hidden = false;
        settingsBeneficiaryName?.focus();
    }

    function annulerFormulaireBeneficiaire() {
        beneficiaireEnEditionId = null;
        settingsBeneficiaryForm?.reset();
        if (settingsBeneficiaryForm) settingsBeneficiaryForm.hidden = true;
        if (settingsAddBeneficiaryBtn) settingsAddBeneficiaryBtn.hidden = false;
        afficherFeedback(settingsBeneficiaryFeedback, "");
    }

    async function enregistrerBeneficiaire(event) {
        event.preventDefault();

        const name = String(settingsBeneficiaryName?.value || "").trim();
        const phone = normaliserTelephone(settingsBeneficiaryPhone?.value || "");

        if (!name) {
            afficherFeedback(settingsBeneficiaryFeedback, "Veuillez renseigner le nom du bénéficiaire.");
            return;
        }

        if (!/^\d{10}$/.test(phone)) {
            afficherFeedback(settingsBeneficiaryFeedback, "Veuillez saisir un numéro valide de 10 chiffres.");
            return;
        }

        const bouton = settingsBeneficiaryForm.querySelector('[type="submit"]');
        if (bouton) bouton.disabled = true;

        try {
            const modification = beneficiaireEnEditionId !== null;
            const beneficiaireActuel = modification
                ? beneficiairesServeur.find(
                    item => Number(item.id) === Number(beneficiaireEnEditionId)
                )
                : null;

            const payload = {
                name,
                phone,
                favorite: Boolean(beneficiaireActuel?.favorite)
            };

            await apiJSON(
                modification
                    ? `/api/beneficiaries/${beneficiaireEnEditionId}`
                    : "/api/beneficiaries",
                {
                    method: modification ? "PUT" : "POST",
                    body: JSON.stringify(payload)
                }
            );

            await chargerBeneficiairesServeur();
            annulerFormulaireBeneficiaire();
        } catch (error) {
            afficherFeedback(settingsBeneficiaryFeedback, error.message);
        } finally {
            if (bouton) bouton.disabled = false;
        }
    }

    async function traiterActionBeneficiaire(event) {
        const button = event.target.closest("button[data-settings-action]");
        if (!button) return;

        const id = Number(button.dataset.id);
        const beneficiary = beneficiairesServeur.find(item => Number(item.id) === id);
        if (!beneficiary) return;

        const action = button.dataset.settingsAction;
        button.disabled = true;

        try {
            if (action === "edit") {
                ouvrirFormulaireBeneficiaire(beneficiary);
                return;
            }

            if (action === "favorite") {
                await apiJSON(`/api/beneficiaries/${id}`, {
                    method: "PUT",
                    body: JSON.stringify({
                        name: beneficiary.name,
                        phone: beneficiary.phone,
                        favorite: !Boolean(beneficiary.favorite)
                    })
                });
                await chargerBeneficiairesServeur();
                return;
            }

            if (action === "delete") {
                const confirmed = window.confirm(
                    "Voulez-vous vraiment supprimer ce numéro enregistré ?"
                );
                if (!confirmed) return;

                await apiJSON(`/api/beneficiaries/${id}`, {
                    method: "DELETE"
                });
                await chargerBeneficiairesServeur();

                if (beneficiaireEnEditionId === id) {
                    annulerFormulaireBeneficiaire();
                }
            }
        } catch (error) {
            console.error("[CLIC] Action bénéficiaire :", error);
            afficherFeedback(
                settingsBeneficiaryFeedback,
                error.message || "Impossible de modifier ce bénéficiaire."
            );
        } finally {
            button.disabled = false;
        }
    }

    // =====================================================
    // PRÉFÉRENCES DE NOTIFICATION
    // =====================================================

    function afficherPreferences(preferences) {
        Object.entries(preferencesElements).forEach(([cle, element]) => {
            if (element) {
                element.checked = Boolean(
                    preferences[cle] ?? PREFERENCES_PAR_DEFAUT[cle]
                );
            }
        });
    }

    async function chargerPreferences() {
        const data = await apiJSON("/api/preferences");
        afficherPreferences(data.preferences || PREFERENCES_PAR_DEFAUT);
    }

    async function enregistrerPreference(cle, valeur, element) {
        const ancienneValeur = !valeur;
        element.disabled = true;

        try {
            const data = await apiJSON("/api/preferences", {
                method: "PATCH",
                body: JSON.stringify({ [cle]: valeur })
            });

            afficherPreferences(data.preferences || {});
            afficherFeedback(
                preferencesFeedback,
                "Préférence enregistrée.",
                "success"
            );
        } catch (error) {
            element.checked = ancienneValeur;
            afficherFeedback(preferencesFeedback, error.message);
        } finally {
            element.disabled = false;
        }
    }

    // =====================================================
    // SESSIONS CLIC
    // =====================================================

    function formaterDate(value) {
        if (!value) return "Date indisponible";

        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "Date indisponible";

        return new Intl.DateTimeFormat("fr-FR", {
            dateStyle: "medium",
            timeStyle: "short"
        }).format(date);
    }

    function renderSessions(sessions) {
        if (!sessionsList) return;

        sessionsList.replaceChildren();

        if (!sessions.length) {
            const empty = document.createElement("p");
            empty.className = "settings-empty";
            empty.textContent = "Aucune session à afficher.";
            sessionsList.appendChild(empty);
            return;
        }

        sessions.forEach(session => {
            const row = document.createElement("div");
            row.className = "settings-beneficiary settings-session";

            const info = document.createElement("div");
            info.className = "settings-beneficiary-info";

            const title = document.createElement("strong");
            title.textContent = session.current
                ? "Session actuelle"
                : "Autre session CLIC";

            const details = document.createElement("span");
            details.textContent =
                `${session.userAgent || "Navigateur non identifié"} — ` +
                `Ouverte le ${formaterDate(session.createdAt)}`;

            const status = document.createElement("small");
            status.textContent =
                session.status === "active"
                    ? "Active"
                    : session.status === "revoked"
                        ? "Révoquée"
                        : "Expirée";

            info.append(title, details, status);
            row.appendChild(info);

            if (!session.current && session.status === "active") {
                const revokeBtn = document.createElement("button");
                revokeBtn.type = "button";
                revokeBtn.className = "settings-cancel-btn";
                revokeBtn.dataset.sessionRevoke = String(session.id);
                revokeBtn.textContent = "Révoquer";
                row.appendChild(revokeBtn);
            }

            sessionsList.appendChild(row);
        });
    }

    async function chargerSessions() {
        if (sessionsLoadBtn) sessionsLoadBtn.disabled = true;

        try {
            const data = await apiJSON("/api/auth/sessions");
            renderSessions(Array.isArray(data.sessions) ? data.sessions : []);
        } catch (error) {
            if (sessionsList) {
                sessionsList.textContent = error.message;
            }
        } finally {
            if (sessionsLoadBtn) sessionsLoadBtn.disabled = false;
        }
    }

    async function traiterRevocationSession(event) {
        const button = event.target.closest("button[data-session-revoke]");
        if (!button) return;

        const id = Number(button.dataset.sessionRevoke);
        if (!Number.isInteger(id) || id <= 0) return;

        if (!window.confirm("Révoquer cette session CLIC ?")) return;

        button.disabled = true;

        try {
            await apiJSON(`/api/auth/sessions/${id}`, {
                method: "DELETE"
            });
            await chargerSessions();
        } catch (error) {
            button.disabled = false;
            window.alert(error.message);
        }
    }

    // =====================================================
    // OUVERTURE / FERMETURE DU MENU
    // =====================================================

    function openSettingsDrawer() {
        if (!settingsDrawer || !settingsBackdrop) return;

        if (settingsCloseTimer) {
            window.clearTimeout(settingsCloseTimer);
            settingsCloseTimer = null;
        }

        settingsPreviousFocus = document.activeElement;

        renderSettingsProfile();
        renderSettingsBeneficiaries();

        settingsBackdrop.hidden = false;
        settingsDrawer.inert = false;
        settingsDrawer.setAttribute("aria-hidden", "false");

        requestAnimationFrame(() => {
            settingsDrawer.classList.add("is-open");
            settingsBackdrop.classList.add("is-visible");
        });

        menuToggle?.setAttribute("aria-expanded", "true");
        document.body.classList.add("settings-open");
        settingsCloseBtn?.focus();
    }

    function closeSettingsDrawer() {
        if (!settingsDrawer || !settingsBackdrop) return;

        settingsDrawer.classList.remove("is-open");
        settingsBackdrop.classList.remove("is-visible");
        settingsDrawer.setAttribute("aria-hidden", "true");
        settingsDrawer.inert = true;

        menuToggle?.setAttribute("aria-expanded", "false");
        document.body.classList.remove("settings-open");

        settingsCloseTimer = window.setTimeout(() => {
            settingsBackdrop.hidden = true;
            settingsCloseTimer = null;
        }, 300);

        if (
            settingsPreviousFocus &&
            typeof settingsPreviousFocus.focus === "function"
        ) {
            settingsPreviousFocus.focus();
        }
    }

    menuToggle?.addEventListener("click", openSettingsDrawer);
    settingsCloseBtn?.addEventListener("click", closeSettingsDrawer);
    settingsBackdrop?.addEventListener("click", closeSettingsDrawer);

    document.addEventListener("keydown", event => {
        if (
            event.key === "Escape" &&
            settingsDrawer?.classList.contains("is-open")
        ) {
            closeSettingsDrawer();
        }
    });

    settingsDrawer?.addEventListener("keydown", event => {
        if (event.key !== "Tab") return;

        const focusable = Array.from(
            settingsDrawer.querySelectorAll(
                'button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'
            )
        ).filter(element => !element.hidden);

        if (!focusable.length) return;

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

    // =====================================================
    // ÉVÉNEMENTS DES FORMULAIRES ET DES LISTES
    // =====================================================

    profileEditBtn?.addEventListener("click", ouvrirEditionProfil);
    profileCancelBtn?.addEventListener("click", annulerEditionProfil);
    profileForm?.addEventListener("submit", enregistrerProfil);

    settingsAddBeneficiaryBtn?.addEventListener(
        "click",
        () => ouvrirFormulaireBeneficiaire()
    );
    settingsCancelBeneficiaryBtn?.addEventListener(
        "click",
        annulerFormulaireBeneficiaire
    );
    settingsBeneficiaryForm?.addEventListener(
        "submit",
        enregistrerBeneficiaire
    );
    settingsBeneficiariesList?.addEventListener(
        "click",
        traiterActionBeneficiaire
    );

    Object.entries(preferencesElements).forEach(([cle, element]) => {
        element?.addEventListener("change", () => {
            enregistrerPreference(cle, element.checked, element);
        });
    });

    sessionsLoadBtn?.addEventListener("click", chargerSessions);
    sessionsList?.addEventListener("click", traiterRevocationSession);

    // =====================================================
    // INITIALISATION APPELÉE APRÈS LA VALIDATION DE SESSION
    // =====================================================

    async function initialiserParametresUtilisateur() {
        if (initialisationEnCours) return;
        initialisationEnCours = true;

        renderSettingsProfile();

        const resultats = await Promise.allSettled([
            chargerBeneficiairesServeur(),
            chargerPreferences()
        ]);

        resultats.forEach(resultat => {
            if (resultat.status === "rejected") {
                console.error(
                    "[CLIC PARAMÈTRES] Initialisation impossible :",
                    resultat.reason
                );
            }
        });

        initialisationEnCours = false;
    }

    window.initialiserParametresUtilisateur =
        initialiserParametresUtilisateur;

    // L'API de paramètres peut aussi être utilisée après un rafraîchissement du profil.
    window.renderSettingsProfile = renderSettingsProfile;
})();
