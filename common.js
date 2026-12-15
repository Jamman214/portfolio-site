// Theme toggle, the 3D avatar and its reactions, and the card tilt.
const root = document.documentElement;

// Always open on the intro: forget a leftover #section in the address and the browser's
// remembered scroll position. 'instant' skips the page's smooth scrolling.
history.scrollRestoration = 'manual';
if (location.hash) {
  history.replaceState(null, '', location.pathname + location.search);
  scrollTo({ top: 0, behavior: 'instant' });
}
const toggle = document.querySelector('[data-theme-toggle]');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function showTheme() {
  const t = root.dataset.theme;
  toggle.setAttribute('aria-pressed', String(t === 'dark'));
  document.querySelectorAll('[data-theme-label]').forEach((n) => (n.textContent = t));
}
showTheme();

let avatar = null;
const host = document.querySelector('[data-avatar]');
// loaded lazily so a CDN or WebGL failure never breaks the rest of the page
if (host) {
  import('./avatar.js')
    .then(({ mountAvatar }) => { avatar = mountAvatar(host, 'skin.png'); wire(); })
    .catch((e) => { host.hidden = true; console.warn('avatar disabled:', e); });
}

let fadeTimer = 0;
toggle.addEventListener('click', () => {
  if (!calm) {
    root.classList.add('theme-fade');
    clearTimeout(fadeTimer);
    fadeTimer = setTimeout(() => root.classList.remove('theme-fade'), 500);
  }
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('theme', root.dataset.theme);
  showTheme();
  avatar?.hop();
});

function wire() {
  // touch screens: he looks wherever you tap
  addEventListener('pointerdown', (e) => avatar.lookAt(e.clientX, e.clientY), { passive: true });
  document.querySelector('[data-poke]')?.addEventListener('click', () => avatar.hop(true, true));
  addEventListener('pointermove', (e) => avatar.lookAt(e.clientX, e.clientY), { passive: true });
  // keyboard users: the figure looks at whatever has focus
  document.addEventListener('focusin', (e) => {
    const r = e.target.getBoundingClientRect();
    avatar.lookAt(r.left + r.width / 2, r.top + r.height / 2);
  });
  document.querySelectorAll('[data-wave]').forEach((n) => {
    n.addEventListener('pointerenter', () => avatar.wave());
    n.addEventListener('focus', () => avatar.wave());
  });
}

// Cards lean toward the pointer; each page decides how --rx/--ry are used in CSS.
if (!calm) {
  document.querySelectorAll('[data-tilt]').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 10}deg`);
      card.style.setProperty('--rx', `${((e.clientY - r.top) / r.height - 0.5) * -10}deg`);
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  });
}

// On touch screens the prompt takes two taps: the first reveals ~/personal, a second within
// 1s follows the link, otherwise the path fades away again. Mouse and keyboard work as normal.
const home = document.querySelector('.home');
let lastPointer = 'mouse', disarm = 0;
home?.addEventListener('pointerdown', (e) => { lastPointer = e.pointerType; });
home?.addEventListener('click', (e) => {
  const touch = lastPointer === 'touch' || matchMedia('(hover: none)').matches; // some browsers misreport taps
  if (!touch || home.classList.contains('armed')) return;
  e.preventDefault();
  home.classList.add('armed');
  clearTimeout(disarm);
  disarm = setTimeout(() => home.classList.remove('armed'), 1000);
});
