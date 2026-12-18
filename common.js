// Theme toggle, the 3D avatar and its reactions.
const root = document.documentElement;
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

function swapTheme() {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('theme', root.dataset.theme);
  showTheme();
}
toggle.addEventListener('click', () => {
  // cross-fade a snapshot of the page, not per-element colour transitions: in Safari nested text
  // chases its parent's fading colour, lags behind and then snaps. No support: instant switch.
  if (!calm && document.startViewTransition) document.startViewTransition(swapTheme);
  else swapTheme();
  avatar?.hop();
});

function wire() {
  // touch screens: he looks wherever you tap; a tap on something that makes him jump is looked at on click,
  // once the jump has started, so the head turns during it
  let tap = null;
  addEventListener('pointerdown', (e) => {
    tap = e.pointerType !== 'mouse' && e.target.closest('[data-avatar], [data-poke], [data-theme-toggle]') ? e : null;
    if (!tap) avatar.lookAt(e.clientX, e.clientY);
  }, { passive: true });
  addEventListener('click', () => { if (tap) avatar.lookAt(tap.clientX, tap.clientY); tap = null; }); // runs after the hop handlers
  document.querySelector('[data-poke]')?.addEventListener('click', () => avatar.hop(true, true));
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') avatar.lookAt(e.clientX, e.clientY); }, { passive: true }); // a finger wobbling mid-tap would look early
  // keyboard users: the figure looks at whatever has focus
  document.addEventListener('focusin', (e) => {
    if (!e.target.matches(':focus-visible')) return; // a tap or click focuses too; the pointer handlers cover those
    const r = e.target.getBoundingClientRect();
    avatar.lookAt(r.left + r.width / 2, r.top + r.height / 2);
  });
  document.querySelectorAll('[data-wave]').forEach((n) => {
    n.addEventListener('pointerenter', () => avatar.wave());
    n.addEventListener('focus', () => avatar.wave());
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
