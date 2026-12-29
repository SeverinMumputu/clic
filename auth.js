(() => {
    "use strict";

    const API_BASE_URL = window.CLIC_API_BASE_URL || window.location.origin;
    const googleButton = document.getElementById("google-signin-button");
    const feedback = document.getElementById("auth-feedback");
    const page = document.querySelector("[data-auth-mode]");
    const nextPage = "index.html";
    let initialisationEnCours = false;
    let nonceGoogle = null;

    function afficherMessage(message, type = "error") {
        if (!feedback) return;
        feedback.textContent = message;
        feedback.className = `auth-feedback is-visible ${type}`;
    }

    function masquerMessage() {
        if (!feedback) return;
        feedback.textContent = "";
        feedback.className = "auth-feedback";
    }

    async function requeteJSON(url, options = {}) {
        const response = await fetch(url, {
            credentials: "include",
            ...options,
            headers: {
                ...(options.headers || {})
            }
        });

        let data = {};
        try {
            data = await response.json();
        } catch (_) {
            // Le serveur n'a pas retourné de JSON exploitable.
        }

        if (!response.ok) {
            throw new Error(data.message || "Une erreur est survenue. Réessayez.");
        }
        return data;
    }

    async function verifierSessionExistante() {
        try {
            const data = await requeteJSON(`${API_BASE_URL}/api/auth/me`);
            if (data.success && data.user) {
                window.location.replace(nextPage);
                return true;
            }
        } catch (_) {
            // Un visiteur non connecté reste sur la page d'authentification.
        }
        return false;
    }

    async function preparerNonce() {
        const data = await requeteJSON(`${API_BASE_URL}/api/auth/google/nonce`);
        if (!data.success || !data.nonce) {
            throw new Error("Impossible de préparer la vérification Google.");
        }
        nonceGoogle = data.nonce;
    }

    async function recevoirIdentiteGoogle(reponseGoogle) {
        masquerMessage();

        if (!reponseGoogle || !reponseGoogle.credential) {
            afficherMessage("Google n'a pas retourné de jeton d'identification.");
            return;
        }

        if (googleButton) {
            googleButton.setAttribute("aria-busy", "true");
            googleButton.classList.add("is-loading");
        }

        try {
            const data = await requeteJSON(`${API_BASE_URL}/api/auth/google`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ credential: reponseGoogle.credential })
            });

            if (!data.success || !data.user) {
                throw new Error(data.message || "Authentification impossible.");
            }

            afficherMessage(
                data.nouveauCompte ? "Votre compte CLIC est créé. Redirection…" : "Connexion réussie. Redirection…",
                "success"
            );

            window.location.replace(nextPage);

        } catch (error) {
            console.error("[CLIC AUTH]", error);
            afficherMessage(
                `${error.message || "La connexion Google a échoué."} Actualisez la page pour recommencer.`,
                "error"
            );
        } finally {
            if (googleButton) {
                googleButton.removeAttribute("aria-busy");
                googleButton.classList.remove("is-loading");
            }
        }
    }

    async function initialiserGoogle() {
        if (initialisationEnCours) return;
        if (!window.google || !window.google.accounts || !window.google.accounts.id) return;
        initialisationEnCours = true;

        try {
            const [configuration] = await Promise.all([
                requeteJSON(`${API_BASE_URL}/api/auth/google/config`),
                preparerNonce()
            ]);

            if (!configuration.success || !configuration.clientId) {
                throw new Error("L'identifiant client Google n'est pas configuré.");
            }

            window.google.accounts.id.initialize({
                client_id: configuration.clientId,
                nonce: nonceGoogle,
                ux_mode: "popup",
                context: page?.dataset.authMode === "inscription" ? "signup" : "signin",
                callback: recevoirIdentiteGoogle,
                auto_select: false,
                cancel_on_tap_outside: true
            });

            window.google.accounts.id.renderButton(googleButton, {
                type: "standard",
                theme: "outline",
                size: "large",
                text: "continue_with",
                shape: "rectangular",
                logo_alignment: "left",
                width: Math.min(340, googleButton.clientWidth || 340)
            });

        } catch (error) {
            console.error("[CLIC AUTH] Initialisation Google impossible :", error);
            afficherMessage(error.message || "Le service Google est momentanément indisponible.");
        }
    }

    // L'attribut onload du script GIS appelle cette fonction globale.
    window.initialiserAuthentificationGoogle = initialiserGoogle;

    document.addEventListener("DOMContentLoaded", async () => {
        const alreadySignedIn = await verifierSessionExistante();
        if (alreadySignedIn) return;

        // GIS est chargé en asynchrone. S'il est déjà présent, on l'initialise.
        if (window.google?.accounts?.id) {
            initialiserGoogle();
        }
    });
})();
