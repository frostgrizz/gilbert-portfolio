/*
 * Scroll Build V3
 * A fail-safe, scroll-triggered assembly layer for the existing portfolio.
 * Content is only hidden after the observers and fallback handlers are ready.
 */
(() => {
  'use strict';

  const sectionDefinitions = [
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
      // This is the long pinned scrollytelling section visible in Evan's recording.
      // It was missing from V2, which is why no build event or collaborator cursor ran there.
      id: 'process', title: '03 / FROM THOUGHT TO FORM', pieces: [
        ['.process-top', 'line'], ['.process-copy .process-eyebrow', 'line'],
        ['.process-copy h2', 'text'], ['.process-copy > p:not(.process-eyebrow)', 'text'],
        ['.process-readout', 'line'], ['.assembly-stage-head', 'line'],
        ['.assembly-node', 'card'], ['.assembly-stage-foot', 'line'], ['.process-bottom', 'line']
      ]
    },
    {
      id: 'toolkit', title: '04 / THE TOOLKIT', pieces: [
        ['.toolkit-section-heading', 'line'], ['.toolkit-header', 'text'],
        ['.tool-card', 'card'], ['#toolkitFocus', 'media'], ['.toolkit-note', 'line']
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

  const allItems = [];
  const sectionStates = new Map();
  const seenNodes = new WeakSet();

  sectionDefinitions.forEach((definition) => {
    const section = document.getElementById(definition.id);
    if (!section) return;

    const state = { section, title: definition.title, total: 0, completed: 0 };
    sectionStates.set(section, state);

    definition.pieces.forEach(([selector, kind]) => {
      section.querySelectorAll(selector).forEach((node) => {
        if (!(node instanceof Element) || seenNodes.has(node)) return;
        seenNodes.add(node);
        allItems.push({ node, kind, state, index: allItems.length });
        state.total += 1;
      });
    });
  });

  if (!allItems.length) {
    window.__portfolioScrollBuild = { ready: false, total: 0, reason: 'No matching build targets found.' };
    return;
  }

  // Remove the old reveal opacity from selected items and their wrappers.
  // This prevents the old reveal animation and the assembly animation from competing.
  allItems.forEach(({ node }) => {
    node.classList.remove('reveal', 'delay-1', 'delay-2', 'is-visible');
    let parent = node.parentElement;
    const stopAt = node.closest('section');
    while (parent && parent !== stopAt) {
      parent.classList.remove('reveal', 'delay-1', 'delay-2', 'is-visible');
      parent = parent.parentElement;
    }
  });

  // Build progress panel.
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
    const active = allItems.map((entry) => entry.node)
      .filter((node) => node.isConnected && node.classList.contains('is-building'));
    document.dispatchEvent(new CustomEvent('portfolio:build-update', { detail: { active } }));
  }

  function updateHud(state, complete = false) {
    if (!state) return;
    currentState = state;
    window.clearTimeout(hideHudTimer);
    hudTitle.textContent = state.title;
    hudCount.textContent = `${String(state.completed).padStart(2, '0')} / ${String(state.total).padStart(2, '0')}`;
    hudFill.style.width = `${state.total ? (state.completed / state.total) * 100 : 100}%`;
    hudStatus.textContent = complete ? 'SECTION ASSEMBLED' : 'ASSEMBLING ELEMENTS';
    hud.classList.add('is-active');
    if (complete) {
      hideHudTimer = window.setTimeout(() => {
        if (currentState === state) hud.classList.remove('is-active');
      }, 1050);
    }
  }

  function markBuilt(item, state) {
    if (item.dataset.buildDone === 'true') return;
    item.dataset.buildDone = 'true';
    item.classList.remove('is-pending', 'is-building');
    item.classList.add('is-built');
    state.completed += 1;
    updateHud(state, state.completed >= state.total);
    emitCursorUpdate();
  }

  function startBuild(item, state) {
    if (!item || !state || item.dataset.buildStarted === 'true') return;
    item.dataset.buildStarted = 'true';
    item.classList.remove('is-pending');
    // Force a style boundary so the initial state is applied before the build begins.
    void item.offsetWidth;
    item.classList.add('is-building');
    updateHud(state, false);
    emitCursorUpdate();

    let finished = false;
    const finish = (event) => {
      if (finished || (event && event.target !== item)) return;
      finished = true;
      item.removeEventListener('animationend', finish);
      markBuilt(item, state);
    };
    item.addEventListener('animationend', finish);

    const delay = Number.parseFloat(item.style.getPropertyValue('--build-delay')) || 0;
    const duration = Number.parseFloat(item.style.getPropertyValue('--build-time')) || 900;
    // Fallback for suspended tabs, reduced-motion browser settings, or skipped animation events.
    window.setTimeout(() => finish(), delay + duration + 260);
  }

  // Make elements pending only after the whole observer and fallback machinery is ready.
  allItems.forEach(({ node, kind, index }) => {
    node.dataset.buildKind = kind;
    node.dataset.buildStarted = 'false';
    node.dataset.buildDone = 'false';
    node.classList.add('scroll-build-item', 'is-pending');
    node.style.setProperty('--build-delay', `${(index % 5) * 82}ms`);
    node.style.setProperty('--build-time', kind === 'media' ? '1120ms' : kind === 'card' ? '980ms' : '860ms');
  });

  const startIfVisible = (node) => {
    if (!node || node.dataset.buildStarted === 'true') return;
    const rect = node.getBoundingClientRect();
    const visibleEdge = window.innerHeight * 0.9;
    if (rect.top < visibleEdge && rect.bottom > 0 && rect.width > 1 && rect.height > 1) {
      const entry = allItems.find((item) => item.node === node);
      if (entry) startBuild(node, entry.state);
    }
  };

  let itemObserver = null;
  if ('IntersectionObserver' in window) {
    itemObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        startIfVisible(entry.target);
        observer.unobserve(entry.target);
      });
    }, { root: null, rootMargin: '0px 0px -10% 0px', threshold: 0.015 });
    allItems.forEach(({ node }) => itemObserver.observe(node));
  }

  // A second lightweight visibility check covers fast anchor jumps and browser quirks.
  let fallbackQueued = false;
  function checkVisibleItems() {
    if (fallbackQueued) return;
    fallbackQueued = true;
    requestAnimationFrame(() => {
      fallbackQueued = false;
      allItems.forEach(({ node }) => startIfVisible(node));
    });
  }
  window.addEventListener('scroll', checkVisibleItems, { passive: true });
  window.addEventListener('resize', checkVisibleItems, { passive: true });
  window.addEventListener('hashchange', () => window.setTimeout(checkVisibleItems, 80));
  checkVisibleItems();

  // Expose diagnostics for easy local verification.
  window.__portfolioScrollBuild = {
    ready: true,
    total: allItems.length,
    sections: Array.from(sectionStates.values()).map((state) => ({ id: state.section.id, total: state.total }))
  };
  document.documentElement.classList.add('scroll-build-enabled');
})();
