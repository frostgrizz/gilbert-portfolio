/*
 * Collaborative cursor layer — Smooth V4
 * Cursors follow active build targets with a single RAF loop. Their hotspots
 * stay outside the selected element so labels never sit over the copy.
 */
(() => {
  'use strict';

  if (window.innerWidth <= 700) return;

  const agents = [
    { name: 'EVAN', role: 'DESIGN', color: '#ff718f', glow: 'rgba(255,113,143,.16)' },
    { name: 'UI LAB', role: 'LAYOUT', color: '#86a8ff', glow: 'rgba(134,168,255,.16)' },
    { name: 'MOTION', role: 'INTERACTION', color: '#65d9bd', glow: 'rgba(101,217,189,.15)' },
    { name: 'DEV 04', role: 'DETAILS', color: '#f1c56f', glow: 'rgba(241,197,111,.15)' }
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
      currentBox: null,
      currentPoint: null,
      lastBoxTarget: null,
      lastPointTarget: null,
      targetNode: null,
      side: 'top'
    };
  });

  let buildItems = [];
  let rafId = 0;
  let lastFrame = 0;
  let processIsActive = false;

  function getProcessTargets() {
    const section = document.getElementById('process');
    const stage = document.getElementById('assemblyStage');
    if (!section || !stage) return { active: false, targets: [] };

    const sectionRect = section.getBoundingClientRect();
    const active = sectionRect.top <= 12 && sectionRect.bottom >= window.innerHeight * .92;
    if (!active) return { active: false, targets: [] };

    const step = clamp(Number.parseInt(stage.dataset.step || '0', 10) || 0, 0, 3);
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
    const codeWindow = document.querySelector('.window-code');
    const uiWindow = document.querySelector('.window-ui');
    const phases = [
      [title, nodes[0], stageHead, readout],
      [title, nodes[1], stageHead, readout],
      [title, nodes[2], codeWindow, stageHead],
      [title, nodes[3], uiWindow, stageFoot]
    ];

    const targets = unique(phases[step]).filter((node) => {
      const rect = node.getBoundingClientRect();
      return rect.width > 2 && rect.height > 2 && rect.bottom > 0 && rect.top < window.innerHeight;
    });
    return { active: true, targets };
  }

  function getVisibleBuildTargets() {
    const candidates = buildItems.filter((node) => {
      if (!node || !node.isConnected || !node.classList.contains('is-building')) return false;
      const rect = node.getBoundingClientRect();
      return rect.width > 2 && rect.height > 2 && rect.bottom > 0 && rect.top < window.innerHeight;
    });
    if (!candidates.length) return [];

    // When several sections enter the viewport together, stay with the section
    // whose active element is most visible and closest to the visual centre.
    const scored = candidates.map((node) => {
      const rect = node.getBoundingClientRect();
      const visibleHeight = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0));
      const visibleWidth = Math.max(0, Math.min(rect.right, window.innerWidth) - Math.max(rect.left, 0));
      const visibleRatio = (visibleHeight * visibleWidth) / Math.max(1, rect.width * rect.height);
      const centreDistance = Math.abs((rect.top + rect.height / 2) - window.innerHeight * .52) / Math.max(1, window.innerHeight);
      return { node, section: node.closest('section'), score: visibleRatio - centreDistance * .18, top: rect.top };
    }).sort((a, b) => b.score - a.score);

    const primarySection = scored[0].section;
    return scored
      .filter((entry) => entry.section === primarySection)
      .sort((a, b) => a.top - b.top)
      .slice(0, agents.length)
      .map((entry) => entry.node);
  }

  function getSafePoint(rect, slot, slotCount) {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const fraction = (slot + 1) / (slotCount + 1);
    const topRoom = rect.top >= 44;

    // Prefer the clear strip directly above the selected element. Several
    // collaborators spread across that strip instead of sitting on the copy.
    if (topRoom) {
      const x = clamp(rect.left + rect.width * fraction - 8, 8, width - 28);
      return { x, y: rect.top - 25, side: 'top' };
    }

    // When there is no top margin, use only a genuine outside gutter. Do not
    // place a cursor below a heading where it could cover the next paragraph.
    const rightRoom = width - rect.right >= 108;
    const leftRoom = rect.left >= 108;
    const vertical = clamp(rect.top + rect.height * fraction - 10, 8, height - 30);
    if (rightRoom) return { x: rect.right + 6, y: vertical, side: 'right' };
    if (leftRoom) return { x: rect.left - 23, y: vertical, side: 'left' };
    return null;
  }

  function safeForSide(point, side, rect) {
    if (!point) return false;
    if (side === 'top') return point.y + 21 <= rect.top - 2;
    if (side === 'bottom') return point.y >= rect.bottom + 2;
    if (side === 'right') return point.x >= rect.right + 2;
    if (side === 'left') return point.x + 18 <= rect.left - 2;
    return false;
  }

  function smoothValue(current, target, alpha) {
    return current + (target - current) * alpha;
  }

  function hideAll() {
    instances.forEach((instance) => {
      instance.selection.classList.remove('is-visible');
      instance.pointer.classList.remove('is-visible', 'label-below', 'label-left');
      instance.currentBox = null;
      instance.currentPoint = null;
      instance.lastBoxTarget = null;
      instance.lastPointTarget = null;
      instance.targetNode = null;
    });
    layer.classList.remove('is-active');
  }

  function render(timestamp) {
    rafId = 0;
    const delta = lastFrame ? Math.min(48, timestamp - lastFrame) : 16.7;
    lastFrame = timestamp;
    // Time-based easing is stable across high/low refresh-rate displays.
    const alpha = 1 - Math.exp(-delta / 82);

    const process = getProcessTargets();
    processIsActive = process.active;
    const targets = process.targets.length ? process.targets : getVisibleBuildTargets();
    const hasActiveBuild = buildItems.some((node) => node && node.isConnected && node.classList.contains('is-building'));

    if (!targets.length) {
      hideAll();
      if (processIsActive || hasActiveBuild) rafId = requestAnimationFrame(render);
      else lastFrame = 0;
      return;
    }

    layer.classList.add('is-active');
    const targetCount = Math.min(targets.length, instances.length);
    const slotCounts = Array.from({ length: targets.length }, (_, targetIndex) =>
      instances.reduce((count, _instance, agentIndex) => count + (agentIndex % targets.length === targetIndex ? 1 : 0), 0)
    );
    const slotOffsets = Array(targets.length).fill(0);

    instances.forEach((instance, index) => {
      const targetIndex = index % targets.length;
      const targetSlot = slotOffsets[targetIndex]++;
      const target = targets[targetIndex];
      const targetChanged = instance.targetNode !== target;
      const rect = target.getBoundingClientRect();
      if (targetChanged) {
        instance.targetNode = target;
        instance.lastBoxTarget = null;
        instance.lastPointTarget = null;
      }
      if (rect.width < 2 || rect.height < 2 || rect.bottom < 0 || rect.top > window.innerHeight) {
        instance.selection.classList.remove('is-visible');
        instance.pointer.classList.remove('is-visible');
        instance.currentPoint = null;
        instance.lastPointTarget = null;
        return;
      }

      // One selection frame per unique target; extra collaborators share the
      // target perimeter without stacking four identical rectangles.
      if (index < targetCount) {
        const desiredBox = {
          x: clamp(rect.left - 4, 2, window.innerWidth - 8),
          y: clamp(rect.top - 4, 2, window.innerHeight - 8),
          width: clamp(rect.width + 8, 12, window.innerWidth - clamp(rect.left - 4, 2, window.innerWidth - 8) - 2),
          height: clamp(rect.height + 8, 12, window.innerHeight - clamp(rect.top - 4, 2, window.innerHeight - 8) - 2)
        };
        if (!instance.currentBox || targetChanged) instance.currentBox = { ...desiredBox };
        else {
          // Carry the current frame with the element's actual movement on
          // scroll, then ease only the remaining size/position difference.
          if (instance.lastBoxTarget) {
            instance.currentBox.x += desiredBox.x - instance.lastBoxTarget.x;
            instance.currentBox.y += desiredBox.y - instance.lastBoxTarget.y;
          }
          const boxDistance = Math.hypot(instance.currentBox.x - desiredBox.x, instance.currentBox.y - desiredBox.y);
          if (boxDistance > 180) instance.currentBox = { ...desiredBox };
          else {
            instance.currentBox.x = smoothValue(instance.currentBox.x, desiredBox.x, alpha);
            instance.currentBox.y = smoothValue(instance.currentBox.y, desiredBox.y, alpha);
            instance.currentBox.width = smoothValue(instance.currentBox.width, desiredBox.width, alpha);
            instance.currentBox.height = smoothValue(instance.currentBox.height, desiredBox.height, alpha);
          }
        }
        instance.lastBoxTarget = { ...desiredBox };
        const box = instance.currentBox;
        instance.selection.style.width = `${box.width.toFixed(1)}px`;
        instance.selection.style.height = `${box.height.toFixed(1)}px`;
        instance.selection.style.transform = `translate3d(${box.x.toFixed(1)}px, ${box.y.toFixed(1)}px, 0)`;
        instance.selection.classList.add('is-visible');
      } else {
        instance.selection.classList.remove('is-visible');
      }

      const desiredPoint = getSafePoint(rect, targetSlot, slotCounts[targetIndex]);
      if (!desiredPoint) {
        instance.pointer.classList.remove('is-visible');
        instance.currentPoint = null;
        instance.lastPointTarget = null;
        return;
      }

      const sideChanged = instance.side !== desiredPoint.side;
      if (!instance.currentPoint || targetChanged || sideChanged) {
        instance.currentPoint = { x: desiredPoint.x, y: desiredPoint.y };
      } else {
        // Match the selected element's scroll displacement first. This keeps
        // the cursor safely outside the text while still smoothing its motion.
        if (instance.lastPointTarget) {
          instance.currentPoint.x += desiredPoint.x - instance.lastPointTarget.x;
          instance.currentPoint.y += desiredPoint.y - instance.lastPointTarget.y;
        }
        instance.currentPoint.x = smoothValue(instance.currentPoint.x, desiredPoint.x, alpha);
        instance.currentPoint.y = smoothValue(instance.currentPoint.y, desiredPoint.y, alpha);
        if (!safeForSide(instance.currentPoint, desiredPoint.side, rect)) {
          instance.currentPoint.x = desiredPoint.x;
          instance.currentPoint.y = desiredPoint.y;
        }
      }
      instance.lastPointTarget = { x: desiredPoint.x, y: desiredPoint.y };
      instance.side = desiredPoint.side;
      instance.pointer.classList.toggle('label-below', desiredPoint.side === 'bottom');
      const labelOnLeft = desiredPoint.side === 'left' || (desiredPoint.side === 'top' && desiredPoint.x > window.innerWidth - 105);
      instance.pointer.classList.toggle('label-left', labelOnLeft);
      instance.pointer.style.transform = `translate3d(${instance.currentPoint.x.toFixed(1)}px, ${instance.currentPoint.y.toFixed(1)}px, 0)`;
      instance.pointer.classList.add('is-visible');
    });

    const shouldContinue = processIsActive || hasActiveBuild;
    if (shouldContinue) rafId = requestAnimationFrame(render);
    else lastFrame = 0;
  }

  function scheduleRender() {
    if (!rafId) rafId = requestAnimationFrame(render);
  }

  document.addEventListener('portfolio:build-update', (event) => {
    buildItems = (event.detail && Array.isArray(event.detail.active)) ? event.detail.active : [];
    scheduleRender();
  });
  window.addEventListener('scroll', scheduleRender, { passive: true });
  window.addEventListener('resize', scheduleRender, { passive: true });
  window.addEventListener('hashchange', () => window.setTimeout(scheduleRender, 80));

  window.__portfolioCollabCursors = { ready: true, cursorCount: instances.length, mode: 'smooth-safe-edge' };
  scheduleRender();
})();
