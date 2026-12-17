(function () {
    'use strict';

    const container = document.getElementById('lottie-logo');
    if (!container) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const saveData = navigator.connection && navigator.connection.saveData;

    function ready() {
        document.dispatchEvent(new CustomEvent('feederowl:logo-ready'));
    }

    function fallback() {
        const img = document.createElement('img');
        img.src = 'img/feederowl/logo%20database.gif';
        img.alt = 'Logo da Feeder Owl';
        img.style.width = '100%';
        img.style.height = '100%';
        img.style.objectFit = 'contain';
        container.appendChild(img);
        ready();
    }

    if (saveData) {
        fallback();
        return;
    }

    const script = document.createElement('script');

    script.src = 'assets/js/vendor/lottie.min.js';
    script.async = true;
    script.onload = function () {
        if (!window.lottie) {
            fallback();
            return;
        }
        initWidgetBackgrounds();
        const animation = window.lottie.loadAnimation({
            container: container,
            renderer: 'svg',
            loop: true,
            autoplay: !reducedMotion.matches,
            path: 'json/fundo%20animado.json',
            rendererSettings: {
                preserveAspectRatio: 'xMidYMid meet',
                progressiveLoad: true
            }
        });

        animation.addEventListener('DOMLoaded', ready);
        animation.addEventListener('data_failed', fallback);


        document.addEventListener('visibilitychange', () => {
            if (reducedMotion.matches) return;
            if (document.hidden) {
                animation.pause();
            } else {
                animation.play();
            }
        });

        if ('IntersectionObserver' in window) {
            new IntersectionObserver((entries) => {
                if (reducedMotion.matches) return;
                entries.forEach((entry) => {
                    if (entry.isIntersecting && !document.hidden) {
                        animation.play();
                    } else {
                        animation.pause();
                    }
                });
            }).observe(container);
        }

        reducedMotion.addEventListener?.('change', (e) => {
            if (e.matches) {
                animation.goToAndStop(0, true);
            } else {
                animation.play();
            }
        });
    };

    function initWidgetBackgrounds() {
        if (saveData) return;
        const seen = new WeakSet();
        function setup(el) {
            if (seen.has(el)) return;
            seen.add(el);
            let anim = null;
            new IntersectionObserver((entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        if (!anim) {
                            anim = window.lottie.loadAnimation({
                                container: el,
                                renderer: 'svg',
                                loop: true,
                                autoplay: !reducedMotion.matches,
                                animationData: window.__WIDGET_BG_DATA__ || undefined,
                                path: window.__WIDGET_BG_DATA__
                                    ? undefined
                                    : 'json/fundo-padrao.json',
                                rendererSettings: {
                                    preserveAspectRatio: 'xMidYMid slice',
                                    progressiveLoad: true
                                }
                            });
                            if (reducedMotion.matches) {
                                anim.addEventListener('DOMLoaded',
                                    () => anim.goToAndStop(0, true));
                            }
                        } else if (!reducedMotion.matches && !document.hidden) {
                            anim.play();
                        }
                    } else if (anim) {
                        anim.pause();
                    }
                });
            }).observe(el);
        }
        document.querySelectorAll('.widget-bg').forEach(setup);

        new MutationObserver(() => {
            document.querySelectorAll('.widget-bg').forEach(setup);
        }).observe(document.body, { childList: true, subtree: true });
    }

    script.onerror = fallback;
    document.head.appendChild(script);
})();
