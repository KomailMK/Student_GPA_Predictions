document.addEventListener('DOMContentLoaded', function () {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mobileMq = window.matchMedia('(max-width: 960px)');

    /* ---------- Scroll animations (AOS) ---------- */
    // Sideways slides start ~100px off-screen, which causes horizontal overflow on phones.
    if (mobileMq.matches) {
        document.querySelectorAll('[data-aos^="fade-left"], [data-aos^="fade-right"]').forEach((el) => {
            el.setAttribute('data-aos', 'fade-up');
        });
    }
    if (window.AOS) {
        AOS.init({
            duration: 800,
            easing: 'ease-out-cubic',
            once: true,
            offset: 60,
            disable: reduceMotion
        });
    }

    /* ---------- Navbar: shrink on scroll ---------- */
    const navbar = document.getElementById('navbar');
    if (navbar) {
        let isScrolled = null;
        let scrollRaf = 0;
        const updateNavbar = () => {
            scrollRaf = 0;
            const nextScrolled = window.scrollY > 24;
            if (nextScrolled !== isScrolled) {
                isScrolled = nextScrolled;
                navbar.classList.toggle('scrolled', nextScrolled);
            }
        };
        updateNavbar();
        window.addEventListener('scroll', () => {
            if (!scrollRaf) scrollRaf = requestAnimationFrame(updateNavbar);
        }, { passive: true });
    }

    /* ---------- Mobile drawer ---------- */
    const menuToggle = document.getElementById('menu-toggle');
    const drawer = document.getElementById('mobile-drawer');
    if (menuToggle && drawer) {
        let isDrawerOpen = document.body.classList.contains('drawer-open');
        const setDrawer = (open) => {
            if (open === isDrawerOpen) return;
            isDrawerOpen = open;
            document.body.classList.toggle('drawer-open', open);
            menuToggle.setAttribute('aria-expanded', String(open));
            menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
            drawer.setAttribute('aria-hidden', String(!open));
        };

        menuToggle.addEventListener('click', () => setDrawer(!isDrawerOpen));
        drawer.addEventListener('click', (e) => {
            if (e.target.closest('a')) setDrawer(false);
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && isDrawerOpen) setDrawer(false);
        });
        mobileMq.addEventListener('change', (e) => {
            if (!e.matches) setDrawer(false);
        });
    }

    /* ---------- Toasts (shared lifecycle + dynamic helper) ---------- */
    const bindToast = (toast, delayMs) => {
        let dismissed = false;
        const dismiss = () => {
            if (dismissed) return;
            dismissed = true;
            clearTimeout(timerId);
            toast.classList.add('is-leaving');
            if (reduceMotion || getComputedStyle(toast).animationName === 'none') {
                toast.remove();
                return;
            }
            toast.addEventListener('animationend', () => toast.remove(), { once: true });
        };
        const timerId = setTimeout(dismiss, delayMs);
        toast.querySelector('.toast-close')?.addEventListener('click', dismiss, { once: true });
    };

    document.querySelectorAll('.toast').forEach((toast, i) => {
        toast.style.animationDelay = `${i * 120}ms`;
        bindToast(toast, 4500 + i * 120);
    });

    let toastStack = null;
    window.showToast = function (message, type = 'success') {
        if (!toastStack || !toastStack.isConnected) {
            toastStack = document.querySelector('.toast-stack');
            if (!toastStack) {
                toastStack = document.createElement('div');
                toastStack.className = 'toast-stack';
                toastStack.setAttribute('aria-live', 'polite');
                document.body.appendChild(toastStack);
            }
        }
        const isError = type === 'error' || type === 'danger';
        const toast = document.createElement('div');
        toast.className = `toast ${isError ? 'toast-error' : 'toast-success'}`;
        toast.setAttribute('role', 'status');

        const iconWrap = document.createElement('span');
        iconWrap.className = 'toast-icon';
        iconWrap.innerHTML = `<i class="fas ${isError ? 'fa-circle-exclamation' : 'fa-circle-check'}"></i>`;

        const textEl = document.createElement('p');
        textEl.textContent = String(message ?? '');

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'toast-close';
        closeBtn.setAttribute('aria-label', 'Dismiss');
        closeBtn.innerHTML = '<i class="fas fa-xmark"></i>';

        const progress = document.createElement('span');
        progress.className = 'toast-progress';

        toast.append(iconWrap, textEl, closeBtn, progress);
        bindToast(toast, 4500);
        toastStack.appendChild(toast);
    };

    /* ---------- Cursor spotlight on cards ---------- */
    document.querySelectorAll('.spotlight').forEach((el) => {
        let rafId = 0;
        let clientX = 0;
        let clientY = 0;
        const updateSpotlight = () => {
            rafId = 0;
            const r = el.getBoundingClientRect();
            el.style.setProperty('--mx', `${clientX - r.left}px`);
            el.style.setProperty('--my', `${clientY - r.top}px`);
        };
        el.addEventListener('pointermove', (e) => {
            clientX = e.clientX;
            clientY = e.clientY;
            if (!rafId) rafId = requestAnimationFrame(updateSpotlight);
        }, { passive: true });
    });

    /* ---------- Password visibility ---------- */
    document.querySelectorAll('.password-toggle').forEach((btn) => {
        const input = btn.parentElement?.querySelector('input');
        const icon = btn.querySelector('i');
        if (!input || !icon) return;
        btn.addEventListener('click', () => {
            const show = input.type === 'password';
            input.type = show ? 'text' : 'password';
            icon.classList.toggle('fa-eye', !show);
            icon.classList.toggle('fa-eye-slash', show);
            btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
        });
    });

    /* ---------- Password strength (informational only) ---------- */
    const STRENGTH_HINTS = [
        'Use 8+ characters with a mix of letters, numbers & symbols',
        'Weak',
        'Okay',
        'Good',
        'Strong'
    ];
    const UPPER_RE = /[A-Z]/;
    const LOWER_RE = /[a-z]/;
    const DIGIT_RE = /\d/;
    const SPECIAL_RE = /[^A-Za-z0-9]/;

    document.querySelectorAll('input[data-strength]').forEach((input) => {
        const meter = input.closest('.field')?.querySelector('.strength');
        const label = meter?.querySelector('.strength-label');
        if (!meter || !label) return;
        let lastScore = -1;
        input.addEventListener('input', () => {
            const v = input.value;
            let score = 0;
            if (v) {
                if (v.length >= 8) score++;
                if (UPPER_RE.test(v) && LOWER_RE.test(v)) score++;
                if (DIGIT_RE.test(v)) score++;
                if (SPECIAL_RE.test(v)) score++;
                if (score === 0) score = 1;
            }
            if (score === lastScore) return;
            lastScore = score;
            meter.dataset.score = score;
            label.textContent = STRENGTH_HINTS[score];
        });
    });

    /* ---------- OTP boxes -> hidden "code" field ---------- */
    document.querySelectorAll('.otp-group').forEach((group) => {
        const boxes = [...group.querySelectorAll('.otp-box')];
        const hidden = document.getElementById(group.dataset.otpTarget);
        if (!boxes.length || !hidden) return;
        const boxIndex = new Map(boxes.map((b, i) => [b, i]));

        const sync = () => {
            let code = '';
            for (let i = 0; i < boxes.length; i++) {
                const val = boxes[i].value;
                code += val;
                boxes[i].classList.toggle('filled', val.length > 0);
            }
            hidden.value = code;
        };
        const fillFrom = (start, digits) => {
            const limit = Math.min(digits.length, boxes.length - start);
            for (let k = 0; k < limit; k++) boxes[start + k].value = digits[k];
            sync();
            boxes[Math.min(start + digits.length, boxes.length - 1)].focus();
        };

        group.addEventListener('input', (e) => {
            const i = boxIndex.get(e.target);
            if (i === undefined) return;
            const digits = e.target.value.replace(/\D/g, '');
            e.target.value = '';
            if (digits) fillFrom(i, digits.slice(0, boxes.length - i));
            else sync();
        });
        group.addEventListener('keydown', (e) => {
            const i = boxIndex.get(e.target);
            if (i === undefined) return;
            if (e.key === 'Backspace' && !e.target.value && i > 0) {
                boxes[i - 1].value = '';
                boxes[i - 1].focus();
                sync();
                e.preventDefault();
            } else if (e.key === 'ArrowLeft' && i > 0) {
                boxes[i - 1].focus();
            } else if (e.key === 'ArrowRight' && i < boxes.length - 1) {
                boxes[i + 1].focus();
            }
        });
        group.addEventListener('paste', (e) => {
            const i = boxIndex.get(e.target);
            if (i === undefined) return;
            e.preventDefault();
            const digits = (e.clipboardData.getData('text') || '').replace(/\D/g, '');
            if (digits) fillFrom(i, digits.slice(0, boxes.length - i));
        });
        group.addEventListener('focusin', (e) => {
            if (boxIndex.has(e.target)) e.target.select();
        });
    });

    /* ---------- Inline client-side validation ---------- */
    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const OTP_RE = /^\d{6}$/;

    const validateMeta = (meta) => {
        const { input, field, errorEl, label, isOtp } = meta;
        const v = input.value.trim();
        let msg = '';

        if (isOtp) {
            if (!OTP_RE.test(v)) msg = 'Please enter all 6 digits of your code.';
        } else if (input.required && !v) {
            msg = `Please enter your ${label}.`;
        } else if (input.type === 'email' && !EMAIL_RE.test(v)) {
            msg = 'That email doesn\u2019t look quite right — try name@example.com.';
        }

        field.classList.toggle('has-error', !!msg);
        if (errorEl) errorEl.textContent = msg;
        return !msg;
    };

    document.querySelectorAll('form.js-validate').forEach((form) => {
        const metas = [];
        const targetToMeta = new Map();
        const submitBtn = form.querySelector('button[type="submit"]');

        form.querySelectorAll('input[required]').forEach((input) => {
            const field = input.closest('.field');
            if (!field) return;
            const meta = {
                input,
                field,
                errorEl: field.querySelector('.field-error'),
                label: (field.querySelector('label')?.textContent || 'this field').trim().toLowerCase(),
                isOtp: input.hasAttribute('data-otp')
            };
            metas.push(meta);
            if (input.type === 'hidden') {
                field.querySelectorAll('.otp-box').forEach((box) => targetToMeta.set(box, meta));
            } else {
                targetToMeta.set(input, meta);
            }
        });

        form.addEventListener('input', (e) => {
            const meta = targetToMeta.get(e.target);
            if (meta && meta.field.classList.contains('has-error')) validateMeta(meta);
        });
        form.addEventListener('focusout', (e) => {
            const meta = targetToMeta.get(e.target);
            if (meta && meta.input.type !== 'hidden' && e.target.value) validateMeta(meta);
        });

        form.addEventListener('submit', (e) => {
            let firstBad = null;
            for (let i = 0; i < metas.length; i++) {
                if (!validateMeta(metas[i]) && !firstBad) firstBad = metas[i].field;
            }
            if (firstBad) {
                e.preventDefault();
                firstBad.classList.remove('shake');
                void firstBad.offsetWidth;
                firstBad.classList.add('shake');
                (firstBad.querySelector('.otp-box:not(.filled)') || firstBad.querySelector('input:not([type=hidden])'))?.focus();
                return;
            }
            if (submitBtn) {
                submitBtn.classList.add('is-loading');
                submitBtn.innerHTML = '<i class="fas fa-circle-notch fa-spin"></i> <span>Please wait…</span>';
            }
        });
    });

    /* ---------- GPA rings: fill + count-up, then reveal text ---------- */
    const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

    const revealWords = (el) => {
        const text = (el.getAttribute('aria-label') || el.textContent).trim();
        if (!text) return;
        el.setAttribute('aria-label', text);
        el.textContent = '';
        el.classList.remove('is-revealed');

        const frag = document.createDocumentFragment();
        const words = text.split(/\s+/);
        for (let i = 0; i < words.length; i++) {
            const span = document.createElement('span');
            span.className = 'reveal-word';
            span.setAttribute('aria-hidden', 'true');
            span.style.setProperty('--i', i);
            span.textContent = words[i];
            frag.append(span, ' ');
        }
        el.appendChild(frag);
        el.dataset.split = '1';

        requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-revealed')));
    };
    window.revealWords = revealWords;

    const animateRing = (valueEl) => {
        const target = parseFloat(valueEl.dataset.ringValue);
        const wrap = valueEl.closest('.ring-wrap');
        const progress = wrap?.querySelector('.ring-progress');
        const card = wrap?.parentElement;
        if (!Number.isFinite(target) || !wrap || !progress || !card) return;

        const duration = reduceMotion ? 0 : 1600;
        const start = performance.now();
        let lastRendered = '';

        requestAnimationFrame(() => {
            progress.style.transitionDuration = `${duration}ms, 300ms`;
            progress.style.opacity = '1';
            progress.style.strokeDashoffset = 100 - (target / 4) * 100;
        });

        const tick = (now) => {
            const t = duration ? Math.min((now - start) / duration, 1) : 1;
            const formatted = (target * easeOutCubic(t)).toFixed(2);
            if (formatted !== lastRendered) {
                lastRendered = formatted;
                valueEl.textContent = formatted;
            }
            if (t < 1) return requestAnimationFrame(tick);
            wrap.classList.add('is-done');
            card.querySelectorAll('.standing').forEach((s) => s.classList.add('is-visible'));
            card.querySelectorAll('.reveal-text').forEach(revealWords);
        };
        requestAnimationFrame(tick);
    };

    const rings = document.querySelectorAll('[data-ring-value]');
    if (rings.length) {
        if ('IntersectionObserver' in window) {
            const io = new IntersectionObserver((entries) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;
                    io.unobserve(entry.target);
                    setTimeout(() => animateRing(entry.target), reduceMotion ? 0 : 450);
                });
            }, { threshold: 0.4 });
            rings.forEach((r) => io.observe(r));
        } else {
            rings.forEach(animateRing);
        }
    }
});