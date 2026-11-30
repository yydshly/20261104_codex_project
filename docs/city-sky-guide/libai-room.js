import * as THREE from './vendor/three/three.module.js';
import { GLTFLoader } from './vendor/three/GLTFLoader.js';
import { RoundedBoxGeometry } from './vendor/three/RoundedBoxGeometry.js';
import { libaiMoment, libaiDuration } from './libai-experience.js';

const asset = new URL('./assets/stories/libai/', import.meta.url);
const clamp = THREE.MathUtils.clamp;
const smooth = (t) => { const f = clamp(t, 0, 1); return f * f * (3 - 2 * f); };
const mix = THREE.MathUtils.lerp;
const v = (a) => new THREE.Vector3(...a);

// This is a navigable room, not a background photograph. All surfaces, the
// human mesh, window occlusion and moon shadows are rendered in WebGL.
export function createLibaiRoom(host, { onInteract, onError } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'mf-libai-webgl'; canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', '可拖动环视的月夜客舍。方向键转动，加减键缩放，Home回到旁白镜头。');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;outline-offset:-5px;z-index:1';
  host.append(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.13;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#101d2e');
  scene.fog = new THREE.FogExp2('#142033', .025);
  const camera = new THREE.PerspectiveCamera(53, 1, .03, 100);
  const room = new THREE.Group(); scene.add(room);
  const loader = new THREE.TextureLoader();
  const textures = [];
  const texture = async (name, repeat = [1, 1]) => {
    const map = await loader.loadAsync(new URL('materials/' + name, asset).href);
    map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(...repeat); map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    textures.push(map); return map;
  };
  let disposed = false, visible = false, manual = false, playing = false, progress = 0;
  let frame = 0, lastTick = 0, lastTime = 0, width = 0, height = 0;
  let traveler, head, torso, headRest, torsoRest, cloth, moon, moonLight, lamp;
  const posePosition = v([2.5, 1.7, 3.4]), poseTarget = v([-.05, 1.13, -.9]);
  const currentPosition = posePosition.clone(), currentTarget = poseTarget.clone();
  let manualYaw = 0, manualPitch = 0, manualDistance = 1, exploreProgress = 0;
  let returnBlend = 0, initialized = false, viewOverride;
  const listeners = [], pointers = new Map();
  const bind = (target, type, handler, options) => { target.addEventListener(type, handler, options); listeners.push([target, type, handler, options]); };
  const material = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .88, ...extra });
  const box = (size, position, mat, radius = .012, parent = room) => {
    const mesh = new THREE.Mesh(radius ? new RoundedBoxGeometry(...size, 2, Math.min(radius, ...size.map(n => n / 3))) : new THREE.BoxGeometry(...size), mat);
    mesh.position.set(...position); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };
  const cylinder = (top, bottom, length, position, mat, parent = room) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, length, 32), mat);
    mesh.position.set(...position); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };

  function softCloth(geometry, mat, position) {
    const mesh = new THREE.Mesh(geometry, mat); mesh.position.set(...position);
    mesh.castShadow = mesh.receiveShadow = true; room.add(mesh); return mesh;
  }
  function makeRoom(woodMap, linenMap, moonMap) {
    const wood = material('#968374', { map: woodMap, bumpMap: woodMap, bumpScale: .025 });
    const beams = wood.clone(); beams.color.set('#5f4d3f');
    const plaster = material('#50443b', { map: woodMap, bumpMap: woodMap, bumpScale: .012, roughness: 1 });
    const linen = material('#7c7870', { map: linenMap, bumpMap: linenMap, bumpScale: .018, side: THREE.DoubleSide });
    const floor = box([6.6, .12, 7.8], [0, -.07, .9], wood);
    floor.name = 'TimberFloor';
    box([.18, 3.5, 7.7], [-3.28, 1.74, .9], plaster);
    box([.18, 3.5, 7.7], [3.28, 1.74, .9], plaster);
    box([6.6, .16, 7.7], [0, 3.55, .9], beams);
    // Four wall pieces leave a genuine open window. Moonlight and the view
    // pass through that opening; the lattice casts real shadows on the floor.
    const windowX = .65, windowZ = -2.65, bottom = 1.00, top = 3.05, left = -.85, right = 2.15;
    box([6.6, bottom, .18], [0, bottom / 2, windowZ], plaster);
    box([6.6, .48, .18], [0, 3.3, windowZ], plaster);
    box([2.40, top - bottom, .18], [-2.08, (top + bottom) / 2, windowZ], plaster);
    box([1.12, top - bottom, .18], [2.74, (top + bottom) / 2, windowZ], plaster);
    for (const x of [left, right]) box([.14, top - bottom + .25, .26], [x, (top + bottom) / 2, windowZ + .03], beams);
    for (const y of [bottom, top]) box([right - left + .25, .13, .3], [windowX, y, windowZ + .03], beams);
    box([3.35, .12, .46], [windowX, .96, windowZ + .12], wood);
    for (const x of [-.39, .19, 1.24, 1.77]) box([.035, 2, .045], [x, 2.03, windowZ], beams, .004);
    for (const y of [1.68, 2.4]) box([3, .035, .045], [windowX, y, windowZ], beams, .004);
    for (const x of [-3.1, -1.6, 2.9]) box([.14, 3.55, .20], [x, 1.76, windowZ + .16], beams);
    for (const z of [-2.4, .1, 2.5]) box([6.4, .23, .19], [0, 3.36, z], beams);
    // Bed, textile surfaces and pillow retain actual thickness from all views.
    box([1.7, .16, 2.7], [-1.17, .43, .65], beams, .03);
    for (const x of [-1.9, -.43]) for (const z of [-.50, 1.8]) box([.09, .43, .09], [x, .2, z], beams);
    box([1.63, .12, 2.60], [-1.17, .55, .65], linen, .05);
    box([.66, .16, .37], [-1.42, .65, 1.61], linen, .065).rotation.y = -.15;
    const blanket = new THREE.PlaneGeometry(1.74, 2.0, 42, 46);
    const points = blanket.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i), y = points.getY(i);
      const edge = Math.max(0, Math.abs(x) - .65);
      const fold = .025 * Math.sin(x * 29 + y * 8) + .014 * Math.cos(y * 24 - x * 5);
      points.setXYZ(i, x, fold - edge * 1.8, -y);
    }
    blanket.computeVertexNormals();
    softCloth(blanket, linen, [-1.18, .64, 1.05]);
    // A hanging fabric mesh has geometry folds, so dragging changes its
    // silhouette instead of rotating a picture of a curtain.
    const curtain = new THREE.PlaneGeometry(.72, 2.6, 30, 50), cp = curtain.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i), y = cp.getY(i);
      cp.setZ(i, Math.sin(x * 48) * .055 + Math.sin(y * 2 + x * 8) * .025);
    }
    curtain.computeVertexNormals();
    cloth = softCloth(curtain, material('#ada59b', { map: linenMap, bumpMap: linenMap, bumpScale: .012, side: THREE.DoubleSide, transparent: true, opacity: .88 }), [-.90, 1.95, -2.39]);
    box([.75, .10, .70], [-2.45, .83, -1.30], beams, .02);
    for (const x of [-2.73, -2.17]) for (const z of [-1.55, -1.05]) box([.055, .84, .055], [x, .41, z], beams);
    cylinder(.095, .12, .04, [-2.45, .91, -1.3], beams);
    cylinder(.013, .013, .36, [-2.45, 1.1, -1.3], beams);
    const shade = new THREE.Mesh(new THREE.SphereGeometry(.17, 32, 24), new THREE.MeshStandardMaterial({ color: '#b29c72', emissive: '#ffbf69', emissiveIntensity: .55, roughness: .94, map: linenMap }));
    shade.scale.set(.8, 1.32, .8); shade.position.set(-2.45, 1.18, -1.3); room.add(shade);
    lamp = new THREE.PointLight('#ffc482', 2.8, 6, 2); lamp.position.set(-2.38, 1.29, -1.15); room.add(lamp);
    // Modest exterior architecture gives the window parallax and a horizon.
    const exterior = material('#343c45', { map: woodMap, roughness: .94 });
    box([12, 1.8, 1], [0, .6, -7.8], plaster, .02);
    for (const [cx, z, sx] of [[-1.7, -7.7, 4], [3.6, -11.4, 3.7]]) {
      box([sx, 1.5, 2.5], [cx, 1.4, z], material('#4d535c'));
      const roof = new THREE.PlaneGeometry(sx + .5, 3.3, 22, 12), rp = roof.attributes.position;
      for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), y = rp.getY(i); rp.setXYZ(i, x, Math.abs(y) * -.44 + Math.abs(y) ** 2 * .07 + .025 * Math.cos(x * 38), y); }
      roof.computeVertexNormals(); const mesh = new THREE.Mesh(roof, exterior); mesh.position.set(cx, 2.75, z); mesh.castShadow = true; mesh.receiveShadow = true; room.add(mesh);
    }
    moon = new THREE.Mesh(new THREE.SphereGeometry(.29, 40, 24), new THREE.MeshBasicMaterial({ map: moonMap, color: '#d1d8e2' }));
    moon.position.set(5.05, 6.0, -32); moon.rotation.y = 1.8; scene.add(moon);
    const ambient = new THREE.HemisphereLight('#bacce3', '#7b5c43', .93); scene.add(ambient);
    moonLight = new THREE.DirectionalLight('#c5d9ff', 2.1); moonLight.position.set(2.5, 6, -10);
    moonLight.target.position.set(.3, 0, .8); room.add(moonLight, moonLight.target);
    moonLight.castShadow = true; moonLight.shadow.mapSize.set(2048, 2048);
    Object.assign(moonLight.shadow.camera, { left: -5, right: 5, top: 6, bottom: -4, near: .2, far: 25 });
    moonLight.shadow.normalBias = .014; moonLight.shadow.bias = -.00012; moonLight.shadow.radius = 2;
    const bounce = new THREE.PointLight('#9cbbdf', 1.5, 7, 2); bounce.position.set(.65, 1.2, -1.95); room.add(bounce);
    const rim = new THREE.DirectionalLight('#8498b1', .4); rim.position.set(2, 3, 4); room.add(rim);
  }

  const ready = Promise.all([
    texture('wood-source.png', [2, 2]), texture('linen-source.png', [3, 3]), texture('moon-surface.jpg'),
    new GLTFLoader().loadAsync(new URL('traveler.glb', asset).href),
  ]).then(([wood, linen, moonMap, gltf]) => {
    if (disposed) { gltf.scene.traverse((n) => { n.geometry?.dispose(); }); return; }
    makeRoom(wood, linen, moonMap);
    traveler = gltf.scene; traveler.name = 'Traveler'; traveler.position.set(-.72, 0, -.08);
    traveler.traverse((n) => {
      if (!n.isMesh) return;
      n.castShadow = n.receiveShadow = true;
      const mats = Array.isArray(n.material) ? n.material : [n.material];
      for (const mat of mats) {
        if (/linen|robe|cloth/i.test(mat.name)) { mat.map = linen; mat.bumpMap = linen; mat.bumpScale = .008; mat.roughness = .98; mat.needsUpdate = true; }
      }
    });
    head = traveler.getObjectByName('HeadPivot'); torso = traveler.getObjectByName('TorsoPivot');
    headRest = head?.quaternion.clone(); torsoRest = torso?.quaternion.clone();
    room.add(traveler); initialized = true; canvas.dataset.ready = 'true'; wake();
  }).catch((error) => { if (!disposed) { canvas.dataset.error = 'true'; onError?.(error); } throw error; });
  // Mark rejection handled even when a visitor leaves before using the scene.
  ready.catch(() => {});

  function autoPose() {
    const t = (manual ? exploreProgress : progress) * libaiDuration, moment = libaiMoment(t);
    const stages = [
      { t: 0, p: [.15, 1.62, 4.10], target: [-.10, 1.03, -.80], fov: 56, head: -.16 },
      { t: 3.14, p: [.12, 1.60, 3.98], target: [-.10, 1.03, -.95], fov: 56, head: -.16 },
      { t: 7.87, p: [.15, 1.64, 3.94], target: [-.05, 1.12, -1.03], fov: 56, head: -.16 },
      { t: 12.20, p: [.25, 1.68, 3.82], target: [.10, 1.42, -1.34], fov: 55, head: .32 },
      { t: 17.55, p: [.23, 1.65, 3.82], target: [.10, 1.40, -1.31], fov: 55, head: .32 },
      { t: 20.98, p: [.10, 1.70, 3.78], target: [-.12, .99, -.74], fov: 55, head: -.39 },
      { t: 28.12, p: [.12, 1.67, 3.76], target: [-.10, 1.00, -.85], fov: 55, head: -.39 },
      { t: 33.95, p: [.95, 1.93, -.85], target: [1.14, 2.28, -6], fov: 47, head: -.18 },
      { t: libaiDuration, p: [.8, 2.0, -2.0], target: [1.2, 2.5, -10], fov: 45, head: -.18 },
    ];
    const i = Math.max(0, stages.findLastIndex(s => s.t <= t));
    const a = stages[i], b = stages[Math.min(i + 1, stages.length - 1)];
    const f = smooth((t - a.t) / Math.max(.001, b.t - a.t));
    posePosition.copy(v(a.p)).lerp(v(b.p), f); poseTarget.copy(v(a.target)).lerp(v(b.target), f);
    let headAngle = mix(a.head, b.head, f);
    if (viewOverride === 'moon') { posePosition.set(.25, 1.68, 3.82); poseTarget.set(.1, 1.42, -1.34); headAngle = .32; }
    if (viewOverride === 'memory') { posePosition.set(.1, 1.70, 3.78); poseTarget.set(-.12, .99, -.74); headAngle = -.39; }
    if (head && headRest) { head.quaternion.copy(headRest); head.rotateX(headAngle); }
    if (torso && torsoRest) { torso.quaternion.copy(torsoRest); torso.rotateX(headAngle < 0 ? -headAngle * .05 : -.025); }
    canvas.dataset.beat = moment.beat; canvas.dataset.headPitch = headAngle.toFixed(3);
    camera.fov = mix(a.fov, b.fov, f);
    if (moonLight) moonLight.intensity = 1.0 + 1.45 * smooth(t / 3.2);
    returnBlend = smooth((t - 33.95) / 1.5);
  }
  function render(now) {
    frame = 0;
    if (disposed || !visible || document.hidden) return;
    frame = requestAnimationFrame(render);
    if (now - lastTick < 32) return;
    const dt = Math.min(.08, Math.max(.001, (now - (lastTime || now - 16)) / 1000)); lastTime = now; lastTick = now;
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h || !initialized) return;
    if (w !== width || h !== height) { width = w; height = h; renderer.setSize(w, h, false); camera.aspect = w / h; }
    autoPose();
    const target = poseTarget.clone(), position = posePosition.clone();
    if (manual) {
      const offset = position.clone().sub(target);
      const spherical = new THREE.Spherical().setFromVector3(offset);
      spherical.theta += manualYaw; spherical.phi = clamp(spherical.phi + manualPitch, .32, 2.25); spherical.radius *= manualDistance;
      position.copy(target).add(new THREE.Vector3().setFromSpherical(spherical));
      position.y = clamp(position.y, .34, 3.2); position.x = clamp(position.x, -2.85, 2.85); position.z = clamp(position.z, -2.25, 4.2);
    }
    const f = 1 - Math.exp(-dt * 5);
    currentPosition.lerp(position, f); currentTarget.lerp(target, f);
    camera.position.copy(currentPosition); camera.lookAt(currentTarget); camera.updateProjectionMatrix();
    if (cloth && playing) cloth.rotation.y = .012 * Math.sin(progress * libaiDuration * .65);
    canvas.style.opacity = String(1 - returnBlend);
    canvas.dataset.cameraX = currentPosition.x.toFixed(3); canvas.dataset.cameraY = currentPosition.y.toFixed(3); canvas.dataset.cameraZ = currentPosition.z.toFixed(3);
    canvas.dataset.manual = String(manual); canvas.dataset.renderMode = 'real-webgl-3d';
    renderer.render(scene, camera);
  }
  function wake() { if (!disposed && visible && !frame && !document.hidden) { lastTime = 0; frame = requestAnimationFrame(render); } }
  function beginExplore() {
    if (disposed || manual) return;
    exploreProgress = progress; manual = true; viewOverride = undefined; onInteract?.({ type: 'explore', storyId: 'libai' }); wake();
  }
  bind(canvas, 'pointerdown', (event) => {
    if (event.button !== 0 || pointers.size > 1) return;
    canvas.focus({ preventScroll: true }); canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, sx: event.clientX, sy: event.clientY });
  });
  bind(canvas, 'pointermove', (event) => {
    const p = pointers.get(event.pointerId); if (!p) return;
    if (!manual && Math.hypot(event.clientX - p.sx, event.clientY - p.sy) < 7) return;
    beginExplore();
    if (pointers.size === 2) {
      const other = [...pointers.entries()].find(([id]) => id !== event.pointerId)?.[1];
      const old = Math.hypot(p.x - other.x, p.y - other.y), next = Math.hypot(event.clientX - other.x, event.clientY - other.y);
      if (old > 1 && next > 1) manualDistance = clamp(manualDistance * old / next, .65, 1.45);
    } else { manualYaw -= (event.clientX - p.x) * .006; manualPitch += (event.clientY - p.y) * .0045; manualPitch = clamp(manualPitch, -.55, .65); }
    pointers.set(event.pointerId, { ...p, x: event.clientX, y: event.clientY }); wake();
  });
  const release = (event) => pointers.delete(event.pointerId);
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) bind(canvas, name, release);
  bind(canvas, 'wheel', (event) => {
    if (document.activeElement !== canvas) return;
    event.preventDefault(); beginExplore(); manualDistance = clamp(manualDistance * Math.exp(event.deltaY * .001), .65, 1.45); wake();
  }, { passive: false });
  bind(canvas, 'keydown', (event) => {
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'Home') { reset(); return; }
    beginExplore();
    if (event.key === 'ArrowLeft') manualYaw -= .12;
    if (event.key === 'ArrowRight') manualYaw += .12;
    if (event.key === 'ArrowUp') manualPitch = clamp(manualPitch - .1, -.55, .65);
    if (event.key === 'ArrowDown') manualPitch = clamp(manualPitch + .1, -.55, .65);
    if (['+','='].includes(event.key)) manualDistance = clamp(manualDistance * .9, .65, 1.45);
    if (event.key === '-') manualDistance = clamp(manualDistance * 1.1, .65, 1.45);
    wake();
  });
  function reset() { manual = false; viewOverride = undefined; manualYaw = manualPitch = 0; manualDistance = 1; wake(); }
  bind(document, 'visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(frame); frame = 0; } else wake(); });
  const resize = new ResizeObserver(wake); resize.observe(host);
  return {
    ready,
    canvas,
    setState({ progress: next = progress, playing: active = playing, visible: show = visible, view } = {}) {
      if (disposed) return;
      progress = clamp(next, 0, 1); playing = active; visible = show;
      if (view !== undefined) { viewOverride = view === 'auto' ? undefined : view; }
      canvas.hidden = !visible; canvas.style.pointerEvents = progress * libaiDuration + .025 >= 33.97028 ? 'none' : '';
      if (!visible) { cancelAnimationFrame(frame); frame = 0; } else wake();
    },
    beginExplore,
    reset,
    dispose() {
      if (disposed) return; disposed = true; cancelAnimationFrame(frame); resize.disconnect(); pointers.clear();
      for (const [target, name, handler, options] of listeners) target.removeEventListener(name, handler, options);
      scene.traverse((n) => { n.geometry?.dispose(); for (const mat of Array.isArray(n.material) ? n.material : n.material ? [n.material] : []) mat.dispose(); });
      for (const map of textures) map.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    },
  };
}
