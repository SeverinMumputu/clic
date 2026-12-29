(() => {
    "use strict";

    const API_BASE_URL = String(
    window.CLIC_API_BASE_URL ||
    "https://backend-clic.vercel.app"
).replace(/\/+$/, "");

    const pageConnexion = "connexion.html";

    async function verifierAccesEtChargerProfil() {
        try {
            const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
                method: "GET",
                credentials: "include",
                headers: { "Accept": "application/json" }
            });

            if (response.status === 401) {
                window.location.replace(`${pageConnexion}?next=index.html`);
                return;
            }

            const data = await response.json();
            if (!response.ok || data.success !== true || !data.user) {
                throw new Error(data.message || "Vérification de session impossible.");
            }

            window.CLIC_USER = {
                id: data.user.id,
                name: data.user.name,
                firstName: data.user.firstName,
                lastName: data.user.lastName,
                email: data.user.email,
                emailVerified: data.user.emailVerified,
                phone: data.user.phone,
                phoneVerified: data.user.phoneVerified,
                picture: data.user.picture
            };

            const nom = document.getElementById("settings-user-name");
            const statut = document.getElementById("settings-account-status");
            const avatar = document.querySelector(".settings-avatar");

            if (nom) nom.textContent = data.user.name || "Compte CLIC";
            if (statut) statut.textContent = "Compte connecté avec Google";
            if (avatar && data.user.picture) {
                avatar.textContent = "";
                avatar.style.backgroundImage = `url("${data.user.picture.replace(/["\\]/g, "")}")`;
                avatar.style.backgroundSize = "cover";
                avatar.style.backgroundPosition = "center";
            }

            // Charger les bénéficiaires et paramètres associés au compte MySQL
            // uniquement après confirmation de la session CLIC.
            if (typeof window.initialiserParametresUtilisateur === "function") {
                try {
                    await window.initialiserParametresUtilisateur();
                } catch (error) {
                    console.error("[CLIC PARAMÈTRES] Initialisation :", error);
                }
            }

            document.body.classList.remove("auth-verification-pending");
            const loader = document.getElementById("auth-loading");
            if (loader) loader.hidden = true;

        } catch (error) {
            console.error("[CLIC SESSION]", error);
            const loader = document.getElementById("auth-loading");
            if (loader) {
                loader.textContent = "Impossible de vérifier votre session. Vérifiez votre connexion puis actualisez la page.";
                loader.classList.add("has-error");
            }
        }
    }

    function afficherRetourDeconnexion(message, type = "") {
        const feedback = document.getElementById("settings-logout-feedback");
        if (!feedback) return;

        feedback.textContent = message;
        feedback.classList.toggle("is-error", type === "error");
        feedback.classList.toggle("is-success", type === "success");
    }

    async function deconnecterUtilisateur() {
        const bouton = document.getElementById("settings-logout-btn");
        if (!bouton || bouton.disabled) return;

        const confirmer = window.confirm("Voulez-vous vraiment vous déconnecter de CLIC ?");
        if (!confirmer) return;

        bouton.disabled = true;
        bouton.setAttribute("aria-busy", "true");
        afficherRetourDeconnexion("Déconnexion en cours…");

        try {
            const response = await fetch(`${API_BASE_URL}/api/auth/logout`, {
                method: "POST",
                credentials: "include",
                headers: {
                    "Accept": "application/json",
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({})
            });

            let data = {};
            try {
                data = await response.json();
            } catch (_) {
                // Une réponse sans JSON valide sera traitée comme un échec.
            }

            if (!response.ok || data.success !== true) {
                throw new Error(
                    data.message || `La déconnexion a échoué (HTTP ${response.status}).`
                );
            }

            // Le backend a révoqué la session et supprimé le cookie HTTPOnly.
            window.CLIC_USER = null;
            window.CLIC_PROFILE = null;
            afficherRetourDeconnexion("Déconnexion réussie. Redirection…", "success");
            window.location.replace(pageConnexion);

        } catch (error) {
            console.error("[CLIC SESSION] Déconnexion impossible :", error);
            afficherRetourDeconnexion(
                error.message || "Impossible de fermer votre session. Vérifiez votre connexion et réessayez.",
                "error"
            );
            bouton.disabled = false;
            bouton.removeAttribute("aria-busy");
        }
    }

    document.addEventListener("DOMContentLoaded", () => {
        const bouton = document.getElementById("settings-logout-btn");
        if (bouton) bouton.addEventListener("click", deconnecterUtilisateur);
        verifierAccesEtChargerProfil();
    });
})();
