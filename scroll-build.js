/*
 * Scroll Build V4
 * A stable, one-time scroll assembly system. Elements that are skipped during
 * a fast scroll are made visible immediately, so no section can stay blank.
 */
(() => {
  'use strict';

  const sectionDefinitions = [
    { id: 'home', title: 'IDENTITY / THE START', pieces: [
      ['.hero-copy .eyebrow', 'line'], ['.hero-title', 'text'], ['.hero-lead', 'text'],
      ['.hero-actions', 'card'], ['.hero-note', 'line'], ['#lanyardArea', 'media'], ['.hero-bottomline', 'line']
    ] },
    { id: 'about', title: '01 / ABOUT ME', pieces: [
      ['.section-heading', 'line'], ['.about-head', 'text'], ['.about-text', 'text'], ['.profile-fact', 'card']
    ] },
    { id: 'explore', title: '02 / WHAT I EXPLORE', pieces: [
      ['.section-heading', 'line'], ['.explore-intro', 'text'], ['.explore-card', 'card']
    ] },
    { id: 'process', title: '03 / FROM THOUGHT TO FORM', pieces: [
      ['.process-top', 'line'], ['.process-copy .process-eyebrow', 'line'],
      ['.process-copy h2', 'text'], ['.process-copy > p:not(.process-eyebrow)', 'text'],
      ['.process-readout', 'line'], ['.assembly-stage-head', 'line'],
      ['.assembly-node', 'card'], ['.assembly-stage-foot', 'line'], ['.process-bottom', 'line']
    ] },
    { id: 'toolkit', title: '04 / THE TOOLKIT', pieces: [
      ['.toolkit-section-heading', 'line'], ['.toolkit-header', 'text'],
      ['.tool-card', 'card'], ['#toolkitFocus', 'media'], ['.toolkit-note', 'line']
    ] },
    { id: 'journey', title: '05 / MY JOURNEY', pieces: [
      ['.section-heading', 'line'], ['.journey-intro', 'text'], ['.journey-item', 'card']
    ] },
    { id: 'works', title: '06 / SELECTED WORKS', pieces: [
      ['.section-heading', 'line'], ['.works-intro', 'text'], ['.project-card .project-topline', 'line'],
      ['.project-class .project-layout', 'card'], ['.project-modules', 'card'],
      ['.project-satay .satay-layout', 'card'], ['.project-floe .floe-layout', 'card'],
      ['.project-card .project-bottomline', 'line']
    ] },
    { id: 'principles', title: '07 / HOW I BUILD', pieces: [
      ['.section-heading', 'line'], ['.principles-heading', 'text'], ['.principle', 'card']
    ] },
    { id: 'lab', title: '08 / MINI LAB', pieces: [
      ['.section-heading', 'line'], ['.lab-heading', 'text'], ['.lab-controls', 'card'], ['.lab-output', 'media']
    ] },
    { id: 'faq', title: '09 / QUICK QUESTIONS', pieces: [
      ['.section-heading', 'line'], ['.faq-heading', 'text'], ['.faq-list details', 'card']
    ] },
    { id: 'contact', title: '10 / LET’S CONNECT', pieces: [
      ['.contact-top', 'line'], ['.contact-eyebrow', 'line'], ['.contact-main h2', 'text'],
      ['.contact-copy', 'text'], ['.instagram-cta', 'card'], ['.contact-signature', 'line']
    ] }
  ];

  const allItems = [];
  const pendingItems = new Set();
  const sectionStates = new Map();
  const itemByNode = new WeakMap();
  const seenNodes = new WeakSet();

  sectionDefinitions.forEach((definition) => {
    const section = document.getElementById(definition.id);
    if (!section) return;

    const state = { section, title: definition.title, total: 0, completed: 0, itemOrder: 0 };
    sectionStates.set(section, state);

    definition.pieces.forEach(([selector, kind]) => {
      section.querySelectorAll(selector).forEach((node) => {
        if (!(node instanceof Element) || seenNodes.has(node)) return;
        seenNodes.add(node);
        const item = { node, kind, state, order: state.itemOrder++ };
        allItems.push(item);
        pendingItems.add(item);
        itemByNode.set(node, item);
        state.total += 1;
      });
    });
  });

  if (!allItems.length) {
    window.__portfolioScrollBuild = { ready: false, total: 0, reason: 'No matching build targets found.' };
    return;
  }

  // Avoid competing with the portfolio's older reveal observer.
  allItems.forEach(({ node }) => {
    node.classList.remove('reveal', 'delay-1', 'delay-2', 'is-visible');
    let parent = node.parentElement;
    const stopAt = node.closest('section');
    while (parent && parent !== stopAt) {
      parent.classList.remove('reveal', 'delay-1', 'delay-2', 'is-visible');
      parent = parent.parentElement;
    }
  });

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

  function getBestVisibleState(fallback) {
    const viewportHeight = window.innerHeight || 1;
    let best = null;
    let bestScore = -Infinity;

    sectionStates.forEach((state) => {
      const rect = state.section.getBoundingClientRect();
      const visible = Math.max(0, Math.min(rect.bottom, viewportHeight) - Math.max(rect.top, 0));
      if (!visible) return;
      const centreDistance = Math.abs((rect.top + rect.bottom) / 2 - viewportHeight * .54) / viewportHeight;
      const score = visible / viewportHeight - centreDistance * .22;
      if (score > bestScore) { best = state; bestScore = score; }
    });

    if (!best) return fallback || currentState;
    if (currentState && currentState !== best) {
      const rect = currentState.section.getBoundingClientRect();
      const stillVisible = rect.bottom > 0 && rect.top < viewportHeight;
      if (stillVisible) {
        const currentVisible = Math.max(0, Math.min(rect.bottom, viewportHeight) - Math.max(rect.top, 0));
        const currentCentre = Math.abs((rect.top + rect.bottom) / 2 - viewportHeight * .54) / viewportHeight;
        const currentScore = currentVisible / viewportHeight - currentCentre * .22;
        if (bestScore < currentScore + .12) return currentState;
      }
    }
    return best;
  }

  function updateHud(fallbackState, complete = false) {
    const state = getBestVisibleState(fallbackState);
    if (!state) return;
    currentState = state;
    window.clearTimeout(hideHudTimer);
    hudTitle.textContent = state.title;
    hudCount.textContent = `${String(state.completed).padStart(2, '0')} / ${String(state.total).padStart(2, '0')}`;
    hudFill.style.width = `${state.total ? (state.completed / state.total) * 100 : 100}%`;
    const sectionComplete = state.completed >= state.total;
    hudStatus.textContent = sectionComplete ? 'SECTION ASSEMBLED' : 'ASSEMBLING ELEMENTS';
    hud.classList.add('is-active');

    if (sectionComplete || complete) {
      hideHudTimer = window.setTimeout(() => {
        const visibleState = getBestVisibleState(state);
        if (visibleState === state && state.completed >= state.total) hud.classList.remove('is-active');
      }, 1150);
    }
  }

  function markBuilt(item) {
    const { node, state } = item;
    if (node.dataset.buildDone === 'true') return;
    node.dataset.buildStarted = 'true';
    node.dataset.buildDone = 'true';
    pendingItems.delete(item);
    node.classList.remove('is-pending', 'is-building');
    node.classList.add('is-built');
    state.completed = Math.min(state.total, state.completed + 1);
    updateHud(state, state.completed >= state.total);
    emitCursorUpdate();
  }

  function startBuild(item) {
    if (!item) return;
    const { node, state } = item;
    if (node.dataset.buildStarted === 'true' || node.dataset.buildDone === 'true') return;

    node.dataset.buildStarted = 'true';
    pendingItems.delete(item);
    node.classList.remove('is-pending');
    // Commit the initial state before adding the animation class.
    void node.offsetWidth;
    node.classList.add('is-building');
    updateHud(state, false);
    emitCursorUpdate();

    let finished = false;
    const finish = (event) => {
      if (finished || (event && event.target !== node)) return;
      finished = true;
      node.removeEventListener('animationend', finish);
      markBuilt(item);
    };
    node.addEventListener('animationend', finish);

    const delay = Number.parseFloat(node.style.getPropertyValue('--build-delay')) || 0;
    const duration = Number.parseFloat(node.style.getPropertyValue('--build-time')) || 900;
    window.setTimeout(() => finish(), delay + duration + 280);
  }

  allItems.forEach(({ node, kind, order }) => {
    node.dataset.buildKind = kind;
    node.dataset.buildStarted = 'false';
    node.dataset.buildDone = 'false';
    node.classList.add('scroll-build-item', 'is-pending');
    // Stagger is local to each section, not the entire document. This keeps
    // the visual sequence coherent when someone jumps to a later section.
    node.style.setProperty('--build-delay', `${Math.min(order * 64, 256)}ms`);
    const duration = kind === 'media' ? 1040 : kind === 'card' ? 920 : kind === 'text' ? 800 : 720;
    node.style.setProperty('--build-time', `${duration}ms`);
  });

  function startIfVisible(node) {
    if (!node || node.dataset.buildStarted === 'true') return;
    const item = itemByNode.get(node);
    if (!item) return;

    const rect = node.getBoundingClientRect();
    if (rect.width <= 1 || rect.height <= 1) return;

    // If the visitor scrolls past a target before the observer callback runs,
    // finish it off-screen. It will never remain hidden when they scroll back.
    if (rect.bottom < -24) {
      markBuilt(item);
      return;
    }

    if (rect.top < window.innerHeight * .91 && rect.bottom > -20) startBuild(item);
  }

  let itemObserver = null;
  if ('IntersectionObserver' in window) {
    itemObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        startIfVisible(entry.target);
        if (entry.target.dataset.buildStarted === 'true') itemObserver.unobserve(entry.target);
      });
    }, { root: null, rootMargin: '0px 0px 12% 0px', threshold: 0.01 });
    allItems.forEach(({ node }) => itemObserver.observe(node));
  }

  // A throttled fallback handles anchor jumps and very fast scrolls without
  // measuring every target on every animation frame.
  let scanQueued = false;
  let lastScanAt = 0;
  function scanPendingItems() {
    const now = performance.now();
    if (now - lastScanAt < 72) return;
    lastScanAt = now;
    pendingItems.forEach(({ node }) => startIfVisible(node));
  }
  function queueFallbackScan() {
    if (scanQueued) return;
    scanQueued = true;
    requestAnimationFrame(() => {
      scanQueued = false;
      scanPendingItems();
    });
  }

  window.addEventListener('scroll', queueFallbackScan, { passive: true });
  window.addEventListener('resize', queueFallbackScan, { passive: true });
  window.addEventListener('hashchange', () => window.setTimeout(queueFallbackScan, 80));
  queueFallbackScan();

  window.__portfolioScrollBuild = {
    ready: true,
    version: 4,
    total: allItems.length,
    sections: Array.from(sectionStates.values()).map((state) => ({ id: state.section.id, total: state.total }))
  };
  document.documentElement.classList.add('scroll-build-enabled');
})();
