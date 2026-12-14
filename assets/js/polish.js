/**
 * POLISH.JS — Spec-Sheet Techno Interactive Modules
 * Lightweight vanilla JS (IntersectionObserver + rAF) with full reduced-motion & touch guards.
 */
(function () {
    'use strict';

    // Single constant for optional real alternate-layer hero asset (x-ray / wireframe / duotone)
    const HERO_ALT_LAYER_SRC = null;

    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isFinePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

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

    /* ----------------------------------------------------------------------
       2. Hero "Lens + Reveal" Controller (5.1)
       ---------------------------------------------------------------------- */
    function initHeroLens() {
        const stage = document.getElementById('pf-hero-lens-stage');
        const effectBtn = document.getElementById('pf-lens-effect-btn');
        const sizeBtn = document.getElementById('pf-lens-size-btn');
        const modeChip = document.getElementById('pf-lens-mode-chip');
        const ringTag = document.getElementById('pf-lens-ring-tag');
        const coordsEl = document.getElementById('pf-lens-coords');
        if (!stage || !effectBtn || !sizeBtn) return;

        // Swap in custom alternate asset if supplied
        const altLayer = stage.querySelector('.pf-lens-alt-layer');
        const altImg = stage.querySelector('.pf-lens-alt-img');
        if (HERO_ALT_LAYER_SRC && altImg && altLayer) {
            altImg.src = HERO_ALT_LAYER_SRC;
            altLayer.classList.add('has-custom-alt');
        }

        const SIZES = [
            { key: 'SMALL', radius: 70 },
            { key: 'MEDIUM', radius: 104 },
            { key: 'LARGE', radius: 142 }
        ];

        let effectOn = true;
        let sizeIdx = 1;

        try {
            const savedEffect = localStorage.getItem('pf_hero_lens_effect');
            const savedSize = localStorage.getItem('pf_hero_lens_size');
            if (savedEffect === 'off') effectOn = false;
            if (savedSize !== null) {
                const idx = SIZES.findIndex((s) => s.key === savedSize);
                if (idx >= 0) sizeIdx = idx;
            }
        } catch (e) { /* storage unavailable */ }

        let stageVisible = true;
        let active = false;
        let curX = 0.5, curY = 0.45, curR = 0;
        let targetX = 0.5, targetY = 0.45, targetR = 0;
        let rafId = null;

        function updateHUD() {
            effectBtn.setAttribute('aria-pressed', effectOn ? 'true' : 'false');
            const effectSpan = effectBtn.querySelector('span:last-child');
            if (effectSpan) effectSpan.textContent = effectOn ? 'EFFECT: ON' : 'EFFECT: OFF';

            const sizeSpan = sizeBtn.querySelector('span');
            if (sizeSpan) sizeSpan.textContent = `CURSOR: ${SIZES[sizeIdx].key}`;

            const modeLabel = !effectOn
                ? 'LENS // OFF'
                : (isFinePointer ? 'LENS // ON' : 'TOUCH // REVEAL');
            if (modeChip) modeChip.textContent = modeLabel;
            if (ringTag) ringTag.textContent = isFinePointer ? 'LENS // ON' : 'TOUCH // SCAN';
        }

        function applyVars(xNorm, yNorm, rPx) {
            stage.style.setProperty('--lx', `${(xNorm * 100).toFixed(2)}%`);
            stage.style.setProperty('--ly', `${(yNorm * 100).toFixed(2)}%`);
            stage.style.setProperty('--lr', `${rPx.toFixed(1)}px`);
            if (coordsEl) {
                coordsEl.textContent = `X:${Math.round(xNorm * 100)} Y:${Math.round(yNorm * 100)}`;
            }
        }

        function stopLoop() {
            if (rafId !== null) {
                cancelAnimationFrame(rafId);
                rafId = null;
            }
        }

        function tick() {
            rafId = null;
            if (document.hidden || !stageVisible) return;

            const ease = reducedMotion ? 1 : 0.22;
            curX += (targetX - curX) * ease;
            curY += (targetY - curY) * ease;
            curR += (targetR - curR) * ease;

            applyVars(curX, curY, curR);
            stage.setAttribute('data-lens-active', curR > 2 && effectOn ? 'true' : 'false');

            const settled = Math.abs(targetX - curX) < 0.001 &&
                Math.abs(targetY - curY) < 0.001 &&
                Math.abs(targetR - curR) < 0.3;

            if (!settled) {
                rafId = requestAnimationFrame(tick);
            }
        }

        function schedule() {
            if (rafId === null && !document.hidden && stageVisible) {
                rafId = requestAnimationFrame(tick);
            }
        }

        function setPointer(clientX, clientY) {
            const rect = stage.getBoundingClientRect();
            if (!rect.width || !rect.height) return;
            targetX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
            targetY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
            targetR = effectOn && active ? SIZES[sizeIdx].radius : 0;
            schedule();
        }

        function onPointerEnter(e) {
            if (!effectOn) return;
            if (e.pointerType === 'mouse' || isFinePointer) {
                active = true;
                setPointer(e.clientX, e.clientY);
            }
        }

        function onPointerMove(e) {
            if (!effectOn || !active) return;
            setPointer(e.clientX, e.clientY);
        }

        function onPointerDown(e) {
            if (!effectOn) return;
            active = true;
            setPointer(e.clientX, e.clientY);
        }

        function onPointerEnd() {
            active = false;
            targetR = 0;
            schedule();
        }

        stage.addEventListener('pointerenter', onPointerEnter);
        stage.addEventListener('pointermove', onPointerMove);
        stage.addEventListener('pointerdown', onPointerDown);
        stage.addEventListener('pointerleave', onPointerEnd);
        stage.addEventListener('pointerup', onPointerEnd);
        stage.addEventListener('pointercancel', onPointerEnd);

        effectBtn.addEventListener('click', () => {
            effectOn = !effectOn;
            try { localStorage.setItem('pf_hero_lens_effect', effectOn ? 'on' : 'off'); } catch (e) {}
            if (!effectOn) {
                active = false;
                targetR = 0;
            }
            updateHUD();
            schedule();
        });

        sizeBtn.addEventListener('click', () => {
            sizeIdx = (sizeIdx + 1) % SIZES.length;
            try { localStorage.setItem('pf_hero_lens_size', SIZES[sizeIdx].key); } catch (e) {}
            if (active && effectOn) {
                targetR = SIZES[sizeIdx].radius;
                schedule();
            }
            updateHUD();
        });

        const onVisChange = () => {
            if (document.hidden) stopLoop();
        };
        document.addEventListener('visibilitychange', onVisChange);

        let visObserver = null;
        if (window.IntersectionObserver) {
            visObserver = new IntersectionObserver((entries) => {
                entries.forEach((entry) => {
                    stageVisible = entry.isIntersecting;
                    if (!stageVisible) stopLoop();
                });
            }, { threshold: 0.05 });
            visObserver.observe(stage);
        }

        updateHUD();
        applyVars(0.5, 0.45, 0);

        // Cleanup hook if ever torn down
        window.addEventListener('pagehide', () => {
            stopLoop();
            document.removeEventListener('visibilitychange', onVisChange);
            if (visObserver) visObserver.disconnect();
        }, { once: true });
    }

    function initAll() {
        initReveals();
        initHeroLens();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initAll);
    } else {
        initAll();
    }
})();
