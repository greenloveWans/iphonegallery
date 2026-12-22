(function () {
  const KEY = 'wan_view_mode_v1';
  const MODES = [
    { id: 'grid', label: 'GRID' },
    { id: 'masonry', label: 'MASONRY' },
    { id: 'film', label: 'FILM ROLL' },
    { id: 'deck', label: '3D DECK' },
    { id: 'timeline', label: 'TIMELINE' },
    { id: 'archive', label: 'ARCHIVE' }
  ];

  function updateDeckFocus() {
    const grid = document.getElementById('grid');
    if (!grid) return;
    const items = [...grid.children];
    items.forEach(el => el.classList.remove('is-focus'));

    if (document.documentElement.getAttribute('data-view') !== 'deck' || !items.length) return;
    const center = grid.scrollLeft + grid.clientWidth / 2;
    let best = items[0];
    let bestDist = Infinity;

    items.forEach(el => {
      const elCenter = el.offsetLeft + el.offsetWidth / 2;
      const dist = Math.abs(center - elCenter);
      if (dist < bestDist) {
        bestDist = dist;
        best = el;
      }
    });
    best.classList.add('is-focus');
  }

  function applyMode(mode) {
    const valid = MODES.some(m => m.id === mode) ? mode : 'grid';
    document.documentElement.setAttribute('data-view', valid);
    try { localStorage.setItem(KEY, valid); } catch (e) {}

    document.querySelectorAll('.vmb').forEach(btn => {
      btn.classList.toggle('on', btn.dataset.v === valid);
    });
    requestAnimationFrame(updateDeckFocus);
  }

  function injectBar() {
    const hd = document.querySelector('#all .allhead .hd');
    if (!hd || document.getElementById('viewTabs')) return;

    const wrap = document.createElement('div');
    wrap.className = 'tabs vm';
    wrap.id = 'viewTabs';

    MODES.forEach(m => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vmb';
      btn.dataset.v = m.id;
      btn.textContent = m.label;
      btn.addEventListener('click', () => applyMode(m.id));
      wrap.appendChild(btn);
    });

    hd.appendChild(wrap);

    const grid = document.getElementById('grid');
    if (grid && !grid.dataset.vmBound) {
      grid.dataset.vmBound = '1';
      grid.addEventListener('scroll', () => requestAnimationFrame(updateDeckFocus), { passive: true });
    }
  }

  function init() {
    injectBar();
    let saved = 'grid';
    try { saved = localStorage.getItem(KEY) || 'grid'; } catch (e) {}
    applyMode(saved);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
