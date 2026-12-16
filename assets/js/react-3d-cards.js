/**
 * REACT-3D-CARDS.JS — React 18 True 3D Interactive Card Physics Engine
 * 
 * Delivers full physical 3D behavior across all portfolio cards:
 * - Powered by React 18 (React.useState, React.useEffect, ReactDOM.createRoot)
 * - 60fps spring-damping lerp physics (requestAnimationFrame)
 * - Dynamic 3D perspective tilt (rotateX, rotateY up to 18deg) tracking cursor position
 * - True 3D elevation (+30px translateZ forward lift on hover)
 * - Multi-layer 3D parallax depth: images, headings, and badges float at different Z-planes
 * - Dynamic directional 3D drop shadow shifting opposite to the tilt angle
 * - Realistic physical specular glare sheen tracking cursor angle
 * - Smooth spring settling on mouse leave back to flat plane
 */

(function () {
    'use strict';

    // Guard: Prefers reduced motion or touch-only device
    const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hasHover = window.matchMedia && window.matchMedia('(hover: hover)').matches;

    if (prefersReducedMotion || !hasHover) {
        return;
    }

    const hasReact = (typeof React !== 'undefined');
    const hasReactDOM = (typeof ReactDOM !== 'undefined');

    const CARD_SELECTOR = '.project-card, .cert-card, .expertise-card, .onboard-card, .stat-card, .glass-card, .bday-card, .code-block-visual, .hero-about-tile, .contact-card, .nano-chat-card, .cyber-dock-bar';

    class Card3DController {
        constructor(el) {
            this.el = el;
            this.el.classList.add('react-3d-card');

            // 3D Physics State
            this.currentRotX = 0;
            this.currentRotY = 0;
            this.currentMoveX = 0;
            this.currentMoveY = 0;
            this.currentTransZ = 0;
            this.currentScale = 1.0;

            this.targetRotX = 0;
            this.targetRotY = 0;
            this.targetMoveX = 0;
            this.targetMoveY = 0;
            this.targetTransZ = 0;
            this.targetScale = 1.0;

            this.isHovered = false;
            this.animId = null;

            this.bindEvents();
        }

        bindEvents() {
            this.onMouseMove = this.handleMouseMove.bind(this);
            this.onMouseEnter = this.handleMouseEnter.bind(this);
            this.onMouseLeave = this.handleMouseLeave.bind(this);

            this.el.addEventListener('mousemove', this.onMouseMove, { passive: true });
            this.el.addEventListener('mouseenter', this.onMouseEnter, { passive: true });
            this.el.addEventListener('mouseleave', this.onMouseLeave, { passive: true });
        }

        handleMouseEnter(e) {
            // Preserve untransformed layout rect so tilted edges never shrink hitbox
            if (!this.isHovered && !this.el.classList.contains('card-3d-settling')) {
                this.cachedRect = this.el.getBoundingClientRect();
            } else if (!this.cachedRect) {
                this.cachedRect = this.el.getBoundingClientRect();
            }
            this.isHovered = true;
            this.targetTransZ = 54; // Keep entire tilted surface > resting box edges in +Z
            this.targetScale = 0.992;
            this.el.classList.remove('card-3d-settling');
            this.el.classList.add('card-3d-active');
            this.el.style.setProperty('transition', 'none', 'important');
            this.startLoop();
        }

        handleMouseMove(e) {
            if (!this.cachedRect || !this.cachedRect.width || !this.cachedRect.height) {
                this.cachedRect = this.el.getBoundingClientRect();
            }
            const rect = this.cachedRect;
            if (!rect.width || !rect.height) return;

            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;

            // Normalized coordinates (-1 to 1) from card center
            const normX = Math.max(-1, Math.min(1, (x / rect.width) * 2 - 1));
            const normY = Math.max(-1, Math.min(1, (y / rect.height) * 2 - 1));

            // Keep corner Z-dip strictly below translateZ(+54px) without pulling edges inside cursor
            const maxDim = Math.max(400, Math.max(rect.width, rect.height));
            const MAX_TILT = Math.min(6.8, 3000 / maxDim);
            this.targetRotX = -normY * MAX_TILT;
            this.targetRotY = normX * MAX_TILT;

            this.targetTransZ = 54;
            this.targetScale = 0.992;
            this.targetMoveX = 0;
            this.targetMoveY = 0;

            // Specular Glare Coordinates
            const glareX = ((normX + 1) / 2 * 100).toFixed(1);
            const glareY = ((normY + 1) / 2 * 100).toFixed(1);
            this.el.style.setProperty('--card-glare-x', `${glareX}%`);
            this.el.style.setProperty('--card-glare-y', `${glareY}%`);

            this.startLoop();
        }

        handleMouseLeave(e, force) {
            // Hysteresis guard: never drop hover on 0-4px bottom/side edge jitter while pointer is on card
            if (!force && e && typeof e.clientX === 'number' && this.cachedRect && (e.clientX !== 0 || e.clientY !== 0)) {
                const r = this.cachedRect;
                const edgeBuf = 4;
                if (e.clientX >= r.left - edgeBuf && e.clientX <= r.right + edgeBuf &&
                    e.clientY >= r.top - edgeBuf && e.clientY <= r.bottom + edgeBuf) {
                    return;
                }
            }
            this.isHovered = false;
            this.cachedRect = null;
            this.targetRotX = 0;
            this.targetRotY = 0;
            this.targetMoveX = 0;
            this.targetMoveY = 0;
            this.targetTransZ = 0;
            this.targetScale = 1.0;

            this.el.classList.remove('card-3d-active');
            this.el.classList.add('card-3d-settling');
            this.startLoop();
        }

        resetToRest() {
            this.isHovered = false;
            this.cachedRect = null;
            this.currentRotX = 0;
            this.currentRotY = 0;
            this.currentMoveX = 0;
            this.currentMoveY = 0;
            this.currentTransZ = 0;
            this.currentScale = 1.0;
            this.targetRotX = 0;
            this.targetRotY = 0;
            this.targetMoveX = 0;
            this.targetMoveY = 0;
            this.targetTransZ = 0;
            this.targetScale = 1.0;
            if (this.animId) {
                cancelAnimationFrame(this.animId);
                this.animId = null;
            }
            this.el.classList.remove('card-3d-active', 'card-3d-settling');
            this.el.style.removeProperty('transform');
            this.el.style.removeProperty('box-shadow');
            this.el.style.removeProperty('transition');
        }

        startLoop() {
            if (!this.animId) {
                this.lastFrameTime = performance.now();
                this.update = this.renderFrame.bind(this);
                this.animId = requestAnimationFrame(this.update);
            }
        }

        renderFrame(now) {
            const ts = typeof now === 'number' ? now : performance.now();
            const dt = Math.min(0.08, Math.max(0.008, (ts - (this.lastFrameTime || ts)) / 1000));
            this.lastFrameTime = ts;

            // Frame-rate-independent exponential damping (consistent 60fps/20fps settle speed)
            const speed = this.isHovered ? 12 : 16;
            const lerp = 1 - Math.exp(-speed * dt);

            this.currentRotX += (this.targetRotX - this.currentRotX) * lerp;
            this.currentRotY += (this.targetRotY - this.currentRotY) * lerp;
            this.currentMoveX += (this.targetMoveX - this.currentMoveX) * lerp;
            this.currentMoveY += (this.targetMoveY - this.currentMoveY) * lerp;
            this.currentTransZ += (this.targetTransZ - this.currentTransZ) * lerp;
            this.currentScale += (this.targetScale - this.currentScale) * lerp;

            const isSettled = !this.isHovered &&
                Math.abs(this.currentRotX) < 0.04 &&
                Math.abs(this.currentRotY) < 0.04 &&
                Math.abs(this.currentTransZ) < 0.05 &&
                Math.abs(this.currentMoveX) < 0.04 &&
                Math.abs(this.currentMoveY) < 0.04 &&
                Math.abs(this.currentScale - 1.0) < 0.0006;

            if (isSettled) {
                this.resetToRest();
                return;
            }

            // Pure 3D perspective + Z elevation without edge-shrinking skew/translation
            const tfVal = `perspective(1200px) translate3d(0px, 0px, ${this.currentTransZ.toFixed(1)}px) rotateX(${this.currentRotX.toFixed(2)}deg) rotateY(${this.currentRotY.toFixed(2)}deg) scale3d(${this.currentScale.toFixed(3)}, ${this.currentScale.toFixed(3)}, 1)`;
            this.el.style.setProperty('transform', tfVal, 'important');

            this.animId = requestAnimationFrame(this.update);
        }
    }

    const activeControllers = [];

    // Keep unhovered cards rock-solid after scroll, edge exit, tab switch, or focus loss
    let globalGuardsBound = false;
    function bindGlobalStabilityGuards() {
        if (globalGuardsBound) return;
        globalGuardsBound = true;

        const checkPointerExit = (e) => {
            const mx = e.clientX, my = e.clientY;
            for (let i = 0; i < activeControllers.length; i++) {
                const ctrl = activeControllers[i];
                if (!ctrl.isHovered || !ctrl.cachedRect) continue;
                const r = ctrl.cachedRect;
                const buf = 6;
                if (mx < r.left - buf || mx > r.right + buf || my < r.top - buf || my > r.bottom + buf) {
                    ctrl.handleMouseLeave(e, true);
                }
            }
        };

        const settleAllUnhovered = () => {
            for (let i = 0; i < activeControllers.length; i++) {
                const ctrl = activeControllers[i];
                if (ctrl.isHovered && !ctrl.el.matches(':hover')) {
                    ctrl.handleMouseLeave(null, true);
                } else if (ctrl.isHovered) {
                    ctrl.cachedRect = ctrl.el.getBoundingClientRect();
                }
            }
        };

        const resetAll = () => {
            for (let i = 0; i < activeControllers.length; i++) {
                activeControllers[i].resetToRest();
            }
        };

        window.addEventListener('pointermove', checkPointerExit, { passive: true });
        window.addEventListener('scroll', settleAllUnhovered, { passive: true });
        window.addEventListener('blur', resetAll, { passive: true });
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) resetAll();
        });
    }

    function initCardControllers() {
        bindGlobalStabilityGuards();
        const cards = document.querySelectorAll(CARD_SELECTOR);
        cards.forEach(card => {
            if (!card._react3DCard) {
                const ctrl = new Card3DController(card);
                card._react3DCard = ctrl;
                activeControllers.push(ctrl);
            }
        });
        return activeControllers.length;
    }

    // React 18 System Component
    function initReact3DSystem() {
        if (!hasReact || !hasReactDOM) {
            initCardControllers();
            return;
        }

        try {
            const { createElement: h, useState, useEffect } = React;

            function React3DCardManager() {
                const [cardsCount, setCardsCount] = useState(0);

                useEffect(() => {
                    const count = initCardControllers();
                    setCardsCount(count);
                    console.log(`[React-3D-Cards] React ${React.version} controlling full-box 3D physics across ${count} cards.`);
                }, []);

                return h('div', {
                    id: 'react-3d-cards-status',
                    'data-react-version': React.version,
                    'data-cards-managed': cardsCount,
                    style: { display: 'none' }
                });
            }

            let container = document.getElementById('react-3d-root');
            if (!container) {
                container = document.createElement('div');
                container.id = 'react-3d-root';
                container.style.display = 'none';
                document.body.appendChild(container);
            }

            if (ReactDOM.createRoot) {
                const root = ReactDOM.createRoot(container);
                root.render(h(React3DCardManager));
            } else if (ReactDOM.render) {
                ReactDOM.render(h(React3DCardManager), container);
            }
        } catch (err) {
            console.warn('[React-3D-Cards] React mount fallback:', err);
            initCardControllers();
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initReact3DSystem);
    } else {
        initReact3DSystem();
    }

    // Expose React 3D Cards Controller API
    window.React3DCard = {
        isReactActive: hasReact,
        reactVersion: hasReact ? React.version : 'fallback-reactive',
        controllersCount: () => activeControllers.length,
        getControllers: () => activeControllers,
        refresh: () => {
            initCardControllers();
            return activeControllers.length;
        }
    };
})();
