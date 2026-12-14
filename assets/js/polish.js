/**
 * POLISH.JS — Spec-Sheet Techno Hero Lens & Stats Safeguard
 * Lightweight vanilla JS (IntersectionObserver + rAF) with full reduced-motion & touch guards.
 */
(function () {
    'use strict';

    // Single constant for optional real alternate-layer hero asset (x-ray / wireframe / duotone)
    const HERO_ALT_LAYER_SRC = null;

    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isFinePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    /* ----------------------------------------------------------------------
       1. Hero "Lens + Reveal" Controller
       ---------------------------------------------------------------------- */
    function initHeroLens() {
        const stage = document.getElementById('pf-hero-lens-stage');
        const effectBtn = document.getElementById('pf-lens-effect-btn');
        const sizeBtn = document.getElementById('pf-lens-size-btn');
        const modeChip = document.getElementById('pf-lens-mode-chip');
        const ringTag = document.getElementById('pf-lens-ring-tag');
        const coordsEl = document.getElementById('pf-lens-coords');
        if (!stage || !effectBtn || !sizeBtn) return;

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
        let pinned = false;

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
                : (pinned ? 'LENS // LOCKED' : (isFinePointer ? 'LENS // ON' : 'TOUCH // REVEAL'));
            if (modeChip) modeChip.textContent = modeLabel;
            if (ringTag) ringTag.textContent = pinned ? 'SCAN // LOCK' : (isFinePointer ? 'LENS // ON' : 'TOUCH // SCAN');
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
            targetR = effectOn && (active || pinned) ? SIZES[sizeIdx].radius : 0;
            schedule();
        }

        stage.addEventListener('pointerenter', (e) => {
            if (!effectOn) return;
            if (e.pointerType === 'mouse' || isFinePointer) {
                active = true;
                if (!pinned) setPointer(e.clientX, e.clientY);
            }
        });

        stage.addEventListener('pointermove', (e) => {
            if (!effectOn || (!active && !pinned) || pinned) return;
            setPointer(e.clientX, e.clientY);
        });

        stage.addEventListener('pointerdown', (e) => {
            if (!effectOn) return;
            if (e.pointerType === 'mouse' && isFinePointer) {
                pinned = !pinned;
                active = true;
                setPointer(e.clientX, e.clientY);
                updateHUD();
                return;
            }
            active = true;
            setPointer(e.clientX, e.clientY);
        });

        function onPointerEnd(e) {
            if (e && e.pointerType === 'mouse' && pinned) return;
            if (pinned) return;
            active = false;
            targetR = 0;
            schedule();
        }

        stage.addEventListener('pointerleave', onPointerEnd);
        stage.addEventListener('pointerup', onPointerEnd);
        stage.addEventListener('pointercancel', onPointerEnd);

        // Keyboard accessibility: Enter / Space toggles center scan lock
        stage.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!effectOn) return;
                pinned = !pinned;
                active = pinned;
                if (pinned) {
                    targetX = 0.5;
                    targetY = 0.45;
                    targetR = SIZES[sizeIdx].radius;
                } else {
                    targetR = 0;
                }
                updateHUD();
                schedule();
            }
        });

        effectBtn.addEventListener('click', () => {
            effectOn = !effectOn;
            try { localStorage.setItem('pf_hero_lens_effect', effectOn ? 'on' : 'off'); } catch (e) {}
            if (!effectOn) {
                pinned = false;
                active = false;
                targetR = 0;
            }
            updateHUD();
            schedule();
        });

        sizeBtn.addEventListener('click', () => {
            sizeIdx = (sizeIdx + 1) % SIZES.length;
            try { localStorage.setItem('pf_hero_lens_size', SIZES[sizeIdx].key); } catch (e) {}
            if ((active || pinned) && effectOn) {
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

        window.addEventListener('pagehide', () => {
            stopLoop();
            document.removeEventListener('visibilitychange', onVisChange);
            if (visObserver) visObserver.disconnect();
        }, { once: true });
    }

    /* ----------------------------------------------------------------------
       2. Stats Count-Up Safeguard (#about-me .stats-row)
       ---------------------------------------------------------------------- */
    function initStatsCounterFallback() {
        const statsRow = document.querySelector('#about-me .stats-row');
        if (!statsRow) return;

        const finishInstant = () => {
            statsRow.querySelectorAll('.stat-number[data-target]').forEach((stat) => {
                const target = parseInt(stat.getAttribute('data-target'), 10);
                if (!isNaN(target)) {
                    stat.textContent = target > 90 ? `${target}%` : `${target}+`;
                }
            });
        };

        if (reducedMotion) {
            finishInstant();
            return;
        }

        if (window.IntersectionObserver && typeof window.animateCounters === 'function') {
            const obs = new IntersectionObserver((entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        window.animateCounters();
                        obs.disconnect();
                    }
                });
            }, { threshold: 0.25 });
            obs.observe(statsRow);
        } else {
            finishInstant();
        }
    }

    function initAll() {
        initHeroLens();
        initStatsCounterFallback();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initAll);
    } else {
        initAll();
    }
})();
