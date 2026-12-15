/* A short, decorative multi-cursor build moment. It is isolated from the portfolio logic. */
(() => {
  'use strict';

  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointerPreference = window.matchMedia('(pointer: fine)');
  if (motionPreference.matches || !pointerPreference.matches) return;

  const agents = [
    { name: 'EVAN', role: 'DESIGN', color: '#ff718f', glow: 'rgba(255,113,143,.16)' },
    { name: 'UI LAB', role: 'LAYOUT', color: '#86a8ff', glow: 'rgba(134,168,255,.16)' },
    { name: 'MOTION', role: 'INTERACTION', color: '#65d9bd', glow: 'rgba(101,217,189,.15)' },
    { name: 'DEV 04', role: 'DETAILS', color: '#f1c56f', glow: 'rgba(241,197,111,.15)' }
  ];

  const targetSelectors = [
    '.hero-title', '.hero-lead', '#identityCard', '.hero-note',
    '.about-head h2', '.about-big', '.profile-fact',
    '.explore-intro h2', '.explore-card', '#processTitle', '.assembly-stage',
    '.toolkit-focus', '.journey-section .section-heading',
    '.works-intro h2', '.project-card .project-category',
    '.project-card h3', '.project-visual', '.contact-main h2'
  ];

  const layer = document.createElement('div');
  layer.className = 'collab-cursor-layer';
  layer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(layer);

  const instances = agents.map((agent) => {
    const selection = document.createElement('div');
    selection.className = 'collab-selection';
    selection.style.setProperty('--agent-color', agent.color);
    selection.style.setProperty('--agent-glow', agent.glow);

    const selectionTag = document.createElement('span');
    selectionTag.className = 'collab-selection-tag';
    selectionTag.textContent = agent.role;
    selection.appendChild(selectionTag);
    layer.appendChild(selection);

    const pointer = document.createElement('div');
    pointer.className = 'collab-pointer';
    pointer.style.setProperty('--agent-color', agent.color);
    pointer.innerHTML = '<svg viewBox="0 0 24 28" aria-hidden="true" focusable="false"><path d="M2 1.5 21.2 17.1 12.8 18 17.3 26.1 13.8 27.7 9.3 19.4 4.1 24.8Z"></path></svg>';

    const pointerLabel = document.createElement('span');
    pointerLabel.className = 'collab-pointer-label';
    const name = document.createElement('span');
    name.textContent = agent.name;
    const role = document.createElement('small');
    role.textContent = agent.role;
    pointerLabel.append(name, role);
    pointer.appendChild(pointerLabel);
    layer.appendChild(pointer);

    return { selection, pointer, target: null, offset: { x: .5, y: .5 } };
  });

  let started = false;
  let finished = false;
  let frameId = 0;
  let changeTimer = 0;
  let endTimer = 0;
  let cycle = 0;

  const allTargets = () => targetSelectors.flatMap((selector) =>
    Array.from(document.querySelectorAll(selector))
  );

  function visibleTargets() {
    return allTargets().filter((element) => {
      if (!(element instanceof HTMLElement)) return false;
      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      return rect.width > 36 && rect.height > 18 &&
        rect.bottom > 64 && rect.top < window.innerHeight - 36 &&
        style.display !== 'none' && style.visibility !== 'hidden' &&
        Number(style.opacity || 1) > .08;
    });
  }

  function assignTargets() {
    const pool = visibleTargets();
    if (!pool.length) return;

    // Keep collaborators on different pieces whenever enough elements are visible.
    const startAt = (cycle * 3) % pool.length;
    instances.forEach((instance, index) => {
      const targetIndex = (startAt + index * Math.max(1, Math.floor(pool.length / agents.length))) % pool.length;
      instance.target = pool[targetIndex] || pool[(startAt + index) % pool.length];
      const offsets = [
        { x: .16, y: .26 }, { x: .84, y: .30 },
        { x: .24, y: .78 }, { x: .78, y: .72 }
      ];
      instance.offset = offsets[index];
      instance.selection.classList.add('is-visible');
      instance.pointer.classList.add('is-visible');
    });
    cycle += 1;
  }

  function render() {
    if (!started || finished) return;
    instances.forEach((instance) => {
      const target = instance.target;
      if (!target || !target.isConnected) return;
      const rect = target.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const left = Math.max(3, rect.left - 5);
      const top = Math.max(3, rect.top - 5);
      const width = Math.max(12, Math.min(rect.width + 10, window.innerWidth - left - 3));
      const height = Math.max(12, Math.min(rect.height + 10, window.innerHeight - top - 3));
      instance.selection.style.left = `${left}px`;
      instance.selection.style.top = `${top}px`;
      instance.selection.style.width = `${width}px`;
      instance.selection.style.height = `${height}px`;

      const x = Math.min(window.innerWidth - 24, Math.max(8, rect.left + rect.width * instance.offset.x));
      const y = Math.min(window.innerHeight - 30, Math.max(8, rect.top + rect.height * instance.offset.y));
      instance.pointer.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    });
    frameId = window.requestAnimationFrame(render);
  }

  function stop() {
    if (finished) return;
    finished = true;
    window.cancelAnimationFrame(frameId);
    window.clearInterval(changeTimer);
    layer.classList.remove('is-active');
    window.setTimeout(() => layer.remove(), 700);
    window.removeEventListener('resize', assignTargets);
    window.removeEventListener('scroll', onScroll, { passive: true });
  }

  let scrollQueued = false;
  function onScroll() {
    if (scrollQueued) return;
    scrollQueued = true;
    window.requestAnimationFrame(() => {
      scrollQueued = false;
      assignTargets();
    });
  }

  function activate() {
    if (started || finished) return;
    started = true;
    layer.classList.add('is-active');
    assignTargets();
    frameId = window.requestAnimationFrame(render);
    changeTimer = window.setInterval(assignTargets, 1450);
    window.addEventListener('resize', assignTargets, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    endTimer = window.setTimeout(stop, 12500);
  }

  function requestActivation() {
    if (started || finished) return;
    // Respect the existing preloader instead of competing with the opening scene.
    const waitForLoader = () => {
      if (document.body.classList.contains('is-loading')) {
        window.setTimeout(waitForLoader, 220);
        return;
      }
      activate();
    };
    window.setTimeout(waitForLoader, 100);
  }

  const entrySections = ['#home', '#explore', '#works', '#contact']
    .map((selector) => document.querySelector(selector))
    .filter(Boolean);

  if ('IntersectionObserver' in window && entrySections.length) {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting && entry.intersectionRatio > .04)) {
        observer.disconnect();
        requestActivation();
      }
    }, { threshold: [0, .04, .12] });
    entrySections.forEach((section) => observer.observe(section));
  } else {
    // Older browser fallback: wait until the main content is actually on screen.
    const checkEntry = () => {
      const home = document.querySelector('#home');
      if (home) {
        const rect = home.getBoundingClientRect();
        if (rect.top < window.innerHeight && rect.bottom > 0) {
          window.removeEventListener('scroll', checkEntry);
          requestActivation();
        }
      }
    };
    window.addEventListener('scroll', checkEntry, { passive: true });
    checkEntry();
  }
})();
