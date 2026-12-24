/* =========================================================
   Techninier Prime — interactions
   ========================================================= */
(() => {
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

  /* ---------- Header: solid background after scrolling ---------- */
  const header = $('.site-header');
  const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 40);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Mobile menu ---------- */
  const toggle = $('.menu-toggle');
  toggle.addEventListener('click', () => {
    const open = document.body.classList.toggle('nav-open');
    toggle.setAttribute('aria-expanded', open);
  });
  $$('.main-nav a').forEach(a => a.addEventListener('click', () => {
    document.body.classList.remove('nav-open');
    toggle.setAttribute('aria-expanded', 'false');
  }));

  /* ---------- Reveal on scroll ---------- */
  const revealObs = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in-view'); revealObs.unobserve(e.target); }
    });
  }, { threshold: 0.15 });
  $$('.reveal').forEach(el => revealObs.observe(el));

  /* ---------- Back to top (header #top is position:fixed, so a plain #top jump won't scroll) ---------- */
  const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  $$('a[href="#top"]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
  }));

  /* =========================================================
     Photo slider (infinite, centred slide)
     ========================================================= */
  const photoSlider = $('[data-photo-slider]');
  if (photoSlider) {
    const track = $('.photo-track', photoSlider);
    const originals = $$('.photo-slide', track);
    const n = originals.length;
    originals.forEach(s => track.appendChild(s.cloneNode(true)));
    originals.slice().reverse().forEach(s => track.prepend(s.cloneNode(true)));
    const slides = $$('.photo-slide', track);
    let index = n + 1; // start on the 2nd original slide (the wide group shot)
    let busy = false;

    const position = (animate) => {
      const w = slides[0].getBoundingClientRect().width;
      const gap = parseFloat(getComputedStyle(track).columnGap) || 16;
      const offset = -(index * (w + gap)) + (photoSlider.clientWidth - w) / 2;
      track.classList.toggle('animate', animate);
      track.style.transform = `translate3d(${offset}px,0,0)`;
      slides.forEach((s, i) => s.classList.toggle('is-current', i === index));
    };

    const go = (dir) => {
      if (busy) return;
      busy = true;
      index += dir;
      position(true);
    };

    track.addEventListener('transitionend', e => {
      if (e.target !== track) return;
      if (index >= 2 * n) index -= n;
      if (index < n) index += n;
      position(false);
      busy = false;
    });

    $('[data-photo-prev]').addEventListener('click', () => go(-1));
    $('[data-photo-next]').addEventListener('click', () => go(1));

    // swipe
    let sx = null;
    photoSlider.addEventListener('pointerdown', e => { sx = e.clientX; });
    window.addEventListener('pointerup', e => {
      if (sx === null) return;
      const dx = e.clientX - sx; sx = null;
      if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
    });

    window.addEventListener('resize', () => position(false));
    position(false);
  }

  /* =========================================================
     Find Your Next Game — coverflow carousel
     Drag / swipe, arrow buttons, keyboard arrows, trackpad
     sideways scroll, or click a side card to bring it forward.
     ========================================================= */
  const stage = $('[data-game-carousel]');
  if (stage) {
    const cards = $$('.game-card', stage);
    const n = cards.length;
    let active = 2;   // Monopoly GO! in the middle, like the design
    let pos = active; // continuous position (fractional while dragging)

    // keyframes for distance from centre: [x offset (× card width), scale, opacity]
    const X = [0, 0.466, 0.84, 1.15];
    const S = [1, 0.87, 0.745, 0.62];
    const O = [1, 1, 1, 0];
    const lerp = (arr, d) => {
      if (d >= arr.length - 1) return arr[arr.length - 1];
      const i = Math.floor(d), t = d - i;
      return arr[i] + (arr[i + 1] - arr[i]) * t;
    };
    const wrap = (d) => ((d % n) + n + n / 2) % n - n / 2;

    const render = () => {
      const cw = cards[0].offsetWidth;
      cards.forEach((card, i) => {
        const d = wrap(i - pos);
        const ad = Math.abs(d);
        const x = Math.sign(d) * lerp(X, ad) * cw;
        const s = lerp(S, ad);
        card.style.transform = `translate3d(${x}px,0,0) scale(${s})`;
        card.style.opacity = lerp(O, ad);
        card.style.zIndex = String(100 - Math.round(ad * 10));
        card.style.pointerEvents = ad > 2.5 ? 'none' : '';
        const isActive = Math.round(ad * 100) === 0;
        card.classList.toggle('is-active', isActive);
        card.setAttribute('aria-hidden', ad > 2.5 ? 'true' : 'false');
      });
    };

    // move to card i, always travelling the short way round the loop
    const goTo = (i) => {
      pos = Math.round(pos + wrap(i - pos));
      active = ((pos % n) + n) % n;
      render();
    };

    $('[data-game-prev]').addEventListener('click', () => goTo(active - 1));
    $('[data-game-next]').addEventListener('click', () => goTo(active + 1));

    stage.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(active - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); goTo(active + 1); }
    });

    // drag / swipe
    let startX = 0, startPos = 0, dragging = false, moved = 0;
    stage.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      dragging = true; moved = 0;
      startX = e.clientX; startPos = pos;
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      moved = Math.max(moved, Math.abs(dx));
      if (moved > 5) stage.classList.add('dragging');
      pos = startPos - dx / (cards[0].offsetWidth * X[1]);
      render();
    });
    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      stage.classList.remove('dragging');
      if (moved <= 5) {
        // treat as a click: bring the clicked side card to the centre
        const card = document.elementsFromPoint(e.clientX, e.clientY).find(el => el.classList && el.classList.contains('game-card'));
        pos = startPos;
        if (card && !card.classList.contains('is-active')) goTo(cards.indexOf(card));
        else render();
        return;
      }
      goTo(Math.round(pos));
    };
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);

    // trackpad horizontal scroll
    let wheelLock = false;
    stage.addEventListener('wheel', e => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 12) return;
      e.preventDefault();
      if (wheelLock) return;
      wheelLock = true;
      goTo(active + (e.deltaX > 0 ? 1 : -1));
      setTimeout(() => (wheelLock = false), 450);
    }, { passive: false });

    window.addEventListener('resize', render);
    render();
  }

  /* =========================================================
     FAQ accordion + phone image swap
     ========================================================= */
  const items = $$('.faq-item');
  const faqImgs = $$('[data-faq-img]');
  const showImage = (i) => faqImgs.forEach(img => img.classList.toggle('is-active', +img.dataset.faqImg === i));

  items.forEach((item, i) => {
    const btn = $('.faq-q', item);
    btn.addEventListener('click', () => {
      const willOpen = !item.classList.contains('is-open');
      items.forEach(other => {
        other.classList.remove('is-open');
        $('.faq-q', other).setAttribute('aria-expanded', 'false');
      });
      if (willOpen) {
        item.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
        showImage(i);
      }
    });
  });

  /* =========================================================
     Specs — rotating / rolling numbers when scrolled into view
     ========================================================= */
  const rollNumbers = $$('[data-roll]');
  rollNumbers.forEach(el => {
    const value = el.dataset.roll;
    const unit = el.dataset.unit || '';
    el.textContent = '';
    [...value].forEach((ch, i) => {
      const target = +ch;
      const spins = 2 + i;                       // later digits spin a little longer
      const digit = document.createElement('span');
      digit.className = 'digit';
      digit.setAttribute('aria-hidden', 'true');
      const strip = document.createElement('span');
      strip.className = 'digit-strip';
      const total = spins * 10 + target;
      for (let k = 0; k <= total; k++) {
        const s = document.createElement('span');
        s.textContent = k % 10;
        strip.appendChild(s);
      }
      digit.style.setProperty('--to', `${-total * 1.1}em`);
      digit.style.setProperty('--delay', `${i * 0.15}s`);
      digit.style.setProperty('--dur', `${1.5 + i * 0.35}s`);
      strip.style.setProperty('--to', `${-total * 1.1}em`);
      strip.style.setProperty('--delay', `${i * 0.15}s`);
      strip.style.setProperty('--dur', `${1.5 + i * 0.35}s`);
      digit.appendChild(strip);
      el.appendChild(digit);
    });
    const u = document.createElement('span');
    u.className = 'unit';
    u.setAttribute('aria-hidden', 'true');
    u.textContent = unit;
    el.style.setProperty('--unit-delay', `${0.9 + value.length * 0.3}s`);
    el.appendChild(u);
  });

  const specsNumbers = $('.specs-numbers');
  if (specsNumbers) {
    new IntersectionObserver(entries => {
      entries.forEach(e => {
        rollNumbers.forEach(el => {
          if (e.isIntersecting) {
            el.classList.remove('rolling');
            void el.offsetWidth;                // restart the animation every time
            el.classList.add('rolling');
          } else {
            el.classList.remove('rolling');
          }
        });
      });
    }, { threshold: 0.45 }).observe(specsNumbers);
  }

  /* ---------- Newsletter ---------- */
  const form = $('[data-newsletter]');
  if (form) {
    form.addEventListener('submit', e => {
      e.preventDefault();
      $('.form-msg').textContent = 'Newsletter sign-ups are opening soon. Please check back.';
      form.reset();
    });
  }
})();
