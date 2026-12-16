/**
 * POLISH.JS — Lightweight 3D Starfield Layer, Hero Lens, Stats & Back-to-Top
 * Zero external dependencies, single passive rAF updates, full reduced-motion & touch guards.
 */
(function () {
    'use strict';

    // Optional override if swapping skeleton asset later (index.html uses gb-img.png by default)
    const HERO_ALT_LAYER_SRC = null;

    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isFinePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    /* ----------------------------------------------------------------------
       1. Lightweight 2nd-Layer 3D Distant Starfield (3 DOM nodes, CSS box-shadow)
       ---------------------------------------------------------------------- */
    function initStarfieldLayer() {
        const container = document.getElementById('cosmic-bg-container');
        const farEl = document.querySelector('.pf-stars-far');
        const midEl = document.querySelector('.pf-stars-mid');
        const nearEl = document.querySelector('.pf-stars-near');
        if (!container || !farEl || !midEl || !nearEl) return;

        // Deterministic loose opaque distant star distribution across viewport
        const PALETTE = [
            'rgba(255, 255, 255, 0.92)',
            'rgba(243, 238, 255, 0.85)',
            'rgba(127, 245, 232, 0.85)',
            'rgba(242, 193, 78, 0.78)',
            'rgba(186, 148, 255, 0.80)'
        ];

        function makeShadows(count, seedOffset, maxSpread) {
            const w = Math.max(window.innerWidth, 1280);
            const h = Math.max(window.innerHeight, 900);
            const shadows = [];
            for (let i = 0; i < count; i++) {
                // Quasi-random Halton/golden-ratio scatter so stars feel natural and loose
                const idx = i + seedOffset;
                const x = Math.round(((idx * 0.61803398875) % 1) * w);
                const y = Math.round(((idx * 0.38196601125 + Math.sin(idx * 12.9898) * 0.5) % 1 + 1) % 1 * h);
                const color = PALETTE[idx % PALETTE.length];
                const spread = maxSpread ? ` 0 ${maxSpread}px` : '';
                shadows.push(`${x}px ${y}px${spread} ${color}`);
            }
            return shadows.join(', ');
        }

        function applyStars() {
            farEl.style.boxShadow = makeShadows(42, 11, 0);
            midEl.style.boxShadow = makeShadows(26, 97, 0);
            nearEl.style.boxShadow = makeShadows(14, 211, 0.5);
        }

        applyStars();

        let resizeTimer = null;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(applyStars, 250);
        }, { passive: true });

        if (reducedMotion) return;

        // Lightweight depth parallax driven by CSS vars in a single coalesced rAF
        let targetPX = 0, targetPY = 0, targetSY = window.scrollY || 0;
        let dirty = false;
        let rafPending = false;

        function commitParallax() {
            rafPending = false;
            if (!dirty || document.hidden) return;
            dirty = false;
            container.style.setProperty('--pf-px', `${targetPX.toFixed(1)}px`);
            container.style.setProperty('--pf-py', `${targetPY.toFixed(1)}px`);
            container.style.setProperty('--pf-sy', `${targetSY.toFixed(1)}px`);
        }

        function requestCommit() {
            dirty = true;
            if (!rafPending && !document.hidden) {
                rafPending = true;
                requestAnimationFrame(commitParallax);
            }
        }

        if (isFinePointer) {
            window.addEventListener('pointermove', (e) => {
                const nx = (e.clientX / window.innerWidth) * 2 - 1;
                const ny = (e.clientY / window.innerHeight) * 2 - 1;
                targetPX = -nx * 14;
                targetPY = -ny * 10;
                requestCommit();
            }, { passive: true });
        }

        window.addEventListener('scroll', () => {
            targetSY = window.scrollY || window.pageYOffset || 0;
            requestCommit();
        }, { passive: true });
    }

    /* ----------------------------------------------------------------------
       2. Hero "Lens + Reveal" Controller
       ---------------------------------------------------------------------- */
    function initHeroLens() {
        const stage = document.getElementById('pf-hero-lens-stage');
        const effectBtn = document.getElementById('pf-lens-effect-btn');
        const sizeBtn = document.getElementById('pf-lens-size-btn');
        const modeChip = document.getElementById('pf-lens-mode-chip');
        const ringTag = document.getElementById('pf-lens-ring-tag');
        const coordsEl = document.getElementById('pf-lens-coords');
        if (!stage || !effectBtn || !sizeBtn) return;

        const mediaEl = stage.querySelector('.pf-lens-media') || stage;
        const skeletonImg = stage.querySelector('.pf-lens-skeleton');
        if (HERO_ALT_LAYER_SRC && skeletonImg) {
            skeletonImg.src = HERO_ALT_LAYER_SRC;
        }

        const SIZES = [
            { key: 'SMALL', ratio: 0.19, min: 42, max: 78 },
            { key: 'MEDIUM', ratio: 0.28, min: 58, max: 112 },
            { key: 'LARGE', ratio: 0.38, min: 76, max: 156 }
        ];

        function getActiveRadius() {
            const w = mediaEl.getBoundingClientRect().width || 340;
            const spec = SIZES[sizeIdx];
            return Math.round(Math.max(spec.min, Math.min(spec.max, w * spec.ratio)));
        }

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
        let curX = 0.5, curY = 0.42, curR = 0;
        let targetX = 0.5, targetY = 0.42, targetR = 0;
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

            // Gentle, gradual easing so the skeleton layer fades in smoothly under the portrait
            const ease = reducedMotion ? 1 : 0.11;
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
            const rect = mediaEl.getBoundingClientRect();
            if (!rect.width || !rect.height) return;
            targetX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
            targetY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
            targetR = effectOn && (active || pinned) ? getActiveRadius() : 0;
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

        stage.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!effectOn) return;
                pinned = !pinned;
                active = pinned;
                if (pinned) {
                    targetX = 0.5;
                    targetY = 0.42;
                    targetR = getActiveRadius();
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
                targetR = getActiveRadius();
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
        applyVars(0.5, 0.42, 0);

        window.addEventListener('pagehide', () => {
            stopLoop();
            document.removeEventListener('visibilitychange', onVisChange);
            if (visObserver) visObserver.disconnect();
        }, { once: true });
    }

    /* ----------------------------------------------------------------------
       3. Stats Count-Up Safeguard (#about-me .stats-row)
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

    /* ----------------------------------------------------------------------
       4. Footer Back-to-Top Smooth Scroll
       ---------------------------------------------------------------------- */
    function initBackToTop() {
        const btn = document.getElementById('pf-back-to-top');
        if (!btn) return;
        btn.addEventListener('click', () => {
            const behavior = reducedMotion ? 'auto' : 'smooth';
            const homeEl = document.getElementById('home');
            if (homeEl && typeof homeEl.scrollIntoView === 'function') {
                homeEl.scrollIntoView({ behavior });
            }
            window.scrollTo({ top: 0, behavior });
        });
    }

    function initAll() {
        initStarfieldLayer();
        initHeroLens();
        initStatsCounterFallback();
        initBackToTop();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initAll);
    } else {
        initAll();
    }
})();
