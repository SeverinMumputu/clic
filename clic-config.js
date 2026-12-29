/*
 * Configuration centralisée de l'API CLIC.
 *
 * Par défaut : backend de production Vercel.
 * Pour utiliser le backend local : ajouter ?clic-api=local à l'URL.
 */
(() => {
    "use strict";

    const BACKEND_PRODUCTION =
        "https://backend-clic.vercel.app";

    const hostname = String(
        window.location.hostname || "localhost"
    ).toLowerCase();

    const hoteLocal = hostname === "::1"
        ? "[::1]"
        : hostname;

    const BACKEND_LOCAL = `http://${hoteLocal}:3000`;

    const parametres = new URLSearchParams(
        window.location.search
    );

    const utiliserBackendLocal =
        parametres.get("clic-api") === "local";

    window.CLIC_API_BASE_URL = utiliserBackendLocal
        ? BACKEND_LOCAL
        : BACKEND_PRODUCTION;

    console.info(
        `[CLIC API] Backend sélectionné : ${window.CLIC_API_BASE_URL}`
    );
})();