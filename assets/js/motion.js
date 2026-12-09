// The motion layer. The inline script in index.html sets html.fx before first
// paint (never with reduced motion on), and this file sets window.motionReady
// when it finishes. If it never does, that script removes .fx again so nothing
// stays hidden.
(() => {
  const root = document.documentElement;
  if (!root.classList.contains('fx')) return;

  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (fine) root.classList.add('fx-fine');

  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  // One animation loop drives everything below.
  const tasks = new Set();
  let lastFrame = performance.now();
  function loop(now) {
    const dt = Math.min(48, now - lastFrame) || 16;
    lastFrame = now;
    tasks.forEach((task) => task(now, dt));
    requestAnimationFrame(loop);
  }

  // Tracks whether an element is on screen.
  function onScreen(el, margin = '80px') {
    const state = { on: false };
    new IntersectionObserver(([entry]) => { state.on = entry.isIntersecting; }, { rootMargin: margin }).observe(el);
    return state;
  }

  // Pointer (mouse and pen only; touch scrolls the page) and scroll speed.
  const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 3, seen: false };
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    if (!pointer.seen) root.classList.remove('cursor-away');
    pointer.seen = true;
  }, { passive: true });
  root.addEventListener('mouseleave', () => {
    pointer.seen = false;
    root.classList.add('cursor-away');
  });

  const scroll = { y: window.scrollY, v: 0 };
  tasks.add((now, dt) => {
    const y = window.scrollY;
    scroll.v = lerp(scroll.v, ((y - scroll.y) / dt) * 16, 0.25);
    scroll.y = y;
  });

  // Text helpers. The visible copy is split into spans and hidden from
  // screen readers; a plain copy is kept for them.
  function screenReaderCopy(el) {
    const text = el.textContent.replace(/\s+/g, ' ').trim();
    const sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = text;
    const visual = document.createElement('span');
    visual.setAttribute('aria-hidden', 'true');
    visual.append(...el.childNodes);
    el.append(sr, visual);
    return { text, visual };
  }

  function splitText(el, mode) {
    const { visual } = screenReaderCopy(el);
    let index = 0;
    // wholeWords: in chars mode, serif text drops in a word at a time, since
    // splitting it into letters loses the font's kerning.
    const walk = (node, wholeWords) => {
      Array.from(node.childNodes).forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (!part.trim()) { frag.append(' '); return; }
            const word = document.createElement('span');
            word.className = 'sw';
            if (mode === 'chars' && wholeWords) {
              const c = document.createElement('span');
              c.className = 'sc';
              c.textContent = part;
              c.style.setProperty('--i', index);
              index += 4;
              word.append(c);
            } else if (mode === 'chars') {
              Array.from(part).forEach((ch) => {
                const c = document.createElement('span');
                c.className = 'sc';
                c.textContent = ch;
                c.style.setProperty('--i', index++);
                word.append(c);
              });
            } else if (mode === 'words') {
              const inner = document.createElement('span');
              inner.className = 'sw-in';
              inner.textContent = part;
              inner.style.setProperty('--i', index++);
              word.append(inner);
            } else {
              word.textContent = part;
            }
            frag.append(word);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === Node.ELEMENT_NODE && child.nodeName !== 'BR' && child.nodeName.toLowerCase() !== 'svg') {
          walk(child, wholeWords || child.classList.contains('serif'));
        }
      });
    };
    walk(visual, false);
    return $$('.sw', visual);
  }

  // Reveal on scroll. Elements get .in once, plus a 'reveal' event.
  const revealer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      revealer.unobserve(entry.target);
      entry.target.classList.add('in');
      entry.target.dispatchEvent(new Event('reveal'));
    });
  }, { rootMargin: '0px 0px -10% 0px' });

  $$('[data-stagger]').forEach((group) => {
    Array.from(group.children).forEach((child, i) => child.style.setProperty('--i', i));
    revealer.observe(group);
  });
  $$('[data-reveal]').forEach((el) => revealer.observe(el));
  $$('[data-split]').forEach((el) => {
    splitText(el, el.dataset.split);
    revealer.observe(el);
  });

  // Section labels type themselves out.
  $$('.label').forEach((el) => {
    const { text, visual } = screenReaderCopy(el);
    visual.textContent = '​'; // keeps the line's height while it's empty
    el.addEventListener('reveal', () => {
      let n = 0;
      el.classList.add('typing');
      const timer = setInterval(() => {
        n += 1;
        visual.textContent = text.slice(0, n);
        if (n >= text.length) {
          clearInterval(timer);
          setTimeout(() => el.classList.remove('typing'), 1200);
        }
      }, 34);
    }, { once: true });
    revealer.observe(el);
  });

  // Numbers count up.
  $$('[data-count]').forEach((el) => {
    const { text, visual } = screenReaderCopy(el);
    const target = Number(text);
    visual.textContent = '0';
    el.addEventListener('reveal', () => {
      const start = performance.now();
      const step = (now) => {
        const p = clamp((now - start) / 1600, 0, 1);
        visual.textContent = String(Math.round(target * (1 - Math.pow(2, -10 * p))));
        if (p < 1) requestAnimationFrame(step);
        else visual.textContent = text;
      };
      requestAnimationFrame(step);
    }, { once: true });
    revealer.observe(el);
  });

  // Scroll progress bar.
  const bar = document.createElement('div');
  bar.className = 'progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.append(bar);
  let maxScroll = 1;
  const measure = () => { maxScroll = Math.max(1, root.scrollHeight - window.innerHeight); };
  new ResizeObserver(measure).observe(document.body);
  window.addEventListener('resize', measure);
  tasks.add(() => { bar.style.transform = `scaleX(${clamp(scroll.y / maxScroll, 0, 1).toFixed(4)})`; });

  // Hero: a field of dots that moves away from the pointer, with ripples on
  // click and every few seconds on its own.
  const field = document.querySelector('.field');
  const hero = document.querySelector('.hero');
  if (field && hero && field.getContext) {
    const ctx = field.getContext('2d');
    const view = onScreen(hero, '0px');
    const gap = fine ? 30 : 26;
    const LEVELS = 8;
    const base = [111, 115, 128];
    const palette = [[255, 180, 92], [157, 191, 163]].map((hue) => Array.from({ length: LEVELS }, (_, l) => {
      const t = l / (LEVELS - 1);
      const [r, g, b] = base.map((v, i) => Math.round(v + (hue[i] - v) * t));
      return `rgba(${r},${g},${b},${(0.2 + t * 0.75).toFixed(2)})`;
    }));
    const buckets = palette.map(() => Array.from({ length: LEVELS }, () => []));
    const waves = [];
    let dots = [];
    let width = 0;
    let height = 0;
    let nextAmbient = performance.now() + 1800;

    function layout() {
      width = root.clientWidth;
      height = Math.ceil(hero.getBoundingClientRect().bottom + window.scrollY);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      field.style.height = `${height}px`;
      field.width = Math.round(width * dpr);
      field.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cols = Math.floor(width / gap);
      const rows = Math.floor(height / gap);
      const offX = (width - (cols - 1) * gap) / 2;
      const offY = (height - (rows - 1) * gap) / 2;
      dots = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) dots.push({ x: offX + c * gap, y: offY + r * gap, dx: 0, dy: 0, glow: 0, hue: 0 });
      }
    }
    new ResizeObserver(layout).observe(hero);
    window.addEventListener('resize', layout);

    const ripple = (x, y, hue, strength) => {
      waves.push({ x, y, born: performance.now(), hue, strength, r: 0, life: 1 });
      if (waves.length > 6) waves.shift();
    };
    window.addEventListener('pointerdown', (e) => {
      const y = e.clientY + window.scrollY;
      if (y < height) ripple(e.clientX, y, 0, 1);
    });

    tasks.add((now) => {
      if (!view.on || !dots.length) return;
      if (now > nextAmbient) {
        ripple(Math.random() * width, Math.random() * height * 0.85, 1, 0.6);
        nextAmbient = now + 3000 + Math.random() * 2000;
      }
      for (let i = waves.length - 1; i >= 0; i--) {
        const w = waves[i];
        const age = now - w.born;
        w.r = age * 0.5;
        w.life = 1 - age / 2400;
        if (w.life <= 0) waves.splice(i, 1);
      }

      const mx = pointer.x;
      const my = pointer.y + window.scrollY;
      const R = 170;
      const t = now / 1000;
      buckets.forEach((hue) => hue.forEach((list) => { list.length = 0; }));

      for (const d of dots) {
        let tx = 0;
        let ty = 0;
        let glow = 0;
        let hue = 0;
        if (pointer.seen) {
          const ex = d.x - mx;
          const ey = d.y - my;
          const dist = Math.hypot(ex, ey) || 1;
          if (dist < R) {
            const f = 1 - dist / R;
            tx += (ex / dist) * f * f * 30;
            ty += (ey / dist) * f * f * 30;
            glow = f;
          }
        }
        for (const w of waves) {
          const ex = d.x - w.x;
          const ey = d.y - w.y;
          const dist = Math.hypot(ex, ey) || 1;
          const band = Math.abs(dist - w.r);
          if (band < 70) {
            const f = (1 - band / 70) * w.life * w.strength;
            tx += (ex / dist) * f * 16;
            ty += (ey / dist) * f * 16;
            if (f > glow) { glow = f; hue = w.hue; }
          }
        }
        d.dx += (tx - d.dx) * 0.18;
        d.dy += (ty - d.dy) * 0.18;
        d.glow += (glow - d.glow) * (glow > d.glow ? 0.35 : 0.05);
        if (glow > 0.05) d.hue = hue;
        const shimmer = 0.5 + 0.5 * Math.sin(d.x * 0.011 + d.y * 0.007 + t * 0.9);
        const size = 1.1 + shimmer * 0.7 + d.glow * 2.2;
        const level = Math.min(LEVELS - 1, Math.round(d.glow * (LEVELS - 1)));
        buckets[d.hue][level].push(d.x + d.dx - size / 2, d.y + d.dy - size / 2, size);
      }

      ctx.clearRect(0, 0, width, height);
      buckets.forEach((levels, h) => levels.forEach((list, l) => {
        if (!list.length) return;
        ctx.fillStyle = palette[h][l];
        ctx.beginPath();
        for (let i = 0; i < list.length; i += 3) ctx.rect(list[i], list[i + 1], list[i + 2], list[i + 2]);
        ctx.fill();
      }));
    });
  }

  // Hero photo tilts toward the pointer, with the card and outline at
  // different depths.
  const photo = document.querySelector('.hero-photo');
  if (fine && photo) {
    const view = onScreen(photo);
    let rx = 0;
    let ry = 0;
    tasks.add(() => {
      if (!view.on) return;
      const tx = pointer.seen ? (pointer.y / window.innerHeight - 0.5) * -10 : 0;
      const ty = pointer.seen ? (pointer.x / window.innerWidth - 0.5) * 14 : 0;
      rx = lerp(rx, tx, 0.07);
      ry = lerp(ry, ty, 0.07);
      photo.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
      photo.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    });
  }

  // Marquee speeds up, skews and changes direction with scrolling.
  const marquee = document.querySelector('.marquee');
  const track = marquee && marquee.querySelector('.marquee-track');
  if (track) {
    track.style.animation = 'none';
    const view = onScreen(marquee);
    let loopWidth = 0;
    const measureTrack = () => {
      const gapPx = parseFloat(getComputedStyle(track).columnGap) || 0;
      loopWidth = (track.scrollWidth + gapPx) / 2;
    };
    measureTrack();
    window.addEventListener('resize', measureTrack);
    document.fonts && document.fonts.ready.then(measureTrack);
    let x = 0;
    let dir = -1;
    let skew = 0;
    tasks.add((now, dt) => {
      if (!view.on || !loopWidth) return;
      if (scroll.v > 0.5) dir = -1;
      else if (scroll.v < -0.5) dir = 1;
      x += dir * (0.05 + Math.min(Math.abs(scroll.v) * 0.012, 0.9)) * dt;
      if (x <= -loopWidth) x += loopWidth;
      if (x > 0) x -= loopWidth;
      skew = lerp(skew, clamp(-scroll.v * 0.18, -12, 12), 0.1);
      track.style.transform = `translate3d(${x.toFixed(1)}px,0,0) skewX(${skew.toFixed(2)}deg)`;
    });
  }

  // The path: a line that fills in as you scroll down through the layers.
  const layers = document.querySelector('.layers');
  if (layers) {
    const view = onScreen(layers);
    tasks.add(() => {
      if (!view.on) return;
      const r = layers.getBoundingClientRect();
      const p = clamp((window.innerHeight * 0.85 - r.top) / (r.height + window.innerHeight * 0.2), 0, 1);
      layers.style.setProperty('--drill', p.toFixed(3));
    });
  }

  // Featured diagram: servers take turns claiming rows. One claim per row,
  // and the generation goes up each time.
  const diagram = document.querySelector('.diagram');
  if (diagram) {
    const servers = $$('.servers span', diagram);
    const rows = $$('[data-row]', diagram).map((row) => ({
      row,
      state: row.querySelector('[data-state]'),
      gen: row.querySelector('[data-gen]'),
    }));
    const order = ['pending', 'claimed', 'running', 'done'];
    const flash = (el, cls) => {
      el.classList.remove(cls);
      void el.offsetWidth;
      el.classList.add(cls);
    };
    let i = 0;
    let timer = null;
    const step = () => {
      const item = rows[i % rows.length];
      i += 1;
      const next = order[(order.indexOf(item.state.dataset.state) + 1) % order.length];
      let text = next;
      if (next === 'claimed') {
        const server = servers[Math.floor(Math.random() * servers.length)];
        item.gen.textContent = String(Number(item.gen.textContent) + 1);
        text = `claimed by ${server.textContent.slice(-1)}`;
        flash(server, 'is-claiming');
      }
      item.state.dataset.state = next;
      item.state.textContent = text;
      flash(item.row, 'is-changed');
    };
    if (rows.length && servers.length) {
      new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting && !timer) timer = setInterval(step, 950);
        if (!entry.isIntersecting && timer) { clearInterval(timer); timer = null; }
      }).observe(diagram);
    }
  }

  // Cards: a spotlight that follows the pointer, and a slight tilt.
  if (fine) {
    $$('.card, .featured').forEach((card) => {
      const tilt = card.classList.contains('card');
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const x = e.clientX - r.left;
        const y = e.clientY - r.top;
        card.style.setProperty('--mx', `${x}px`);
        card.style.setProperty('--my', `${y}px`);
        if (tilt) {
          card.style.setProperty('--rx', `${((0.5 - y / r.height) * 8).toFixed(2)}deg`);
          card.style.setProperty('--ry', `${((x / r.width - 0.5) * 8).toFixed(2)}deg`);
        }
      });
      card.addEventListener('pointerleave', () => {
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      });
    });
  }

  // How I work: the photo drifts inside its frame.
  const howImg = document.querySelector('.how-media img');
  if (howImg) {
    const frame = howImg.parentElement;
    const view = onScreen(frame);
    tasks.add(() => {
      if (!view.on) return;
      const r = frame.getBoundingClientRect();
      const p = (r.top + r.height / 2 - window.innerHeight / 2) / window.innerHeight;
      howImg.style.translate = `0 ${(clamp(p, -1, 1) * -40).toFixed(1)}px`;
    });
  }

  // About: the pull quote lights up word by word as you scroll.
  const pull = document.querySelector('[data-scrub]');
  if (pull) {
    const words = splitText(pull, 'plain');
    const view = onScreen(pull);
    let lit = -1;
    tasks.add(() => {
      if (!view.on) return;
      const r = pull.getBoundingClientRect();
      const p = clamp((window.innerHeight * 0.92 - r.top) / (window.innerHeight * 0.5), 0, 1);
      const n = Math.round(p * words.length);
      if (n === lit) return;
      lit = n;
      words.forEach((w, idx) => w.classList.toggle('lit', idx < n));
    });
  }

  // About: stickers you can pull off and let go. They spring back.
  $$('[data-drag]').forEach((el) => {
    let x = 0;
    let y = 0;
    let vx = 0;
    let vy = 0;
    let rot = 0;
    let grab = null;
    let settling = false;
    const apply = () => {
      el.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      el.style.rotate = `${rot.toFixed(2)}deg`;
    };
    const settle = () => {
      if (grab) { settling = false; return; }
      vx = (vx - x * 0.09) * 0.8;
      vy = (vy - y * 0.09) * 0.8;
      x += vx;
      y += vy;
      rot = lerp(rot, -vx * 1.2, 0.2);
      apply();
      if (Math.abs(x) + Math.abs(y) + Math.abs(vx) + Math.abs(vy) + Math.abs(rot) > 0.05) {
        requestAnimationFrame(settle);
      } else {
        x = y = vx = vy = rot = 0;
        apply();
        settling = false;
      }
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      grab = { x: e.clientX - x, y: e.clientY - y };
      el.classList.add('is-dragging');
    });
    el.addEventListener('pointermove', (e) => {
      if (!grab) return;
      const nx = e.clientX - grab.x;
      const ny = e.clientY - grab.y;
      vx = nx - x;
      vy = ny - y;
      x = nx;
      y = ny;
      rot = clamp(vx * 1.5, -28, 28);
      apply();
    });
    const drop = () => {
      if (!grab) return;
      grab = null;
      el.classList.remove('is-dragging');
      if (!settling) {
        settling = true;
        requestAnimationFrame(settle);
      }
    };
    el.addEventListener('pointerup', drop);
    el.addEventListener('pointercancel', drop);
  });

  // Contact: a soft glow that follows the pointer, or drifts on its own.
  const contact = document.querySelector('.contact');
  if (contact) {
    const view = onScreen(contact);
    let cx = null;
    let cy = null;
    tasks.add((now) => {
      if (!view.on) return;
      const r = contact.getBoundingClientRect();
      const inside = pointer.seen && pointer.x >= r.left && pointer.x <= r.right && pointer.y >= r.top && pointer.y <= r.bottom;
      const t = now / 4000;
      const tx = inside ? pointer.x - r.left : r.width * (0.55 + 0.3 * Math.sin(t));
      const ty = inside ? pointer.y - r.top : r.height * (0.5 + 0.25 * Math.sin(t * 1.3));
      cx = cx === null ? tx : lerp(cx, tx, 0.06);
      cy = cy === null ? ty : lerp(cy, ty, 0.06);
      contact.style.setProperty('--ax', `${cx.toFixed(1)}px`);
      contact.style.setProperty('--ay', `${cy.toFixed(1)}px`);
    });
  }

  // Buttons lean toward the pointer.
  if (fine) {
    $$('.btn, .nav .pill').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        btn.style.setProperty('--bx', `${((e.clientX - r.left - r.width / 2) * 0.3).toFixed(1)}px`);
        btn.style.setProperty('--by', `${((e.clientY - r.top - r.height / 2) * 0.4).toFixed(1)}px`);
      });
      btn.addEventListener('pointerleave', () => {
        btn.style.removeProperty('--bx');
        btn.style.removeProperty('--by');
      });
    });
  }

  // Custom cursor: a ring that trails the pointer, fills over links, and
  // turns into a label over things you can drag or open.
  if (fine) {
    const ring = document.createElement('div');
    ring.className = 'cursor';
    ring.append(document.createElement('i'));
    const dot = document.createElement('div');
    dot.className = 'cursor-dot';
    const label = document.createElement('div');
    label.className = 'cursor-label';
    const labelText = document.createElement('span');
    label.append(labelText);
    [ring, dot, label].forEach((node) => {
      node.setAttribute('aria-hidden', 'true');
      document.body.append(node);
    });
    root.classList.add('cursor-away');

    let rx = pointer.x;
    let ry = pointer.y;
    tasks.add(() => {
      rx = lerp(rx, pointer.x, 0.2);
      ry = lerp(ry, pointer.y, 0.2);
      const trail = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0)`;
      ring.style.transform = trail;
      label.style.transform = trail;
      dot.style.transform = `translate3d(${pointer.x}px, ${pointer.y}px, 0)`;
    });

    let current = null;
    const setTarget = (target) => {
      current = target;
      let text = target ? target.dataset.cursor || '' : '';
      if (text === 'toggle') text = target.getAttribute('aria-expanded') === 'true' ? 'close' : 'open';
      if (text) labelText.textContent = text;
      root.classList.toggle('cursor-label-on', Boolean(text));
      root.classList.toggle('cursor-link', Boolean(target) && !text);
    };
    document.addEventListener('pointerover', (e) => setTarget(e.target.closest('[data-cursor], a, button')));
    document.addEventListener('click', () => setTarget(current));
    document.addEventListener('pointerdown', () => root.classList.add('cursor-down'));
    document.addEventListener('pointerup', () => root.classList.remove('cursor-down'));
  }

  window.motionReady = true;
  requestAnimationFrame(loop);
})();
