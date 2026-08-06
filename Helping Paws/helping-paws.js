// helping-paws.js
// Interactive features for Helping Paws adoption website
// Last updated: February 2026

// ────────────────────────────────────────────────
// 1. Mobile menu toggle + accessibility improvements
// ────────────────────────────────────────────────
function initMobileMenu() {
    const mobileBtn = document.querySelector('.mobile-menu-btn');
    const mobileMenu = document.querySelector('.mobile-menu');

    if (!mobileBtn || !mobileMenu) return;

    function toggleMobileMenu() {
        const isOpen = mobileMenu.classList.toggle('active');
        const icon = mobileBtn.querySelector('i');
        if (icon) {
            icon.classList.toggle('fa-bars', !isOpen);
            icon.classList.toggle('fa-times', isOpen);
        }
        // Accessibility: announce state
        mobileBtn.setAttribute('aria-expanded', isOpen);
    }

    mobileBtn.addEventListener('click', toggleMobileMenu);

    // Close when clicking links
    mobileMenu.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => {
            mobileMenu.classList.remove('active');
            const icon = mobileBtn.querySelector('i');
            if (icon) {
                icon.classList.add('fa-bars');
                icon.classList.remove('fa-times');
            }
            mobileBtn.setAttribute('aria-expanded', 'false');
        });
    });

    // Close on outside click
    document.addEventListener('click', e => {
        if (!mobileMenu.contains(e.target) && !mobileBtn.contains(e.target)) {
            mobileMenu.classList.remove('active');
            const icon = mobileBtn.querySelector('i');
            if (icon) {
                icon.classList.add('fa-bars');
                icon.classList.remove('fa-times');
            }
            mobileBtn.setAttribute('aria-expanded', 'false');
        }
    });

    // Close with Escape key
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && mobileMenu.classList.contains('active')) {
            toggleMobileMenu();
        }
    });
}

// ────────────────────────────────────────────────
// 2. Smooth scrolling for anchor links
// ────────────────────────────────────────────────
function initSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            e.preventDefault();
            const targetId = this.getAttribute('href');
            if (targetId === '#') return;

            const target = document.querySelector(targetId);
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });
}

// ────────────────────────────────────────────────
// 3. Scroll-based reveal animations
// ────────────────────────────────────────────────
function initScrollReveal() {
    const revealElements = document.querySelectorAll('.reveal, .reveal-group');

    if (!revealElements.length) return;

    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('active');
                // observer.unobserve(entry.target);   // uncomment = animate only once
            }
        });
    }, {
        threshold: 0.12,
        rootMargin: '0px 0px -80px 0px'
    });

    revealElements.forEach(el => observer.observe(el));

    // Early trigger for hero section
    setTimeout(() => {
        const hero = document.querySelector('.hero');
        if (hero) hero.classList.add('active');
    }, 400);
}

// ────────────────────────────────────────────────
// 4. Lazy loading images
// ────────────────────────────────────────────────
function initLazyImages() {
    const images = document.querySelectorAll('img[data-src]');

    if (!images.length || !('IntersectionObserver' in window)) return;

    const imgObserver = new IntersectionObserver((entries, obs) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const img = entry.target;
                img.src = img.dataset.src;
                img.removeAttribute('data-src');
                obs.unobserve(img);
            }
        });
    });

    images.forEach(img => imgObserver.observe(img));
}

// ────────────────────────────────────────────────
// 5. Adoption interest modal
// ────────────────────────────────────────────────
function createAdoptionModal(dogName = 'this wonderful dog') {
    // Prevent multiple modals
    const existing = document.getElementById('adoption-modal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'adoption-modal';
    modal.className = 'adoption-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-labelledby', 'modal-title');

    modal.innerHTML = `
        <div class="modal-content">
            <button class="modal-close" aria-label="Close modal">×</button>
            <h2 id="modal-title">You're interested in ${dogName}!</h2>
            <p>That's pawsome! ❤️ Fill in your details and we'll get in touch soon.</p>
            
            <form id="adopt-form" class="adopt-form">
                <label>
                    Your Name:
                    <input type="text" name="name" required placeholder="Tumelo" autocomplete="name" />
                </label>
                <label>
                    Email:
                    <input type="email" name="email" required placeholder="you@example.com" autocomplete="email" />
                </label>
                <label>
                    Phone (optional):
                    <input type="tel" name="phone" placeholder="082 123 4567" autocomplete="tel" />
                </label>
                <label>
                    Message / Questions:
                    <textarea name="message" rows="4" placeholder="Any questions about ${dogName}? (e.g. good with kids, other pets, energy level…)"></textarea>
                </label>
                <button type="submit" class="btn btn-primary">Send Application</button>
            </form>
            
            <p class="small-note">We usually reply within 1–2 business days.<br>Thank you for opening your heart to a rescue dog!</p>
        </div>
    `;

    document.body.appendChild(modal);

    // Focus management (accessibility)
    modal.querySelector('input').focus();

    // Close handlers
    modal.querySelector('.modal-close').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', e => {
        if (e.target === modal) modal.remove();
    });

    // Form submission → thank you state (demo)
    modal.querySelector('#adopt-form').addEventListener('submit', e => {
        e.preventDefault();
        const form = e.target;
        const name = form.name.value.trim() || 'friend';

        modal.querySelector('.modal-content').innerHTML = `
            <h2>Thank you, ${name}!</h2>
            <p class="heart-beat">❤️❤️❤️</p>
            <p>Your interest in ${dogName} has been received!</p>
            <p>We'll contact you very soon.</p>
            <button class="btn btn-primary" onclick="document.getElementById('adoption-modal')?.remove()">Close</button>
        `;

        // Simple heart animation
        const heart = modal.querySelector('.heart-beat');
        if (heart) {
            heart.animate([
                { transform: 'scale(1)' },
                { transform: 'scale(1.5)' },
                { transform: 'scale(1)' }
            ], { duration: 800, iterations: 3 });
        }
    });
}

// Attach adoption modal to buttons
function initAdoptionButtons() {
    document.querySelectorAll('.dog-card button, .nav-cta').forEach(btn => {
        btn.addEventListener('click', e => {
            e.preventDefault();
            let dogName = 'a dog';

            if (btn.textContent.includes('Adopt')) {
                dogName = btn.textContent
                    .replace('Adopt ', '')
                    .replace(' ❤️', '')
                    .replace('Now', '')
                    .trim() || 'a dog';
            }

            createAdoptionModal(dogName);
        });
    });
}

// ────────────────────────────────────────────────
// Initialize everything when DOM is ready
// ────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    initMobileMenu();
    initSmoothScroll();
    initScrollReveal();
    initLazyImages();
    initAdoptionButtons();

    console.log("Helping Paws interactive features loaded 🐾");
});