'use strict';
(() => {
  const chapters = [...document.querySelectorAll('[data-chapter]')];
  const links = [...document.querySelectorAll('.chapter-dot')];
  const select = document.getElementById('chapter-select');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  let scrollFrame = 0;
  function updateReading() {
    scrollFrame = 0;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    document.documentElement.style.setProperty('--read-progress', max > 0 ? Math.max(0, Math.min(1, window.scrollY / max)) : 0);
    let current = chapters[0];
    for (const chapter of chapters) {
      if (chapter.getBoundingClientRect().top <= window.innerHeight * .38) current = chapter;
    }
    if (!current) return;
    for (const link of links) {
      if (link.hash === '#' + current.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    if (select && document.activeElement !== select) select.value = '#' + current.id;
  }
  function queueReading() {
    if (!scrollFrame) scrollFrame = window.requestAnimationFrame(updateReading);
  }
  window.addEventListener('scroll', queueReading, { passive: true });
  window.addEventListener('resize', queueReading, { passive: true });
  window.addEventListener('hashchange', queueReading);
  window.addEventListener('load', queueReading);
  updateReading();
  if (select) {
    select.addEventListener('change', () => {
      const target = document.getElementById(select.value.slice(1));
      if (!target) return;
      target.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'start' });
      if (window.location.hash !== select.value) window.location.hash = select.value;
      target.focus({ preventScroll: true });
    });
    const translateOptions = () => {
      const lang = document.documentElement.lang === 'en' ? 'en' : 'de';
      for (const option of select.options) option.textContent = option.dataset[lang];
    };
    new MutationObserver(translateOptions).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    translateOptions();
  }

  // Reveal individual blocks, never whole long chapters or interactive fields.
  if ('IntersectionObserver' in window && !reduced.matches) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: .04, rootMargin: '0px 0px -24px 0px' });
    const targets = document.querySelectorAll('.chapter-caption, .headline, .lede, .audit-head, .ratio-row, .anti-col, .bw-row, .auto-list li, .steck, .proof .lede-mini, [data-reveal]');
    for (const target of targets) {
      target.classList.add('will-reveal');
      observer.observe(target);
    }
    reduced.addEventListener('change', () => {
      if (reduced.matches) {
        observer.disconnect();
        for (const target of targets) target.classList.add('is-revealed');
      }
    });
  }

  // A local, decorative gravity field. No pointer data is stored or transmitted.
  const canvas = document.getElementById('gravity-mesh');
  const ctx = canvas && canvas.getContext('2d');
  if (!ctx) return;
  let width = 0, height = 0, frame = 0, lastMove = 0, lastDraw = 0;
  let mouseX = -1000, mouseY = -1000, targetX = -1000, targetY = -1000, strength = 0;
  const enabled = () => fine.matches && !reduced.matches && document.visibilityState === 'visible';
  function clear() {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    strength = 0;
    ctx.clearRect(0, 0, width, height);
  }
  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    clear();
  }
  function warp(x, y) {
    const dx = mouseX - x, dy = mouseY - y;
    const influence = Math.exp(-(dx * dx + dy * dy) / (2 * 125 * 125)) * .34 * strength;
    return [x + dx * influence, y + dy * influence];
  }
  function draw(now) {
    frame = 0;
    if (!enabled()) { clear(); return; }
    if (now - lastDraw < 25) { frame = requestAnimationFrame(draw); return; }
    lastDraw = now;
    mouseX += (targetX - mouseX) * .17;
    mouseY += (targetY - mouseY) * .17;
    const desired = now - lastMove < 260 ? 1 : 0;
    strength += (desired - strength) * .075;
    ctx.clearRect(0, 0, width, height);
    if (strength < .004 && !desired) {
      strength = 0;
      ctx.clearRect(0, 0, width, height);
      return;
    }
    const radius = 310;
    const gradient = ctx.createRadialGradient(mouseX, mouseY, 8, mouseX, mouseY, radius);
    gradient.addColorStop(0, 'rgba(170, 123, 61,' + (.3 * strength) + ')');
    gradient.addColorStop(.55, 'rgba(145, 129, 109,' + (.19 * strength) + ')');
    gradient.addColorStop(1, 'rgba(145, 129, 109,0)');
    ctx.strokeStyle = gradient;
    ctx.lineWidth = .65;
    const spacing = 32, sample = 12;
    const left = Math.max(-spacing, Math.floor((mouseX - radius - 40) / spacing) * spacing);
    const right = Math.min(width + spacing, mouseX + radius + 40);
    const top = Math.max(-spacing, Math.floor((mouseY - radius - 40) / spacing) * spacing);
    const bottom = Math.min(height + spacing, mouseY + radius + 40);
    ctx.beginPath();
    for (let x = left; x <= right; x += spacing) {
      for (let y = top; y <= bottom; y += sample) {
        const p = warp(x, y);
        if (y === top) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
      }
    }
    for (let y = top; y <= bottom; y += spacing) {
      for (let x = left; x <= right; x += sample) {
        const p = warp(x, y);
        if (x === left) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
      }
    }
    ctx.stroke();
    frame = requestAnimationFrame(draw);
  }
  window.addEventListener('pointermove', event => {
    if (!enabled() || event.pointerType !== 'mouse') return;
    targetX = event.clientX;
    targetY = event.clientY;
    if (mouseX < -500) { mouseX = targetX; mouseY = targetY; }
    lastMove = performance.now();
    if (!frame) frame = requestAnimationFrame(draw);
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { lastMove = 0; });
  document.addEventListener('visibilitychange', () => { if (!enabled()) clear(); });
  fine.addEventListener('change', clear);
  reduced.addEventListener('change', clear);
  window.addEventListener('resize', resize, { passive: true });
  resize();
})();
