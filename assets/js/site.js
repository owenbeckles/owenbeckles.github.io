(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Hero: the rotating phrase and the job queue in the terminal card.
  const phraseEl = document.querySelector('[data-phrase]');
  const rows = Array.from(document.querySelectorAll('[data-queue-row] [data-state]'));
  const phrases = ['hold up.', "don't run twice.", 'survive a restart.', "agents can't break."];
  const states = ['pending', 'claimed', 'running', 'done'];
  let tick = 3; // the markup starts on this frame: one node of each state

  function render() {
    if (phraseEl) phraseEl.textContent = phrases[tick % phrases.length];
    rows.forEach((el, i) => {
      const state = states[Math.min(3, Math.max(0, (tick % 7) - i))];
      el.textContent = state;
      el.dataset.state = state;
    });
  }

  if (!reduceMotion) {
    tick = 0;
    render();
    setInterval(() => {
      tick += 1;
      render();
    }, 2200);
  }

  // Experience: one row open at a time.
  const toggles = Array.from(document.querySelectorAll('[data-acc]'));
  toggles.forEach((btn) => {
    btn.addEventListener('click', () => {
      const wasOpen = btn.getAttribute('aria-expanded') === 'true';
      toggles.forEach((other) => {
        other.setAttribute('aria-expanded', 'false');
        document.getElementById(other.getAttribute('aria-controls')).hidden = true;
      });
      if (!wasOpen) {
        btn.setAttribute('aria-expanded', 'true');
        document.getElementById(btn.getAttribute('aria-controls')).hidden = false;
      }
    });
  });

  // Phone menu.
  const menu = document.getElementById('menu');
  const openBtn = document.querySelector('[data-menu-open]');
  const closeBtn = document.querySelector('[data-menu-close]');

  function setMenu(open) {
    menu.hidden = !open;
    openBtn.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
    (open ? closeBtn : openBtn).focus();
  }

  if (menu && openBtn && closeBtn) {
    openBtn.addEventListener('click', () => setMenu(true));
    closeBtn.addEventListener('click', () => setMenu(false));
    menu.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !menu.hidden) setMenu(false);
    });
  }
})();
