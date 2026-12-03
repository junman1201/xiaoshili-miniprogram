const tabs = ['pages/index/index', 'pages/services/index', 'pages/member/index', 'pages/my/index'];
let installed = false;
let direction = 'forward';

export function takeMotionDirection() {
  const value = direction;
  direction = 'forward';
  return value;
}

export function installMotion() {
  if (installed) return;
  installed = true;
  for (const method of ['navigateTo', 'navigateBack', 'switchTab', 'redirectTo', 'reLaunch']) {
    uni.addInterceptor(method, {
      invoke(options = {}) {
        direction = method === 'navigateBack' ? 'back' : 'forward';
        if (method === 'switchTab') {
          const pages = getCurrentPages();
          const from = tabs.indexOf(pages[pages.length - 1]?.route);
          const to = tabs.indexOf((options.url || '').replace(/^\//, '').split('?')[0]);
          if (from >= 0 && to >= 0) direction = to < from ? 'back' : 'forward';
        }
        // #ifdef H5
        if (!options.url?.includes('/admin/')) navigationAccent();
        // #endif
      },
      fail() { direction = 'forward'; },
    });
  }
  // #ifdef H5
  installTapFeedback();
  // #endif
}

// All browser-only effects are removed from the WeChat bundle at compile time.
// #ifdef H5
const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let accentTimer;
function navigationAccent() {
  if (prefersReducedMotion()) return;
  document.querySelector('.motion-route-accent')?.remove();
  clearTimeout(accentTimer);
  const line = document.createElement('div');
  line.className = 'motion-route-accent';
  line.setAttribute('aria-hidden', 'true');
  document.body.appendChild(line);
  accentTimer = setTimeout(() => line.remove(), 600);
}
function installTapFeedback() {
  const ring = (event) => {
    if (prefersReducedMotion() || (event.button !== undefined && event.button !== 0)) return;
    const target = event.target?.closest?.('button,uni-button,.service-card,.uni-tabbar__item');
    if (!target || (!target.closest('.motion-page') && !target.closest('uni-tabbar'))) return;
    if (target.hasAttribute('disabled') || target.getAttribute('aria-disabled') === 'true') return;
    const bounds = target.getBoundingClientRect();
    const halo = document.createElement('span');
    halo.className = 'motion-touch-ring';
    halo.setAttribute('aria-hidden', 'true');
    halo.style.left = `${event.clientX ?? bounds.left + bounds.width / 2}px`;
    halo.style.top = `${event.clientY ?? bounds.top + bounds.height / 2}px`;
    const active = document.querySelectorAll('.motion-touch-ring');
    if (active.length >= 6) active[0].remove();
    document.body.appendChild(halo);
    setTimeout(() => halo.remove(), 650);
  };
  document.addEventListener('pointerdown', ring, { passive: true });
  document.addEventListener('keydown', (event) => {
    if (event.repeat || !['Enter', ' '].includes(event.key)) return;
    ring({ target: event.target });
  });
}

export function observeReveals(root) {
  if (!root?.querySelectorAll || typeof IntersectionObserver === 'undefined') return () => {};
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (preference.matches) return () => {};
  const selector = '.series-row,.product-story,.activity-card,.service-card,.store-option,.activity-contact,.store-editorial';
  const seen = new WeakSet();
  const pending = new Set();
  let active = true;
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.remove('motion-reveal-wait');
      entry.target.classList.add('motion-reveal-in');
      observer.unobserve(entry.target);
      pending.delete(entry.target);
    }
  }, { threshold: 0.04, rootMargin: '0px 0px -20px 0px' });
  function scan() {
    if (!active) return;
    for (const element of pending) {
      if (!root.contains(element)) { observer.unobserve(element); pending.delete(element); }
    }
    for (const element of root.querySelectorAll(selector)) {
      if (seen.has(element)) continue;
      seen.add(element);
      if (element.getBoundingClientRect().top < window.innerHeight - 20) {
        element.classList.add('motion-reveal-in');
      } else {
        element.classList.add('motion-reveal-wait');
        pending.add(element);
        observer.observe(element);
      }
    }
  }
  const mutation = new MutationObserver(scan);
  mutation.observe(root, { childList: true, subtree: true });
  function cleanup() {
    active = false;
    observer.disconnect();
    mutation.disconnect();
    pending.clear();
    root.querySelectorAll('.motion-reveal-wait,.motion-reveal-in').forEach(el => el.classList.remove('motion-reveal-wait', 'motion-reveal-in'));
    preference.removeEventListener?.('change', onPreference);
  }
  function onPreference(event) { if (event.matches) cleanup(); }
  preference.addEventListener?.('change', onPreference);
  scan();
  return cleanup;
}
// #endif
