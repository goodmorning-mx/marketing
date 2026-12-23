(() => {
  const cards = [...document.querySelectorAll('[data-magic-bento-card]')];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pointerEffects = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const schedule = (callback) => window.requestAnimationFrame(callback);

  cards.forEach((card) => {
    if (pointerEffects) {
      let frame = 0;
      let point = null;
      card.addEventListener('pointermove', (event) => {
        point = { x: event.clientX, y: event.clientY };
        if (frame) return;
        frame = schedule(() => {
          frame = 0;
          if (!point) return;
          const bounds = card.getBoundingClientRect();
          card.style.setProperty('--mb-x', `${point.x - bounds.left}px`);
          card.style.setProperty('--mb-y', `${point.y - bounds.top}px`);
          card.style.setProperty('--mb-hot', '1');
        });
      }, { passive: true });
      card.addEventListener('pointerleave', () => {
        point = null;
        card.style.setProperty('--mb-hot', '0');
      }, { passive: true });
    }

    if (card.hasAttribute('aria-hidden') || reduceMotion) return;
    card.addEventListener('click', (event) => {
      const bounds = card.getBoundingClientRect();
      const x = event.detail === 0 ? bounds.width / 2 : event.clientX - bounds.left;
      const y = event.detail === 0 ? bounds.height / 2 : event.clientY - bounds.top;
      const ripple = document.createElement('span');
      ripple.className = 'magic-bento__ripple';
      ripple.setAttribute('aria-hidden', 'true');
      ripple.style.left = `${x}px`;
      ripple.style.top = `${y}px`;
      ripple.style.setProperty('--mb-ripple-size', `${Math.hypot(bounds.width, bounds.height) * 2}px`);
      card.append(ripple);
      ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
    });
  });

  const groups = [...document.querySelectorAll('.analytics-controls > [role="group"]')];
  groups.forEach((group) => {
    const pill = document.createElement('span');
    pill.className = 'magic-bento__pill';
    pill.setAttribute('aria-hidden', 'true');
    group.append(pill);

    let frame = 0;
    const place = () => {
      frame = 0;
      const active = group.querySelector('button[aria-pressed="true"]');
      if (!active || active.hidden || group.hidden) return;
      const groupBounds = group.getBoundingClientRect();
      const buttonBounds = active.getBoundingClientRect();
      group.style.setProperty('--mb-pill-x', `${buttonBounds.left - groupBounds.left - group.clientLeft}px`);
      group.style.setProperty('--mb-pill-y', `${buttonBounds.top - groupBounds.top - group.clientTop}px`);
      group.style.setProperty('--mb-pill-width', `${buttonBounds.width}px`);
      group.style.setProperty('--mb-pill-height', `${buttonBounds.height}px`);
    };
    const queuePlace = () => { if (!frame) frame = schedule(place); };
    const stateObserver = new MutationObserver(queuePlace);
    stateObserver.observe(group, { attributes: true, subtree: true, attributeFilter: ['aria-pressed', 'hidden'] });
    const sizeObserver = new ResizeObserver(queuePlace);
    sizeObserver.observe(group);
    queuePlace();
  });

  const reveal = document.querySelector('[data-magic-bento-reveal]');
  if (reveal && !reduceMotion && 'IntersectionObserver' in window) {
    document.body.classList.add('magic-bento-ready');
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.setAttribute('data-mb-entered', '');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -5% 0px' });
    observer.observe(reveal);
  } else if (reveal) {
    reveal.setAttribute('data-mb-entered', '');
  }
})();
