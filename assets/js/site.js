(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Hero: the rotating phrase and the job queue in the terminal card.
  const phraseEl = document.querySelector('[data-phrase]');
  const rows = Array.from(document.querySelectorAll('[data-queue-row] [data-state]'));
  const phrases = ['hold up.', "don't run twice.", 'survive a restart.', "agents can't break."];
  const states = ['pending', 'claimed', 'running', 'done'];
  let tick = 3; // the markup starts on this frame: one node of each state

  // Swap the phrase by scrambling each letter through a few glyphs first.
  const glyphs = '<>/\\[]{}=+*#_01';
  let scrambleRun = 0;

  function scramble(el, text) {
    const run = ++scrambleRun;
    const from = el.textContent;
    const letters = Array.from({ length: Math.max(from.length, text.length) }, (_, i) => {
      const start = Math.floor(Math.random() * 10);
      return { from: from[i] || '', to: text[i] || '', start, end: start + 6 + Math.floor(Math.random() * 12) };
    });
    let frame = 0;

    (function draw() {
      if (run !== scrambleRun) return;
      const out = document.createDocumentFragment();
      let plain = '';
      let settled = 0;
      letters.forEach((l) => {
        if (frame >= l.end) {
          plain += l.to;
          settled += 1;
        } else if (frame < l.start) {
          plain += l.from;
        } else if (l.to === ' ') {
          plain += ' ';
        } else {
          if (plain) out.append(plain);
          plain = '';
          const glyph = document.createElement('span');
          glyph.className = 'glyph';
          glyph.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
          out.append(glyph);
        }
      });
      if (plain) out.append(plain);
      el.replaceChildren(out);
      if (settled < letters.length) {
        frame += 1;
        requestAnimationFrame(draw);
      }
    })();
  }

  function render(animate) {
    if (phraseEl) {
      const phrase = phrases[tick % phrases.length];
      if (animate) scramble(phraseEl, phrase);
      else phraseEl.textContent = phrase;
    }
    rows.forEach((el, i) => {
      const state = states[Math.min(3, Math.max(0, (tick % 7) - i))];
      el.textContent = state;
      el.dataset.state = state;
    });
  }

  if (!reduceMotion) {
    tick = 0;
    render(false);
    if (phraseEl) setTimeout(() => scramble(phraseEl, phrases[0]), 600);
    setInterval(() => {
      tick += 1;
      render(true);
    }, 2600);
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
