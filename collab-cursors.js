/* Four collaborative cursors follow elements that are actively being assembled. */
(() => {
  'use strict';

  // Keep the authored desktop effect independent of the browser's pointer preference.
  // The visual layer is pointer-events:none, so it never blocks clicks or dragging.
  if (window.innerWidth <= 700) return;

  const agents = [
    { name: 'EVAN', role: 'DESIGN', color: '#ff718f', glow: 'rgba(255,113,143,.18)' },
    { name: 'UI LAB', role: 'LAYOUT', color: '#86a8ff', glow: 'rgba(134,168,255,.18)' },
    { name: 'MOTION', role: 'INTERACTION', color: '#65d9bd', glow: 'rgba(101,217,189,.17)' },
    { name: 'DEV 04', role: 'DETAILS', color: '#f1c56f', glow: 'rgba(241,197,111,.17)' }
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
    const tag = document.createElement('span');
    tag.className = 'collab-selection-tag';
    tag.textContent = agent.role;
    selection.appendChild(tag);
    layer.appendChild(selection);

    const pointer = document.createElement('div');
    pointer.className = 'collab-pointer';
    pointer.style.setProperty('--agent-color', agent.color);
    pointer.innerHTML = '<svg viewBox="0 0 24 28" aria-hidden="true" focusable="false"><path d="M2 1.5 21.2 17.1 12.8 18 17.3 26.1 13.8 27.7 9.3 19.4 4.1 24.8Z"></path></svg>';
    const label = document.createElement('span');
    label.className = 'collab-pointer-label';
    const name = document.createElement('span');
    name.textContent = agent.name;
    const role = document.createElement('small');
    role.textContent = agent.role;
    label.append(name, role);
    pointer.appendChild(label);
    layer.appendChild(pointer);

    return { selection, pointer };
  });

  const offsets = [
    { x: .14, y: .24 }, { x: .83, y: .28 },
    { x: .23, y: .79 }, { x: .79, y: .72 }
  ];
  let buildItems = [];
  let animationFrame = 0;
  let cursorLoopActive = false;
  let processTargets = [];

  const unique = (nodes) => [...new Set(nodes.filter(Boolean))];

  // The Process section already has a 4-stage scroll-driven construction animation.
  // Keep the collaborator cursors attached to that progress for the entire pinned sequence.
  function getProcessTargets() {
    const section = document.getElementById('process');
    const stage = document.getElementById('assemblyStage');
    if (!section || !stage || window.innerWidth <= 700) return [];
    const rect = section.getBoundingClientRect();
    if (!(rect.top < 8 && rect.bottom > window.innerHeight * .9)) return [];

    const progress = Math.max(0, Math.min(0.999, -rect.top / Math.max(1, section.offsetHeight - window.innerHeight)));
    const step = Math.min(3, Math.floor(progress * 4));
    const copyTitle = document.getElementById('processTitle');
    const readout = document.querySelector('.process-readout');
    const stageHead = document.querySelector('.assembly-stage-head');
    const stageFoot = document.querySelector('.assembly-stage-foot');
    const nodes = [
      document.querySelector('.node-idea'),
      document.querySelector('.node-plan'),
      document.querySelector('.node-code'),
      document.querySelector('.node-live')
    ];
    const activeNode = nodes[step];
    const stageTargets = [
      [copyTitle, nodes[0], stageHead, readout],
      [copyTitle, nodes[1], stageHead, readout],
      [copyTitle, nodes[2], document.querySelector('.window-code'), document.querySelector('.window-ui')],
      [copyTitle, nodes[3], stageFoot, readout]
    ];
    return unique(stageTargets[step]).filter((node) => {
      const r = node.getBoundingClientRect();
      return r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < window.innerHeight;
    });
  }

  function hideCursors() {
    instances.forEach(({ selection, pointer }) => {
      selection.classList.remove('is-visible');
      pointer.classList.remove('is-visible');
    });
    layer.classList.remove('is-active');
  }

  function scheduleRender() {
    if (!animationFrame) animationFrame = requestAnimationFrame(render);
  }

  function render() {
    animationFrame = 0;
    const normalTargets = buildItems.filter((node) => node && node.isConnected && node.classList.contains('is-building'));
    processTargets = getProcessTargets();
    const targets = unique(processTargets.length ? processTargets : normalTargets);

    if (!targets.length) {
      hideCursors();
      cursorLoopActive = false;
      return;
    }

    layer.classList.add('is-active');
    instances.forEach((instance, index) => {
      const target = targets[index % targets.length];
      const rect = target.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2 || rect.bottom < 0 || rect.top > window.innerHeight) {
        instance.selection.classList.remove('is-visible');
        instance.pointer.classList.remove('is-visible');
        return;
      }

      const left = Math.max(3, rect.left - 4);
      const top = Math.max(3, rect.top - 4);
      const width = Math.max(12, Math.min(rect.width + 8, window.innerWidth - left - 3));
      const height = Math.max(12, Math.min(rect.height + 8, window.innerHeight - top - 3));
      instance.selection.style.left = `${left}px`;
      instance.selection.style.top = `${top}px`;
      instance.selection.style.width = `${width}px`;
      instance.selection.style.height = `${height}px`;

      const offset = offsets[index];
      const x = Math.min(window.innerWidth - 24, Math.max(8, rect.left + rect.width * offset.x));
      const y = Math.min(window.innerHeight - 30, Math.max(8, rect.top + rect.height * offset.y));
      instance.pointer.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      instance.selection.classList.add('is-visible');
      instance.pointer.classList.add('is-visible');
    });

    // Continue only while a regular element is assembling or the pinned Process section is active.
    const processRect = document.getElementById('process')?.getBoundingClientRect();
    const processStillActive = !!processRect && processRect.top < 8 && processRect.bottom > window.innerHeight * .9;
    const buildStillActive = buildItems.some((node) => node && node.isConnected && node.classList.contains('is-building'));
    cursorLoopActive = processStillActive || buildStillActive;
    if (cursorLoopActive) scheduleRender();
  }

  document.addEventListener('portfolio:build-update', (event) => {
    buildItems = (event.detail && Array.isArray(event.detail.active)) ? event.detail.active : [];
    scheduleRender();
  });
  window.addEventListener('scroll', scheduleRender, { passive: true });
  window.addEventListener('resize', scheduleRender, { passive: true });
  window.addEventListener('hashchange', () => window.setTimeout(scheduleRender, 80));

  // Public diagnostic flag for checking that the overlay actually mounted.
  window.__portfolioCollabCursors = { ready: true, cursorCount: instances.length };
  scheduleRender();
})();
