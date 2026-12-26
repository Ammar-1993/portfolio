// =====================================================
// Shared DOM & Layout Utilities (js/src/00-utils.js)
// =====================================================

const Utils = {
  qs: (sel, scope = document) => scope.querySelector(sel),
  qsa: (sel, scope = document) => Array.from(scope.querySelectorAll(sel)),
  on: (target, type, callback, options) => {
    if (!target) return;
    target.addEventListener(type, callback, options);
  },
  getHeaderOffset: () => {
    const nav = document.querySelector('.navbar');
    return nav ? nav.getBoundingClientRect().height : 60;
  }
};
