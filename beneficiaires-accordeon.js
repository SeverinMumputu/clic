/* =========================================================
   CLIC — ACCORDÉON PREMIUM DES BÉNÉFICIAIRES
   Extension autonome de Paramètres.
   - Affiche les trois premiers bénéficiaires.
   - À partir du quatrième, replie les autres dans un accordéon.
   ========================================================= */

(() => {
    'use strict';

    const list = document.getElementById('settings-beneficiaries-list');
    const VISIBLE_COUNT = 3;
    const PANEL_ID = 'settings-beneficiaries-extra';

    if (!list) {
        console.error('[CLIC] Conteneur des bénéficiaires introuvable pour l’accordéon.');
        return;
    }

    let isExpanded = false;

    function updateAccordionState(panel, toggle, expanded) {
        isExpanded = expanded;

        panel.classList.toggle('is-expanded', expanded);
        panel.setAttribute('aria-hidden', String(!expanded));
        // Les boutons masqués ne doivent pas être accessibles au clavier.
        panel.inert = !expanded;

        toggle.setAttribute('aria-expanded', String(expanded));

        const label = toggle.querySelector('.settings-beneficiaries-toggle-label');
        const chevron = toggle.querySelector('.settings-beneficiaries-chevron');
        const remaining = Number(toggle.dataset.remaining || 0);

        if (label) {
            label.textContent = expanded
                ? 'Réduire la liste'
                : `Afficher les ${remaining} autres numéros`;
        }

        if (chevron) {
            chevron.textContent = expanded ? '⌃' : '⌄';
        }
    }

    function enhanceBeneficiariesList() {
        // Évite de traiter une seconde fois une liste déjà structurée.
        if (list.querySelector(`#${PANEL_ID}`)) return;

        const rows = Array.from(list.children).filter(element =>
            element.classList.contains('settings-beneficiary')
        );

        if (rows.length <= VISIBLE_COUNT) {
            isExpanded = false;
            return;
        }

        const extraRows = rows.slice(VISIBLE_COUNT);

        const panel = document.createElement('div');
        panel.id = PANEL_ID;
        panel.className = 'settings-beneficiaries-extra';
        panel.setAttribute('aria-hidden', 'true');
        panel.inert = true;

        const inner = document.createElement('div');
        inner.className = 'settings-beneficiaries-extra-inner';

        extraRows.forEach(row => inner.appendChild(row));
        panel.appendChild(inner);

        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'settings-beneficiaries-toggle';
        toggle.dataset.beneficiariesToggle = 'true';
        toggle.dataset.remaining = String(extraRows.length);
        toggle.setAttribute('aria-controls', PANEL_ID);
        toggle.setAttribute('aria-expanded', 'false');

        const label = document.createElement('span');
        label.className = 'settings-beneficiaries-toggle-label';

        const chevron = document.createElement('span');
        chevron.className = 'settings-beneficiaries-chevron';
        chevron.setAttribute('aria-hidden', 'true');

        toggle.append(label, chevron);
        list.append(panel, toggle);

        updateAccordionState(panel, toggle, isExpanded);
    }

    // La délégation existante de parametres.js continue de recevoir
    // les clics sur Favori, Modifier et Supprimer à travers le panneau.
    list.addEventListener('click', event => {
        const toggle = event.target.closest('button[data-beneficiaries-toggle]');
        if (!toggle || !list.contains(toggle)) return;

        const panelId = toggle.getAttribute('aria-controls');
        const panel = panelId ? document.getElementById(panelId) : null;
        if (!panel) return;

        const currentlyExpanded = toggle.getAttribute('aria-expanded') === 'true';
        updateAccordionState(panel, toggle, !currentlyExpanded);
    });

    // parametres.js reconstruit la liste après chaque opération serveur.
    // L'observateur réapplique alors le regroupement sans modifier son code.
    const observer = new MutationObserver(() => {
        enhanceBeneficiariesList();
    });

    observer.observe(list, { childList: true });
    enhanceBeneficiariesList();
})();
