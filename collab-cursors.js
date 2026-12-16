/* Collaborative editor cursors — V5
   Based on the V3 behaviour, with direct selection tracking and a short,
   critically-damped cursor follow. Cursors sit outside the selected copy. */
(() => {
  'use strict';

  if (window.innerWidth <= 700) return;

  const agents = [
    { name: 'EVAN', role: 'DESIGN', color: '#ff718f', glow: 'rgba(255,113,143,.18)' },
    { name: 'UI LAB', role: 'LAYOUT', color: '#86a8ff', glow: 'rgba(134,168,255,.18)' },
    { name: 'MOTION', role: 'INTERACTION', color: '#65d9bd', glow: 'rgba(101,217,189,.17)' },
    { name: 'DEV 04', role: 'DETAILS', color: '#f1c56f', glow: 'rgba(241,197,111,.17)' }
  ];

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const unique = (nodes) => [...new Set(nodes.filter(Boolean))];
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

    return {
      selection,
      pointer,
      point: null,
      velocity: { x: 0, y: 0 },
      target: null,
      side: null
    };
  });

  let buildItems = [];
  let raf = 0;
  let lastFrame = 0;

  // The Process section is intentionally scroll-pinned. Keep its cursor path
  // tied to the four build stages, just as it was in the approved V3 version.
  function getProcessTargets() {
    const section = document.getElementById('process');
    const stage = document.getElementById('assemblyStage');
    if (!section || !stage) return [];
    const sectionRect = section.getBoundingClientRect();
    if (!(sectionRect.top < 8 && sectionRect.bottom > window.innerHeight * .9)) return [];

    const progress = clamp(
      -sectionRect.top / Math.max(1, section.offsetHeight - window.innerHeight),
      0,
      .999
    );
    const step = Math.min(3, Math.floor(progress * 4));
    const title = document.getElementById('processTitle');
    const readout = document.querySelector('.process-readout');
    const stageHead = document.querySelector('.assembly-stage-head');
    const stageFoot = document.querySelector('.assembly-stage-foot');
    const nodes = [
      document.querySelector('.node-idea'),
      document.querySelector('.node-plan'),
      document.querySelector('.node-code'),
      document.querySelector('.node-live')
    ];
    const phases = [
      [title, nodes[0], stageHead, readout],
      [title, nodes[1], stageHead, readout],
      [title, nodes[2], document.querySelector('.window-code'), document.querySelector('.window-ui')],
      [title, nodes[3], stageFoot, readout]
    ];
    return unique(phases[step]).filter((node) => {
      const rect = node.getBoundingClientRect();
      return rect.width > 1 && rect.height > 1 && rect.bottom > 0 && rect.top < window.innerHeight;
    });
  }

  function hideCursors() {
    instances.forEach((instance) => {
      instance.selection.classList.remove('is-visible', 'tag-below');
      instance.pointer.classList.remove('is-visible', 'side-top', 'side-right', 'side-bottom', 'side-left');
      instance.target = null;
      instance.point = null;
      instance.velocity.x = 0;
      instance.velocity.y = 0;
      instance.side = null;
    });
    layer.classList.remove('is-active');
  }

  // Choose a position outside the content box. A pointer is hidden rather than
  // placed over text when the target fills the available viewport space.
  function getOutsideAnchor(rect, agentIndex, slot, slots) {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const fraction = (slot + 1) / (slots + 1);
    const horizontal = clamp(rect.left + rect.width * fraction - 2, 8, width - 30);
    const vertical = clamp(rect.top + rect.height * fraction - 8, 8, height - 32);
    const room = {
      top: rect.top,
      right: width - rect.right,
      bottom: height - rect.bottom,
      left: rect.left
    };
    const preferred = ['top', 'right', 'bottom', 'left'][agentIndex % 4];
    const order = [preferred, ...['top', 'right', 'bottom', 'left'].filter((side) => side !== preferred)];
    const requirements = { top: 31, right: 118, bottom: 48, left: 118 };
    const side = order.find((candidate) => room[candidate] >= requirements[candidate]);
    if (!side) return null;

    if (side === 'top') return { x: horizontal, y: rect.top - 25, side };
    if (side === 'bottom') return { x: horizontal, y: rect.bottom + 4, side };
    if (side === 'right') return { x: rect.right + 4, y: vertical, side };
    return { x: rect.left - 23, y: vertical, side };
  }

  function placeSelection(instance, rect) {
    const left = clamp(rect.left - 4, 2, window.innerWidth - 8);
    const top = clamp(rect.top - 4, 2, window.innerHeight - 8);
    const width = clamp(rect.width + 8, 12, window.innerWidth - left - 2);
    const height = clamp(rect.height + 8, 12, window.innerHeight - top - 2);
    // Geometry follows the element immediately: no repeated CSS transition
    // restarts while the visitor is scrolling.
    instance.selection.style.left = `${left}px`;
    instance.selection.style.top = `${top}px`;
    instance.selection.style.width = `${width}px`;
    instance.selection.style.height = `${height}px`;
    instance.selection.classList.toggle('tag-below', rect.top < 27);
    instance.selection.classList.add('is-visible');
  }

  function movePointer(instance, point, side, dt, index) {
    if (!instance.point) {
      // Begin just off the final position so the cursor arrives naturally.
      const starts = [
        { x: -14, y: 10 }, { x: 12, y: -10 },
        { x: -10, y: -12 }, { x: 14, y: 9 }
      ];
      instance.point = { x: point.x + starts[index].x, y: point.y + starts[index].y };
    }

    // A lightly damped spring gives the pointer a little life without the long
    // trailing delay caused by CSS transitions being restarted on every frame.
    const stiffness = 520;
    const damping = 46;
    const vx = instance.velocity.x + ((point.x - instance.point.x) * stiffness - instance.velocity.x * damping) * dt;
    const vy = instance.velocity.y + ((point.y - instance.point.y) * stiffness - instance.velocity.y * damping) * dt;
    instance.velocity.x = vx;
    instance.velocity.y = vy;
    instance.point.x += vx * dt;
    instance.point.y += vy * dt;

    // Snap only when close enough to avoid fractional pixel shimmer.
    if (Math.abs(point.x - instance.point.x) < .18 && Math.abs(vx) < 2) {
      instance.point.x = point.x;
      instance.velocity.x = 0;
    }
    if (Math.abs(point.y - instance.point.y) < .18 && Math.abs(vy) < 2) {
      instance.point.y = point.y;
      instance.velocity.y = 0;
    }

    instance.pointer.classList.remove('side-top', 'side-right', 'side-bottom', 'side-left');
    instance.pointer.classList.add(`side-${side}`);
    instance.pointer.style.transform = `translate3d(${instance.point.x.toFixed(2)}px, ${instance.point.y.toFixed(2)}px, 0)`;
    instance.pointer.classList.add('is-visible');
    instance.side = side;
  }

  function render(timestamp) {
    raf = 0;
    const dt = lastFrame ? clamp((timestamp - lastFrame) / 1000, .001, .032) : 1 / 60;
    lastFrame = timestamp;

    const processTargets = getProcessTargets();
    const regularTargets = buildItems.filter((node) =>
      node && node.isConnected && node.classList.contains('is-building')
    );
    const targets = unique(processTargets.length ? processTargets : regularTargets);

    if (!targets.length) {
      hideCursors();
      const processRect = document.getElementById('process')?.getBoundingClientRect();
      const processActive = !!processRect && processRect.top < 8 && processRect.bottom > window.innerHeight * .9;
      const buildActive = regularTargets.length > 0;
      if (processActive || buildActive) raf = requestAnimationFrame(render);
      else lastFrame = 0;
      return;
    }

    layer.classList.add('is-active');
    const assignments = instances.map((_, index) => index % targets.length);
    const counts = targets.map((_, targetIndex) => assignments.filter((value) => value === targetIndex).length);
    const used = Array(targets.length).fill(0);
    const frameRectSeen = new Set();

    instances.forEach((instance, index) => {
      const targetIndex = assignments[index];
      const slot = used[targetIndex]++;
      const target = targets[targetIndex];
      const rect = target.getBoundingClientRect();
      const valid = rect.width > 1 && rect.height > 1 && rect.bottom > 0 && rect.top < window.innerHeight;
      if (!valid) {
        instance.pointer.classList.remove('is-visible');
        if (!frameRectSeen.has(target)) instance.selection.classList.remove('is-visible');
        return;
      }

      if (!frameRectSeen.has(target)) {
        placeSelection(instance, rect);
        frameRectSeen.add(target);
      }

      const point = getOutsideAnchor(rect, index, slot, counts[targetIndex]);
      if (!point) {
        instance.pointer.classList.remove('is-visible');
        instance.point = null;
        instance.velocity.x = 0;
        instance.velocity.y = 0;
        return;
      }

      if (instance.target !== target || instance.side !== point.side) {
        instance.target = target;
        // Keep the old position when switching targets so the cursor glides
        // across the page rather than teleporting between components.
      }
      movePointer(instance, point, point.side, dt, index);
    });

    const processRect = document.getElementById('process')?.getBoundingClientRect();
    const processActive = !!processRect && processRect.top < 8 && processRect.bottom > window.innerHeight * .9;
    const buildActive = regularTargets.length > 0;
    if (processActive || buildActive) raf = requestAnimationFrame(render);
    else lastFrame = 0;
  }

  function scheduleRender() {
    if (!raf) raf = requestAnimationFrame(render);
  }

  document.addEventListener('portfolio:build-update', (event) => {
    buildItems = (event.detail && Array.isArray(event.detail.active)) ? event.detail.active : [];
    scheduleRender();
  });
  window.addEventListener('scroll', scheduleRender, { passive: true });
  window.addEventListener('resize', scheduleRender, { passive: true });
  window.addEventListener('hashchange', () => window.setTimeout(scheduleRender, 80));

  window.__portfolioCollabCursors = { ready: true, cursorCount: instances.length, version: 5, mode: 'responsive-spring-outside-copy' };
  scheduleRender();
})();
