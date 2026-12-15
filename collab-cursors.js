/* Collaborative cursors are coupled to live scroll-build activity (not a timed overlay). */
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

    const label = document.createElement('span');
    label.className = 'collab-pointer-label';
    const name = document.createElement('span');
    name.textContent = agent.name;
    const role = document.createElement('small');
    role.textContent = agent.role;
    label.append(name, role);
    pointer.appendChild(label);
    layer.appendChild(pointer);

    return { selection, pointer, agent };
  });

  let activeItems = [];
  let frameId = 0;
  let running = false;

  const offsets = [
    { x: .14, y: .24 }, { x: .83, y: .28 },
    { x: .23, y: .79 }, { x: .79, y: .72 }
  ];

  function hideInstances() {
    instances.forEach(({ selection, pointer }) => {
      selection.classList.remove('is-visible');
      pointer.classList.remove('is-visible');
    });
    layer.classList.remove('is-active');
  }

  function render() {
    const usable = activeItems.filter((item) => item && item.isConnected && item.classList.contains('is-building'));
    activeItems = usable;
    if (!usable.length) {
      hideInstances();
      running = false;
      frameId = 0;
      return;
    }

    layer.classList.add('is-active');
    instances.forEach((instance, index) => {
      const target = usable[index % usable.length];
      if (!target) return;
      const rect = target.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) {
        instance.selection.classList.remove('is-visible');
        instance.pointer.classList.remove('is-visible');
        return;
      }

      const offset = offsets[index];
      const pad = 4;
      const left = Math.max(3, rect.left - pad);
      const top = Math.max(3, rect.top - pad);
      const width = Math.max(12, Math.min(rect.width + pad * 2, window.innerWidth - left - 3));
      const height = Math.max(12, Math.min(rect.height + pad * 2, window.innerHeight - top - 3));
      instance.selection.style.left = `${left}px`;
      instance.selection.style.top = `${top}px`;
      instance.selection.style.width = `${width}px`;
      instance.selection.style.height = `${height}px`;

      // Each collaborator traces a different part of the element while it is being revealed.
      const x = Math.min(window.innerWidth - 24, Math.max(8, rect.left + rect.width * offset.x));
      const y = Math.min(window.innerHeight - 30, Math.max(8, rect.top + rect.height * offset.y));
      instance.pointer.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      instance.selection.classList.add('is-visible');
      instance.pointer.classList.add('is-visible');
    });

    frameId = window.requestAnimationFrame(render);
  }

  document.addEventListener('portfolio:build-update', (event) => {
    activeItems = (event.detail && Array.isArray(event.detail.active)) ? event.detail.active : [];
    if (activeItems.length && !running) {
      running = true;
      if (!frameId) frameId = window.requestAnimationFrame(render);
    } else if (!activeItems.length && frameId) {
      // Let the render loop perform the short fade-out and stop itself.
    }
  });

  window.addEventListener('resize', () => {
    if (activeItems.length && !running) {
      running = true;
      frameId = window.requestAnimationFrame(render);
    }
  }, { passive: true });
})();
