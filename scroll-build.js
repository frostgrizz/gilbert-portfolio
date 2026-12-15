/*
 * Scroll Build — each section is assembled as it enters the viewport.
 * This is an additive layer: it does not change the portfolio's content or layout.
 */
(() => {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) return;

  const sections = [
    {
      id: 'home', title: 'IDENTITY / THE START', pieces: [
        ['.hero-copy .eyebrow', 'line'], ['.hero-title', 'text'],
        ['.hero-lead', 'text'], ['.hero-actions', 'card'],
        ['.hero-note', 'line'], ['#lanyardArea', 'media'], ['.hero-bottomline', 'line']
      ]
    },
    {
      id: 'about', title: '01 / ABOUT ME', pieces: [
        ['.section-heading', 'line'], ['.about-head', 'text'],
        ['.about-text', 'text'], ['.profile-fact', 'card']
      ]
    },
    {
      id: 'explore', title: '02 / WHAT I EXPLORE', pieces: [
        ['.section-heading', 'line'], ['.explore-intro', 'text'], ['.explore-card', 'card']
      ]
    },
    {
      id: 'toolkit', title: '04 / THE TOOLKIT', pieces: [
        ['.toolkit-section-heading', 'line'], ['.toolkit-header', 'text'],
        ['.tool-card', 'card'], ['.toolkit-focus', 'media'], ['.toolkit-note', 'line']
      ]
    },
    {
      id: 'journey', title: '05 / MY JOURNEY', pieces: [
        ['.section-heading', 'line'], ['.journey-intro', 'text'], ['.journey-item', 'card']
      ]
    },
    {
      id: 'works', title: '06 / SELECTED WORKS', pieces: [
        ['.section-heading', 'line'], ['.works-intro', 'text'],
        ['.project-card .project-topline', 'line'],
        ['.project-class .project-layout', 'card'], ['.project-modules', 'card'],
        ['.project-satay .satay-layout', 'card'], ['.project-floe .floe-layout', 'card'],
        ['.project-card .project-bottomline', 'line']
      ]
    },
    {
      id: 'principles', title: '07 / HOW I BUILD', pieces: [
        ['.section-heading', 'line'], ['.principles-heading', 'text'], ['.principle', 'card']
      ]
    },
    {
      id: 'lab', title: '08 / MINI LAB', pieces: [
        ['.section-heading', 'line'], ['.lab-heading', 'text'],
        ['.lab-controls', 'card'], ['.lab-output', 'media']
      ]
    },
    {
      id: 'faq', title: '09 / QUICK QUESTIONS', pieces: [
        ['.section-heading', 'line'], ['.faq-heading', 'text'], ['.faq-list details', 'card']
      ]
    },
    {
      id: 'contact', title: '10 / LET’S CONNECT', pieces: [
        ['.contact-top', 'line'], ['.contact-eyebrow', 'line'],
        ['.contact-main h2', 'text'], ['.contact-copy', 'text'],
        ['.instagram-cta', 'card'], ['.contact-signature', 'line']
      ]
    }
  ];

  const sectionStates = new Map();
  const allItems = [];

  const hud = document.createElement('aside');
  hud.className = 'scroll-build-hud';
  hud.setAttribute('aria-hidden', 'true');
  hud.innerHTML = `
    <div class="build-hud-top"><span class="build-hud-live"><i></i> LIVE BUILD</span><span>SCROLL / ASSEMBLY</span></div>
    <strong class="build-hud-section">PREPARING SECTION</strong>
    <div class="build-hud-meta"><span class="build-hud-status">ASSEMBLING ELEMENTS</span><b class="build-hud-count">00 / 00</b></div>
    <div class="build-hud-track"><i></i></div>`;
  document.body.appendChild(hud);

  const hudTitle = hud.querySelector('.build-hud-section');
  const hudStatus = hud.querySelector('.build-hud-status');
  const hudCount = hud.querySelector('.build-hud-count');
  const hudFill = hud.querySelector('.build-hud-track i');
  let currentState = null;
  let hideHudTimer = 0;

  function emitCursorUpdate() {
    const active = allItems.filter((item) => item.classList.contains('is-building') && item.isConnected);
    document.dispatchEvent(new CustomEvent('portfolio:build-update', { detail: { active } }));
  }

  function updateHud(state, completed = false) {
    if (!state) return;
    currentState = state;
    window.clearTimeout(hideHudTimer);
    hudTitle.textContent = state.title;
    const done = Math.min(state.completed, state.total);
    hudCount.textContent = `${String(done).padStart(2, '0')} / ${String(state.total).padStart(2, '0')}`;
    const progress = state.total ? (done / state.total) * 100 : 100;
    hudFill.style.width = `${progress}%`;
    hudStatus.textContent = completed ? 'SECTION ASSEMBLED' : 'ASSEMBLING ELEMENTS';
    hud.classList.add('is-active');
    if (completed) {
      hideHudTimer = window.setTimeout(() => {
        if (currentState === state) hud.classList.remove('is-active');
      }, 1050);
    }
  }

  function markBuilt(item, state) {
    if (item.dataset.buildDone === 'true') return;
    item.dataset.buildDone = 'true';
    item.classList.remove('is-building');
    item.classList.add('is-built');
    state.completed += 1;
    updateHud(state, state.completed >= state.total);
    emitCursorUpdate();
  }

  function startBuild(item, state) {
    if (item.dataset.buildStarted === 'true') return;
    item.dataset.buildStarted = 'true';
    item.classList.add('is-building');
    state.started += 1;
    updateHud(state, false);
    emitCursorUpdate();

    const finish = (event) => {
      if (event && event.target !== item) return;
      item.removeEventListener('animationend', finish);
      markBuilt(item, state);
    };
    item.addEventListener('animationend', finish);

    // A fallback for browsers that skip CSS animation events after tab suspension.
    const delay = Number.parseFloat(item.style.getPropertyValue('--build-delay')) || 0;
    const duration = Number.parseFloat(item.style.getPropertyValue('--build-time')) || 880;
    window.setTimeout(() => finish(), delay + duration + 180);
  }

  sections.forEach((definition) => {
    const section = document.getElementById(definition.id);
    if (!section) return;

    const state = {
      section,
      title: definition.title,
      total: 0,
      started: 0,
      completed: 0
    };
    sectionStates.set(section, state);
    section.classList.add('scroll-build-section');

    const selected = new Set();
    definition.pieces.forEach(([selector, kind]) => {
      section.querySelectorAll(selector).forEach((node) => selected.add({ node, kind }));
    });

    const entries = Array.from(selected);
    entries.forEach(({ node, kind }, index) => {
      if (!(node instanceof HTMLElement) || node.dataset.scrollBuildReady === 'true') return;
      node.dataset.scrollBuildReady = 'true';
      node.dataset.buildKind = kind;
      node.classList.add('scroll-build-item');
      node.style.setProperty('--build-delay', `${(index % 4) * 74}ms`);
      node.style.setProperty('--build-time', kind === 'media' ? '1040ms' : kind === 'card' ? '940ms' : '820ms');

      // Remove old reveal classes from the selected element and any reveal wrapper.
      // The original reveal observer can still run safely; the build animation now owns visibility.
      node.classList.remove('reveal', 'delay-1', 'delay-2');
      let parent = node.parentElement;
      while (parent && parent !== section) {
        parent.classList.remove('reveal', 'delay-1', 'delay-2');
        parent = parent.parentElement;
      }

      node.dataset.buildStarted = 'false';
      node.dataset.buildDone = 'false';
      node.__portfolioBuildState = state;
      state.total += 1;
      allItems.push(node);
    });
  });

  if (!allItems.length) {
    hud.remove();
    return;
  }

  const itemObserver = ('IntersectionObserver' in window)
    ? new IntersectionObserver((entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const item = entry.target;
          const state = item.__portfolioBuildState;
          if (state) startBuild(item, state);
          observer.unobserve(item);
        });
      }, {
        root: null,
        rootMargin: '0px 0px -11% 0px',
        threshold: 0.02
      })
    : null;

  if (itemObserver) {
    allItems.forEach((item) => itemObserver.observe(item));
  } else {
    const checkVisible = () => {
      const edge = window.innerHeight * .89;
      allItems.forEach((item) => {
        if (item.dataset.buildStarted === 'true') return;
        const rect = item.getBoundingClientRect();
        if (rect.top < edge && rect.bottom > 0) startBuild(item, item.__portfolioBuildState);
      });
    };
    window.addEventListener('scroll', checkVisible, { passive: true });
    window.addEventListener('resize', checkVisible, { passive: true });
    checkVisible();
  }

  // Expose a tiny diagnostic hook for local testing without affecting the page UI.
  window.__portfolioScrollBuild = {
    total: allItems.length,
    sections: Array.from(sectionStates.values()).map((state) => ({ id: state.section.id, total: state.total }))
  };
})();
