// ===== Portfolio Category Filter =====
(() => {
  'use strict';
  const { qs, qsa } = Utils;

  const filterContainer = qs('.portfolio-filter');
  let portfolioItems = qsa('.portfolio-item');

  function updateVisibleItems(filter) {
    const f = filter || 'all';
    portfolioItems.forEach((item) => {
      const cat = item.getAttribute('data-category');
      const shouldShow = f === 'all' || f === cat;
      item.classList.toggle('show', shouldShow);
      item.classList.toggle('hide', !shouldShow);
    });
  }

  // default state
  updateVisibleItems('all');

  // Listen for dynamic portfolio rendering completion
  document.addEventListener('portfolioRendered', () => {
    portfolioItems = qsa('.portfolio-item');
    portfolioItems.forEach((item) => {
      const clickable = qs('.portfolio-item-inner', item) || item;
      clickable.setAttribute('tabindex', '0');
    });
    updateVisibleItems('all');
  });

  if (filterContainer) {
    filterContainer.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-filter]');
      if (!btn) return;
      qsa('button[data-filter]', filterContainer).forEach((b) => {
        b.classList.remove('active');
        b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
      updateVisibleItems(btn.getAttribute('data-filter'));
    });
  }
})();
