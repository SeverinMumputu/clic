(() => {
    "use strict";

const API_BASE_URL = String(
    window.CLIC_API_BASE_URL ||
    "https://backend-clic.vercel.app"
).replace(/\/+$/, "");

    const currentBox = document.getElementById("subscription-current");
    const plansBox = document.getElementById("subscription-plans");
    const feedbackBox = document.getElementById("subscription-feedback");
    const historyBox = document.getElementById("subscription-history");
    const offersGrid = document.getElementById("offers-grid");
    const purchasePolicyBox = document.getElementById("purchase-policy-feedback");
    const submitButton = document.getElementById("submit-btn");

    let etatAbonnement = { active: null, pending: null, retryable: null, history: [] };
    let etatAbonnementDisponible = false;
    let formulesDisponibles = false;
    let plansDisponibles = [];
    let offresDisponibles = [];
    let offreSelectionnee = null;
    let verificationAchatEnCours = false;
    let versionVerificationAchat = 0;

    function creerElement(tag, className, content) {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (content !== undefined && content !== null) {
            element.textContent = String(content);
        }
        return element;
    }

    function afficherFeedback(message, type = "info") {
        if (!feedbackBox) return;
        feedbackBox.textContent = message;
        feedbackBox.className = `subscription-feedback is-${type}`;
        feedbackBox.hidden = !message;
    }

    async function apiJSON(path, options = {}) {
        const response = await fetch(`${API_BASE_URL}${path}`, {
            credentials: "include",
            ...options,
            headers: {
                Accept: "application/json",
                ...(options.body ? { "Content-Type": "application/json" } : {}),
                ...(options.headers || {})
            }
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok || data.success !== true) {
            const error = new Error(data.message || `La requête a échoué (HTTP ${response.status}).`);
            error.status = response.status;
            error.code = data.code || null;
            throw error;
        }
        return data;
    }

    function formaterDate(value) {
        if (!value) return "Date indisponible";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "Date indisponible";
        return new Intl.DateTimeFormat("fr-FR", {
            dateStyle: "long",
            timeStyle: "short"
        }).format(date);
    }

    function formaterPrix(value) {
        return `${new Intl.NumberFormat("fr-FR").format(Number(value) || 0)} FC`;
    }

    function renderCurrentSubscription() {
        if (!currentBox) return;
        currentBox.replaceChildren();

        if (!etatAbonnementDisponible) {
            currentBox.appendChild(
                creerElement(
                    "p",
                    "subscription-current-empty",
                    "L'état de votre abonnement ne peut pas être vérifié pour le moment. Les formules restent consultables, mais la souscription est temporairement désactivée pour éviter un double paiement."
                )
            );
            return;
        }

        const { active, pending, retryable } = etatAbonnement;

        if (active) {
            const title = creerElement("strong", "subscription-current-title", `Formule ${active.formuleNom} active`);
            const details = creerElement(
                "p",
                "subscription-current-copy",
                `Valide du ${formaterDate(active.dateDebut)} au ${formaterDate(active.dateFin)}.`
            );
            const note = creerElement(
                "p",
                "subscription-current-note",
                "Les achats multiples sont autorisés pendant cette période, sous réserve de la disponibilité de l'offre et du réseau. La formule a été activée après confirmation du paiement par webhook."
            );
            currentBox.append(title, details, note);
            return;
        }

        const demandeRecuperable = pending || retryable;
        if (demandeRecuperable) {
            const paiementEnAttente = demandeRecuperable.statut === "en_attente_paiement";
            const title = creerElement(
                "strong",
                "subscription-current-title",
                paiementEnAttente
                    ? `Demande ${demandeRecuperable.formuleNom} en attente de paiement`
                    : `Paiement ${demandeRecuperable.formuleNom} non abouti`
            );
            const details = creerElement(
                "p",
                "subscription-current-copy",
                `Montant : ${formaterPrix(demandeRecuperable.montantFC)}. Référence CLIC : ${demandeRecuperable.reference}.`
            );
            const note = creerElement(
                "p",
                "subscription-current-note",
                paiementEnAttente
                    ? "Votre abonnement reste inactif jusqu'à la confirmation du paiement par le webhook OPTgateway. Sa durée commence uniquement après cette confirmation."
                    : "Cette demande n'a pas activé votre formule. Vous pouvez relancer le paiement : CLIC créera une nouvelle référence OPTgateway sans attendre une ancienne notification de clôture."
            );
            const retryButton = creerElement(
                "button",
                "subscription-cancel-btn",
                paiementEnAttente ? "Reprendre le paiement" : "Réessayer le paiement"
            );
            retryButton.type = "button";
            retryButton.dataset.subscriptionCheckout = String(demandeRecuperable.id);
            currentBox.append(title, details, note, retryButton);
            return;
        }

        currentBox.appendChild(
            creerElement("p", "subscription-current-empty", "Aucun abonnement actif. Vous pouvez utiliser la vente unique ou choisir une formule ci-dessous.")
        );
    }

    function renderPlans(plans) {
        if (!plansBox) return;
        plansBox.replaceChildren();

        if (!formulesDisponibles) {
            plansBox.appendChild(
                creerElement("p", "subscription-unavailable", "Les formules ne peuvent pas être chargées pour le moment. Réessayez après vérification de votre connexion.")
            );
            return;
        }

      const bloque = !etatAbonnementDisponible || Boolean(etatAbonnement.active || etatAbonnement.pending);
      const libelleBouton = !etatAbonnementDisponible
    ? "Vérification indisponible"
    : etatAbonnement.active
        ? "Formule déjà active"
        : etatAbonnement.pending
            ? "Paiement en attente"
            : "Choisir cette formule";

        plans.forEach(plan => {
            const card = creerElement("article", "subscription-plan-card");
            const heading = creerElement("div", "subscription-plan-heading");
            heading.append(
                creerElement("h4", "subscription-plan-name", plan.nom),
                creerElement("span", "subscription-plan-duration", `${plan.dureeJours} jours`)
            );

            const price = creerElement("p", "subscription-plan-price", formaterPrix(plan.prixFC));
            const description = creerElement("p", "subscription-plan-description", plan.description);
            const button = creerElement("button", "subscription-plan-action", libelleBouton);
            button.type = "button";
            button.dataset.subscriptionPlan = plan.code;
            button.disabled = bloque;

            card.append(heading, price, description, button);
            plansBox.appendChild(card);
        });
    }

    function renderSubscriptionHistory() {
        if (!historyBox) return;
        historyBox.replaceChildren();

        if (!etatAbonnementDisponible) {
            historyBox.appendChild(
                creerElement("p", "subscription-history-empty", "Historique indisponible tant que l'état de l'abonnement n'a pas pu être vérifié.")
            );
            return;
        }

        const demandeAffichee = etatAbonnement.pending || etatAbonnement.retryable;
        const anciens = etatAbonnement.history.filter(item =>
            item.statut !== "actif" &&
            (!demandeAffichee || Number(item.id) !== Number(demandeAffichee.id))
        );

        if (anciens.length === 0) {
            historyBox.appendChild(creerElement("p", "subscription-history-empty", "Aucun ancien abonnement."));
            return;
        }

        anciens.forEach(item => {
            const row = creerElement("div", "subscription-history-row");
            const title = creerElement("strong", "subscription-history-name", `${item.formuleNom} — ${formaterPrix(item.montantFC)}`);
            const detail = creerElement(
                "span",
                "subscription-history-detail",
                `${item.statut.replaceAll("_", " ")} · demande du ${formaterDate(item.dateCreation)}`
            );
            row.append(title, detail);
            historyBox.appendChild(row);
        });
    }

    function rendreEtatAbonnement() {
        renderCurrentSubscription();
        renderPlans(plansDisponibles);
        renderSubscriptionHistory();
    }

    async function chargerEtatAbonnementSeul() {
        const statusData = await apiJSON("/api/subscriptions");
        etatAbonnement = {
            active: statusData.active || null,
            pending: statusData.pending || null,
            retryable: statusData.retryable || null,
            history: Array.isArray(statusData.history) ? statusData.history : []
        };
        etatAbonnementDisponible = true;
        rendreEtatAbonnement();
        return etatAbonnement;
    }

    async function actualiserAbonnements({ afficherMessage = false } = {}) {
        if (!plansBox || !currentBox) return null;

        const [resultatPlans, resultatEtat] = await Promise.allSettled([
            apiJSON("/api/subscriptions/plans"),
            chargerEtatAbonnementSeul()
        ]);

        if (resultatPlans.status === "fulfilled") {
            formulesDisponibles = true;
            plansDisponibles = Array.isArray(resultatPlans.value.plans)
                ? resultatPlans.value.plans
                : [];
        } else {
            formulesDisponibles = false;
            console.error("[CLIC ABONNEMENTS] Chargement des formules impossible :", resultatPlans.reason);
            plansDisponibles = [];
            renderPlans(plansDisponibles);
        }

        if (resultatEtat.status === "rejected") {
            etatAbonnementDisponible = false;
            etatAbonnement = { active: null, pending: null, retryable: null, history: [] };
            rendreEtatAbonnement();
            console.error("[CLIC ABONNEMENTS] Vérification de l'état impossible :", resultatEtat.reason);

            if (resultatPlans.status === "fulfilled") {
                afficherFeedback(
                    "Les formules sont chargées, mais CLIC ne peut pas vérifier votre abonnement actuel. La souscription reste désactivée jusqu'au rétablissement de cette vérification.",
                    "error"
                );
            } else {
                afficherFeedback(
                    resultatPlans.reason?.message || "Impossible de charger les abonnements.",
                    "error"
                );
            }
            return null;
        }

        rendreEtatAbonnement();

        if (resultatPlans.status === "rejected") {
            afficherFeedback(
                resultatPlans.reason?.message || "Impossible de charger les formules.",
                "error"
            );
            return etatAbonnement;
        }

        if (afficherMessage) {
            afficherFeedback("État de votre abonnement actualisé.", "success");
        }
        return etatAbonnement;
    }

    function attendre(ms) {
        return new Promise(resolve => window.setTimeout(resolve, ms));
    }

    function nettoyerParametresRetourPaiement() {
        try {
            const url = new URL(window.location.href);
            url.searchParams.delete("session_id");
            url.searchParams.delete("status");
            window.history.replaceState({}, document.title, url.toString());
        } catch (_) {
            // Ne pas bloquer l'interface si l'URL ne peut pas être nettoyée.
        }
    }

    async function attendreConfirmationAbonnement({ nettoyerURL = false } = {}) {
        const limite = Date.now() + 90000;
        afficherFeedback(
            "Paiement transmis. CLIC vérifie la confirmation sécurisée d'OPTgateway…",
            "info"
        );

        while (Date.now() < limite) {
            try {
                const etat = await chargerEtatAbonnementSeul();

                if (etat?.active) {
                    afficherFeedback(
                        `Paiement confirmé. Votre formule ${etat.active.formuleNom} est maintenant active.`,
                        "success"
                    );
                    if (offreSelectionnee) actualiserPolitiqueAchat();
                    if (nettoyerURL) nettoyerParametresRetourPaiement();
                    return true;
                }

                if (etat?.retryable && !etat?.pending) {
                    afficherFeedback(
                        "Le paiement n'a pas abouti. Votre formule n'est pas active ; vous pouvez relancer immédiatement le paiement avec le bouton Réessayer.",
                        "error"
                    );
                    if (nettoyerURL) nettoyerParametresRetourPaiement();
                    return false;
                }

                if (!etat?.pending) {
                    const derniere = etat?.history?.[0] || null;
                    if (derniere && ["annule", "paiement_echoue", "expire"].includes(derniere.statut)) {
                        afficherFeedback(
                            "Le paiement n'a pas été confirmé. Votre abonnement n'est pas actif ; vous pouvez choisir à nouveau une formule.",
                            "error"
                        );
                        if (nettoyerURL) nettoyerParametresRetourPaiement();
                        return false;
                    }
                }
            } catch (error) {
                console.warn("[CLIC ABONNEMENTS] Confirmation toujours en attente :", error.message);
            }

            await attendre(2000);
        }

        const encoreEnAttente = Boolean(etatAbonnement.pending);
        afficherFeedback(
            etatAbonnement.retryable && !encoreEnAttente
                ? "Le paiement n'a pas été confirmé. Vous pouvez relancer immédiatement la tentative depuis votre espace abonnements."
                : encoreEnAttente
                    ? "Le paiement est encore en cours de confirmation chez OPTgateway. Ne payez pas une deuxième fois tant que cette tentative est toujours en attente."
                    : "La confirmation n'est pas encore disponible. Actualisez l'état de votre abonnement avant toute nouvelle tentative.",
            etatAbonnement.retryable && !encoreEnAttente ? "error" : "info"
        );

        if (nettoyerURL) nettoyerParametresRetourPaiement();
        return false;
    }

    async function verifierRetourPaiement() {
        const params = new URLSearchParams(window.location.search);
        const sessionId = String(params.get("session_id") || "").trim();

        // session_id sert uniquement à détecter le retour Checkout.
        // Le paramètre status fourni dans l'URL n'est jamais une preuve de paiement.
        if (!sessionId) return;

        await attendreConfirmationAbonnement({ nettoyerURL: true });
    }

    async function demanderSouscription(codeFormule, button) {
        if (!etatAbonnementDisponible || etatAbonnement.active || etatAbonnement.pending) return;
        if (button) button.disabled = true;

        afficherFeedback("Enregistrement de votre demande…", "info");

        try {
            const data = await apiJSON("/api/subscriptions", {
                method: "POST",
                body: JSON.stringify({ planCode: codeFormule })
            });

              const paiement = data.payment || {};
            if (paiement.alreadyCompleted) {
                await attendreConfirmationAbonnement();
                return;
            }

            const urlPaiement = String(paiement.checkoutUrl || "").trim();
            if (!urlPaiement) {
                throw new Error("La session OPTgateway a été créée, mais son URL de paiement est absente.");
            }

            afficherFeedback(data.message, "info");
            window.location.assign(urlPaiement);
            return;
   
        } catch (error) {
            await actualiserAbonnements();
            afficherFeedback(error.message || "La demande de souscription n'a pas pu être enregistrée.", "error");
        } finally {
            if (button) button.disabled = Boolean(etatAbonnement.active || etatAbonnement.pending);
        }
    }

        async function reprendrePaiementSouscription(id, button) {
        if (!etatAbonnementDisponible) return;
        if (button) button.disabled = true;
        afficherFeedback("Récupération de votre session de paiement…", "info");

        try {
            const data = await apiJSON(
                `/api/subscriptions/${encodeURIComponent(id)}/checkout`,
                {
                    method: "POST",
                    body: JSON.stringify({})
                }
            );

            const paiement = data.payment || {};
            if (paiement.alreadyCompleted) {
                await attendreConfirmationAbonnement();
                return;
            }

            const checkoutUrl = String(paiement.checkoutUrl || "").trim();
            if (!checkoutUrl) {
                throw new Error("L'URL de reprise du paiement est indisponible.");
            }

            window.location.assign(checkoutUrl);
        } catch (error) {
            await actualiserAbonnements();
            afficherFeedback(error.message || "Impossible de reprendre le paiement.", "error");
        } finally {
            if (button) {
                button.disabled = Boolean(etatAbonnement.active);
            }
        }
    }

    async function annulerSouscription(id, button) {
        if (!window.confirm("Annuler cette demande de souscription en attente ?")) return;
        if (button) button.disabled = true;

        try {
            const data = await apiJSON(`/api/subscriptions/${encodeURIComponent(id)}/cancel`, {
                method: "POST",
                body: JSON.stringify({})
            });
            await actualiserAbonnements();
            afficherFeedback(data.message, "success");
        } catch (error) {
            afficherFeedback(error.message || "Impossible d'annuler cette demande.", "error");
            if (button) button.disabled = false;
        }
    }

    function afficherPolitique(message, type = "info") {
        if (!purchasePolicyBox) return;
        purchasePolicyBox.textContent = message;
        purchasePolicyBox.className = `purchase-policy is-${type}`;
        purchasePolicyBox.hidden = !message;
    }

    async function actualiserPolitiqueAchat() {
        if (!offreSelectionnee || !purchasePolicyBox || !submitButton) return;

        const versionCourante = ++versionVerificationAchat;
        const codeOffreVerifie = offreSelectionnee;
        verificationAchatEnCours = true;
        submitButton.disabled = true;
        afficherPolitique("Vérification de votre droit d'achat…", "info");

        try {
            const data = await apiJSON(
                `/api/purchases/eligibility?offerId=${encodeURIComponent(codeOffreVerifie)}`
            );

            // Ignorer une réponse tardive si l'utilisateur a sélectionné une autre offre.
            if (versionCourante !== versionVerificationAchat || codeOffreVerifie !== offreSelectionnee) return;

            verificationAchatEnCours = false;
            submitButton.disabled = !data.allowed;

            if (data.modeAchat === "abonnement" && data.subscription) {
                afficherPolitique(
                    `${data.message} Formule ${data.subscription.formuleNom}, valide jusqu'au ${formaterDate(data.subscription.dateFin)}.`,
                    "success"
                );
            } else if (data.allowed) {
                afficherPolitique(
                    "Vente unique : vous pouvez acheter cette offre une fois aujourd'hui. La limite est réinitialisée à minuit, heure de Kinshasa.",
                    "info"
                );
            } else {
                afficherPolitique(
                    `${data.message} Pour acheter à nouveau cette même offre aujourd'hui, une formule PEPELE ou SELEKELE doit être activée après paiement confirmé.`,
                    "error"
                );
            }
        } catch (error) {
            if (versionCourante !== versionVerificationAchat || codeOffreVerifie !== offreSelectionnee) return;
            verificationAchatEnCours = false;
            submitButton.disabled = true;
            afficherPolitique(
                `${error.message} Le rechargement est bloqué tant que la vérification des droits d'achat n'a pas abouti.`,
                "error"
            );
        }
    }

    function gererSelectionOffre(event) {
        const card = event.target.closest(".offer-card[data-id]");
        if (!card || !offersGrid?.contains(card)) return;

        offreSelectionnee = card.dataset.id || null;
        actualiserPolitiqueAchat();
    }

    function reinitialiserPolitique() {
        offreSelectionnee = null;
        verificationAchatEnCours = false;
        versionVerificationAchat += 1;
        if (purchasePolicyBox) {
            purchasePolicyBox.hidden = true;
            purchasePolicyBox.textContent = "";
        }
        if (submitButton) submitButton.disabled = false;
    }

    plansBox?.addEventListener("click", event => {
        const button = event.target.closest("button[data-subscription-plan]");
        if (!button) return;
        demanderSouscription(button.dataset.subscriptionPlan, button);
    });

   currentBox?.addEventListener("click", event => {
        const button = event.target.closest("button[data-subscription-checkout]");
        if (!button) return;
        reprendrePaiementSouscription(button.dataset.subscriptionCheckout, button);
    });

    offersGrid?.addEventListener("click", gererSelectionOffre);
    document.querySelectorAll(".network-btn, .type-btn").forEach(button => {
        button.addEventListener("click", reinitialiserPolitique);
    });

    document.addEventListener("clic:profile-updated", () => {
        // Aucun effet sur l'abonnement ; l'événement confirme seulement que la session reste active.
        actualiserAbonnements();
    });

       async function demarrerModuleAbonnements() {
        await actualiserAbonnements();
        await verifierRetourPaiement();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", demarrerModuleAbonnements, { once: true });
    } else {
        demarrerModuleAbonnements();
    }

    // Les contrôles sont également exposés pour une actualisation après une future intégration de paiement.
    window.CLIC_ABONNEMENTS = Object.freeze({
        actualiser: actualiserAbonnements,
        actualiserPolitiqueAchat
    });
})();
