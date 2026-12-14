import * as THREE from 'three';
import { createMascot } from './mascot';

export function mountMascot(region: HTMLButtonElement, canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!context) return;
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-3.2, 3.2, 2.8, -2.8, .1, 30);
  camera.position.set(0, 0, 12);
  scene.add(new THREE.HemisphereLight(0xfff9f2, 0xb2a5a0, 1.65));
  const key = new THREE.DirectionalLight(0xfff6ea, 2.1);
  key.position.set(-4, 6, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 3;
  key.shadow.normalBias = .018;
  key.shadow.bias = -.0003;
  Object.assign(key.shadow.camera, { left: -3.6, right: 3.6, top: 3.6, bottom: -3.6, near: .1, far: 16 });
  key.shadow.camera.updateProjectionMatrix();
  const rim = new THREE.DirectionalLight(0xd2e5ff, 3.1);
  rim.position.set(4, 2, -3);
  const fill = new THREE.DirectionalLight(0xffd7b8, .55);
  fill.position.set(3, 0, 4);
  scene.add(key, fill, rim);

  const { head, eyes, glasses, expressions, wrist, fingers, fitSleeve } = createMascot(scene);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = new THREE.Vector2();
  const gaze = new THREE.Vector2();
  const rest = new THREE.Vector3(1.80, -1.14, 1.31);
  const keyboard = new THREE.Vector3(1.05, -1.58, 1.28);
  const hinge = new THREE.Vector3();
  const fingerOffset = new THREE.Vector3(.58, -1.18, .01);
  let lastExpression = 0;
  let greetingStart = -Infinity;
  let idleStart = -Infinity;
  let idleTimer = 0;
  let idleAction: 'adjust' | 'type' = 'type';
  let lastFrame = 0;
  let frame = 0;
  let visible = false;

  function requestDraw() {
    if (!frame && visible && !document.hidden && !context?.isContextLost()) frame = requestAnimationFrame(draw);
  }

  function scheduleIdle(delay = 10000 + Math.random() * 6000) {
    clearTimeout(idleTimer);
    if (reduced.matches || !visible || document.hidden || context?.isContextLost()) return;
    idleTimer = window.setTimeout(() => {
      idleAction = idleAction === 'type' ? 'adjust' : 'type';
      idleStart = performance.now();
      requestDraw();
      scheduleIdle();
    }, delay);
  }

  function draw(now: number) {
    frame = 0;
    const elapsed = THREE.MathUtils.clamp(now - lastFrame, 0, 50);
    lastFrame = now;
    gaze.lerp(pointer, 1 - Math.exp(-elapsed / 85));
    const turning = gaze.distanceToSquared(pointer) > .00002;
    if (!turning) gaze.copy(pointer);

    const greeting = THREE.MathUtils.clamp((now - greetingStart) / 1250, 0, 1);
    const lift = reduced.matches ? 0 : Math.sin(Math.PI * greeting);
    const wave = lift * Math.sin(4 * Math.PI * greeting);
    const time = now - idleStart;
    const adjusting = idleAction === 'adjust';
    const duration = adjusting ? 1650 : 3250;
    const smooth = THREE.MathUtils.smoothstep;
    const reach = smooth(time, 0, 610) * (1 - smooth(time, duration - 610, duration));
    const adjust = adjusting ? reach : 0;
    const push = adjust * smooth(time, 580, 810) * (1 - smooth(time, 920, 1350));
    const typing = adjusting ? 0 : reach;
    const lookUp = adjusting ? 0 : smooth(time, 2190, 2630) * (1 - smooth(time, 2820, duration));
    const tap = typing > 0 ? Math.sin(time * .026) * typing : 0;
    const follow = 1 - Math.max(reach, lookUp);
    head.rotation.set(
      .065 + gaze.y * .15 * follow + typing * .246 - lookUp * .19,
      -.30 + gaze.x * .31 * follow + adjust * .18 + lookUp * .30,
      .14 + lift * .08 - typing * .1 - adjust * .09, 'ZXY',
    );
    glasses.position.y = .075 - .055 * adjust + .132 * push;
    // Follow the moving frame with the index fingertip while the other finger folds.
    hinge.set(1.08, .12, .14).add(glasses.position).applyQuaternion(head.quaternion).add(head.position);
    hinge.add(fingerOffset);
    wrist.position.copy(rest).lerp(hinge, adjust).lerp(keyboard, typing);
    wrist.position.y += .052 * tap;
    wrist.rotation.set(.16 * adjust + .19 * typing, -.18, -.22 + wave * .23 + .45 * adjust + 1.87 * typing, 'ZXY');
    fingers[0].rotation.z = .35 - .20 * adjust - .28 * typing;
    fingers[1].rotation.z = -.35 + .34 * typing;
    fingers[1].rotation.x = 1.98 * adjust + tap * .16;
    fingers[0].rotation.x = -.16 * tap;
    fitSleeve(wrist.position, typing, adjust);

    const expression = greeting < 1 ? lastExpression : lookUp > .3 ? 1 : 0;
    expressions.forEach((face, index) => { face.visible = index === expression; });
    eyes.scale.y = reduced.matches ? 1 : 1 - .87 * Math.max(0, 1 - Math.abs(greeting - .10) * 12);
    renderer.render(scene, camera);
    if (!context?.isContextLost()) region.dataset.ready = 'true';
    if (turning || (!reduced.matches && greeting < 1) || time < duration) requestDraw();
  }

  function reset() {
    pointer.set(0, 0);
    gaze.set(0, 0);
    greetingStart = idleStart = -Infinity;
    scheduleIdle(5400);
    requestDraw();
  }

  region.addEventListener('pointermove', event => {
    if (reduced.matches || event.pointerType === 'touch') return;
    const bounds = region.getBoundingClientRect();
    pointer.set(2 * (event.clientX - bounds.left) / bounds.width - 1,
      2 * (event.clientY - bounds.top) / bounds.height - 1);
    scheduleIdle();
    requestDraw();
  });
  region.addEventListener('pointerleave', () => {
    pointer.set(0, 0);
    requestDraw();
  });
  region.addEventListener('click', () => {
    const options = expressions.length - 1;
    // Choose uniformly from all expressions except the previous one.
    const count = lastExpression === 0 ? options : options - 1;
    const next = 1 + Math.floor(Math.random() * count);
    lastExpression = lastExpression && next >= lastExpression ? next + 1 : next;
    idleStart = -Infinity;
    greetingStart = performance.now();
    if (reduced.matches) window.setTimeout(requestDraw, 1260);
    scheduleIdle();
    requestDraw();
  });
  reduced.addEventListener('change', reset);
  canvas.addEventListener('webglcontextlost', () => {
    delete region.dataset.ready;
    clearTimeout(idleTimer);
  });
  canvas.addEventListener('webglcontextrestored', reset);
  document.addEventListener('visibilitychange', reset);
  window.addEventListener('pageshow', reset);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    cancelAnimationFrame(frame);
    frame = 0;
    reset();
  }).observe(region);
  new ResizeObserver(() => {
    const scale = Math.min(window.devicePixelRatio, 2);
    renderer.setSize(region.clientWidth * scale, region.clientHeight * scale, false);
    requestDraw();
  }).observe(region);
}
