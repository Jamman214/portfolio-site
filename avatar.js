import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

const S = 64; // skin texture size (64x64 layout, classic 4px arms)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Box with per-face UVs from the skin layout: (u,v) = top-left of the part's net, size w,h,d in px.
function box(mat, [u, v], [w, h, d], inflate = 0) {
  const g = new THREE.BoxGeometry(w + inflate * 2, h + inflate * 2, d + inflate * 2);
  const r = (x, y, fw, fh) => [x / S, 1 - y / S, (x + fw) / S, 1 - (y + fh) / S];
  // BoxGeometry face order: +x (char's left), -x (char's right), top, bottom, front, back
  const faces = [
    r(u + d + w, v + d, d, h), r(u, v + d, d, h),
    r(u + d, v, w, d), r(u + d + w, v, w, d),
    r(u + d, v + d, w, h), r(u + 2 * d + w, v + d, w, h),
  ];
  const uv = g.attributes.uv;
  faces.forEach(([u0, v0, u1, v1], f) => {
    uv.setXY(f * 4, u0, v0); uv.setXY(f * 4 + 1, u1, v0);
    uv.setXY(f * 4 + 2, u0, v1); uv.setXY(f * 4 + 3, u1, v1);
  });
  return new THREE.Mesh(g, mat);
}

export function mountAvatar(el, src) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  el.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 500);
  // aimed a little high: headroom for a spin-jump while looking down (the back of the head tips up)
  camera.position.set(0, 5, 88);
  camera.lookAt(0, 2, 0);
  scene.add(new THREE.AmbientLight(0xffffff, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(25, 40, 50);
  scene.add(sun);

  const tex = new THREE.TextureLoader().load(src);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  const base = new THREE.MeshLambertMaterial({ map: tex });
  const over = new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.1 });

  const fig = new THREE.Group();
  fig.position.y = -16;
  const root = new THREE.Group();
  root.add(fig);
  scene.add(root);

  const part = (pivot, offset, uvBase, uvOver, size, inflate) => {
    const g = new THREE.Group();
    g.position.set(...pivot);
    for (const m of [box(base, uvBase, size), box(over, uvOver, size, inflate)]) {
      m.position.set(...offset);
      g.add(m);
    }
    fig.add(g);
    return g;
  };
  const head = part([0, 24, 0], [0, 4, 0], [0, 0], [32, 0], [8, 8, 8], 0.5);
  part([0, 18, 0], [0, 0, 0], [16, 16], [16, 32], [8, 12, 4], 0.25);
  const rArm = part([-6, 22, 0], [0, -4, 0], [40, 16], [40, 32], [4, 12, 4], 0.25);
  const lArm = part([6, 22, 0], [0, -4, 0], [32, 48], [48, 48], [4, 12, 4], 0.25);
  const rLeg = part([-2, 12, 0], [0, -6, 0], [0, 16], [0, 32], [4, 12, 4], 0.25);
  const lLeg = part([2, 12, 0], [0, -6, 0], [16, 48], [0, 48], [4, 12, 4], 0.25);

  let yaw = -0.4, pitch = 0, lastInput = -1e9; // targets, start in a 3/4 view
  let hopAt = -1, spin = false, waveAt = -1, from = null; // from: head and body angles at take-off
  const clock = new THREE.Clock();
  const clamp = (x, a) => Math.max(-a, Math.min(a, x));
  const ease = (p) => p * p * (3 - 2 * p);

  function resize() {
    const { width, height } = el.getBoundingClientRect();
    renderer.setSize(width, height, false);
    camera.aspect = width / height || 1;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(el);

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(el);

  function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    // nobody pointing at anything (e.g. touch screens): glance around slowly
    if (!calm && t - lastInput > 5) { yaw = Math.sin(t * 0.35) * 0.7; pitch = Math.sin(t * 0.23) * 0.15; }
    const k = Math.min(1, dt * 7);
    let y = 0, tuck = 0, spinning = false, spinP = 0, headP = 0;
    if (hopAt >= 0) {
      const p = (t - hopAt) / (spin ? 0.65 : 0.55); // the click spin gets a little longer than a plain hop
      if (p >= 1) { hopAt = -1; if (spin) root.rotation.y -= Math.PI * 2; spin = false; }
      else {
        y = 4 * p * (1 - p) * (spin ? 6 : 5); // parabola, so it falls like it has weight
        tuck = Math.sin(Math.PI * p) * 0.5;
        if (spin) {
          spinning = true;
          spinP = ease(p);
          headP = ease(Math.max(0, (p - 0.3) / 0.7)); // head rides along with the body, then eases round to the target from 30% to landing
        }
      }
    }
    if (spinning) {
      // from the take-off angles to the target across the whole spin; the body's turn rides the spin's curve
      // so it never runs backwards against it
      head.rotation.y = from.hy + (yaw * 0.65 - from.hy) * headP;
      head.rotation.x = from.hx + (pitch - from.hx) * headP;
      root.rotation.y = from.ry + (yaw * 0.35 - from.ry + Math.PI * 2) * spinP;
    } else {
      head.rotation.y += (yaw * 0.65 - head.rotation.y) * k;
      head.rotation.x += (pitch - head.rotation.x) * k;
      root.rotation.y += (yaw * 0.35 - root.rotation.y) * k;
    }
    root.position.y = y;

    const sway = calm ? 0 : Math.sin(t * 1.6) * 0.05;
    lArm.rotation.z = 0.06 + sway + tuck * 0.6;
    rArm.rotation.z = -0.06 - sway - tuck * 0.6;
    rArm.rotation.x = 0;
    if (waveAt >= 0) {
      const p = (t - waveAt) / 1.6;
      if (p >= 1) waveAt = -1;
      else {
        const lift = Math.sin(Math.min(p, 1 - p, 0.2) / 0.2 * Math.PI / 2); // up, hold, down
        rArm.rotation.z = -0.06 - lift * (2.5 + Math.sin(t * 14) * 0.3);
      }
    }
    rLeg.rotation.x = tuck;
    lLeg.rotation.x = -tuck;
    renderer.render(scene, camera);
  }
  resize();
  frame();

  el.addEventListener('click', () => api.hop(true, true));

  const api = {
    // point the head at a screen position (client coords)
    lookAt(x, y) {
      const r = el.getBoundingClientRect();
      yaw = clamp(((x - (r.left + r.width / 2)) / innerWidth) * 2.4, 1.1);
      pitch = clamp(((y - (r.top + r.height * 0.3)) / innerHeight) * 1.6, 0.55);
      lastInput = clock.elapsedTime;
    },
    // asked = the visitor tapped for it, so it plays even with reduced motion (just without the spin)
    hop(withSpin = false, asked = false) {
      if ((calm && !asked) || hopAt >= 0) return;
      hopAt = clock.elapsedTime;
      from = { hy: head.rotation.y, hx: head.rotation.x, ry: root.rotation.y };
      spin = withSpin && !calm;
    },
    wave() { if (!calm && waveAt < 0) waveAt = clock.elapsedTime; },
  };
  return api;
}
