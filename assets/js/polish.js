/**
 * POLISH.JS — Spec-Sheet Techno Interactive Modules
 * Lightweight vanilla JS (IntersectionObserver + rAF) with full reduced-motion & touch guards.
 */
(function () {
    'use strict';

    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ----------------------------------------------------------------------
       1. Lightweight .pf-reveal IntersectionObserver
       ---------------------------------------------------------------------- */
    function initReveals() {
        const els = document.querySelectorAll('.pf-reveal');
        if (!els.length) return;

        if (reducedMotion || !window.IntersectionObserver) {
            els.forEach((el) => el.classList.add('is-visible'));
            return;
        }

        const obs = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    obs.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12 });

        els.forEach((el) => obs.observe(el));
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initReveals);
    } else {
        initReveals();
    }
})();
