import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// 100 units in the original 640 × 560 illustration equal one scene unit.
type Point = [number, number, number];
const cream = new THREE.MeshStandardMaterial({ color: 0xfff9ec, roughness: .32 });
const orange = new THREE.MeshStandardMaterial({ color: 0xff590b, roughness: .28 });
const fabric = new THREE.MeshStandardMaterial({ color: 0xf54b06, roughness: .76 });
const charcoal = new THREE.MeshStandardMaterial({ color: 0x242930, roughness: .46 });
const alloy = new THREE.MeshStandardMaterial({ color: 0x838d98, roughness: .32, metalness: .62 });
const black = new THREE.MeshStandardMaterial({ color: 0x101319, roughness: .55 });
const glass = new THREE.MeshStandardMaterial({ color: 0x272f39, roughness: .17, metalness: .28 });
const whiteLed = new THREE.MeshBasicMaterial({ color: 0xfffcea });
const amberLed = new THREE.MeshBasicMaterial({ color: 0xff701f });
const glassesFrame = new THREE.MeshStandardMaterial({ color: 0x090d11, roughness: .24, metalness: .18 });
const glassesLens = new THREE.MeshBasicMaterial({ color: 0x99bfd5, transparent: true, opacity: .16, depthWrite: false });

function group(parent: THREE.Object3D, position: Point) {
  const pivot = new THREE.Group();
  pivot.position.set(...position);
  parent.add(pivot);
  return pivot;
}

function part(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, position: Point) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.castShadow = mesh.receiveShadow = !(material instanceof THREE.MeshBasicMaterial);
  parent.add(mesh);
  return mesh;
}

function box(parent: THREE.Object3D, material: THREE.Material, position: Point, size: Point, radius: number) {
  // Flatten after rounding so thin panels retain their corner radius.
  const [width, height, depth] = size;
  const thickness = Math.max(depth, radius * 2);
  const geometry = new RoundedBoxGeometry(width, height, thickness, radius > .2 ? 6 : 3, radius);
  const mesh = part(parent, geometry, material, position);
  mesh.scale.z = depth / thickness;
  return mesh;
}

const sphere = new THREE.SphereGeometry(1, 36, 24);
function oval(parent: THREE.Object3D, material: THREE.Material, position: Point, radii: Point) {
  const mesh = part(parent, sphere, material, position);
  mesh.scale.set(...radii);
  return mesh;
}

function cord(parent: THREE.Object3D, material: THREE.Material, points: Point[], radius: number) {
  const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  part(parent, new THREE.TubeGeometry(curve, 24, radius, 8), material, [0, 0, 0]);
}

function disc(parent: THREE.Object3D, material: THREE.Material, position: Point, radius: number, depth: number) {
  const mesh = part(parent, new THREE.CylinderGeometry(radius, radius, depth, 48), material, position);
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

function createGlasses(head: THREE.Group) {
  const frames = group(head, [0, .075, 1.30]);
  const outline = new THREE.Shape();
  outline.moveTo(-.26, .38);
  outline.lineTo(.26, .38);
  outline.quadraticCurveTo(.51, .38, .51, .15);
  outline.bezierCurveTo(.51, -.27, .43, -.38, .15, -.38);
  outline.lineTo(-.15, -.38);
  outline.bezierCurveTo(-.43, -.38, -.51, -.27, -.51, .15);
  outline.quadraticCurveTo(-.51, .38, -.26, .38);
  const rim = new THREE.CatmullRomCurve3(outline.getPoints(12).slice(0, -1).map(({ x, y }) => new THREE.Vector3(x, y, 0)), true);
  const rimGeometry = new THREE.TubeGeometry(rim, 80, .058, 12, true);
  const lensGeometry = new THREE.ShapeGeometry(outline);
  for (const side of [-1, 1]) {
    const lens = group(frames, [side * .60, 0, 0]);
    part(lens, lensGeometry, glassesLens, [0, 0, -.01]);
    part(lens, rimGeometry, glassesFrame, [0, 0, 0]);
    cord(lens, glassesFrame, [[side * .51, .14, 0], [side * .69, .14, -.055],
      [side * .89, .12, -.41], [side * .97, .02, -.79]], .055);
    box(lens, alloy, [side * .545, .14, .047], [.09, .036, .018], .012);
  }
  cord(frames, glassesFrame, [[-.116, .055, 0], [0, .104, .035], [.116, .055, 0]], .054);
  return frames;
}

function headset(head: THREE.Group, side: number) {
  const ear = group(head, [side * 1.49, -.04, .08]);
  // Both cups share the helmet’s X axis, with their outer faces pointing away from the head.
  ear.rotation.y = side * Math.PI / 2;
  disc(ear, black, [0, 0, 0], .59, .32);
  oval(ear, orange, [0, 0, .19], [.56, .56, .24]);
  disc(ear, charcoal, [0, 0, .36], .398, .13);
  disc(ear, black, [0, 0, .425], .345, .018);
  for (const y of [-.48, .48]) disc(ear, alloy, [0, y, .32], .027, .024);

  const horn = group(head, [side * .97, 1.09, .25]);
  horn.rotation.z = -side * .33;
  oval(horn, charcoal, [0, .015, 0], [.368, .12, .36]);
  const profile = [[.31, 0], [.32, .11], [.30, .2], [.25, .31], [.19, .43], [.13, .55], [.07, .68], [.04, .73], [0, .75]];
  const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 40);
  const vertices = geometry.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    vertices.setX(i, vertices.getX(i) + side * .24 * vertices.getY(i) ** 2);
  }
  geometry.computeVertexNormals();
  part(horn, geometry, orange, [0, .04, 0]);
}

function helmet(root: THREE.Group) {
  const head = group(root, [.04, .62, 0]);
  box(head, cream, [0, 0, 0], [3.04, 2.33, 1.95], .72);
  box(head, alloy, [0, -.04, .785], [2.73, 1.89, .54], .56);
  box(head, black, [0, -.04, .87], [2.67, 1.83, .5], .55);
  box(head, glass, [0, -.04, .96], [2.58, 1.74, .44], .52);
  const glasses = createGlasses(head);
  const eyes = group(head, [0, .055, 1.19]);
  const open = group(eyes, [0, 0, 0]);
  const happy = group(eyes, [0, 0, 0]);
  const wink = group(eyes, [0, 0, 0]);
  const stars = group(eyes, [0, 0, 0]);
  const hearts = group(eyes, [0, 0, 0]);
  const star = new THREE.Shape();
  star.moveTo(0, .245);
  for (let i = 1; i < 10; i++) {
    const angle = i * Math.PI / 5;
    const radius = i % 2 === 0 ? .245 : .122;
    star.lineTo(Math.sin(angle) * radius, Math.cos(angle) * radius);
  }
  const heart = new THREE.Shape();
  heart.moveTo(0, -.215);
  heart.bezierCurveTo(-.46, .084, -.16, .33, 0, .14);
  heart.bezierCurveTo(.16, .33, .46, .084, 0, -.215);
  for (const side of [-1, 1]) {
    headset(head, side);
    const x = side * .58;
    const eye = box(open, whiteLed, [x, 0, 0], [.206, .43, .04], .102);
    if (side === -1) wink.add(eye.clone());
    cord(happy, whiteLed, [[x - .17, -.064, .01], [x, .09, .01], [x + .17, -.064, .01]], .05);
    part(stars, new THREE.ShapeGeometry(star), whiteLed, [x, 0, .01]);
    part(hearts, new THREE.ShapeGeometry(heart), amberLed, [x, 0, .01]);
    for (const offset of [.7, .8]) {
      box(head, amberLed, [side * offset, -.43, 1.18], [.05, .099, .04], .025).rotation.z = -.38;
    }
  }
  cord(wink, whiteLed, [[.735, .1, .01], [.45, 0, .01], [.735, -.1, .01]], .041);
  cord(head, whiteLed, [[-.16, -.375, 1.19], [0, -.48, 1.19], [.16, -.375, 1.19]], .04);
  for (const x of [-.16, .16]) oval(head, whiteLed, [x, -.375, 1.19], [.04, .04, .04]);
  box(head, charcoal, [0, .968, .763], [.54, .064, .06], .032).rotation.x = -.67;
  oval(head, amberLed, [.38, .965, .757], [.047, .047, .047]);
  for (let i = 0; i < 5; i++) {
    box(head, charcoal, [.30 + i * .088, -1.01, .718], [.04, .113, .04], .02).rotation.x = .82;
  }
  cord(head, black, [[1.65, -.52, .21], [1.67, -.87, .38], [1.47, -1.07, .78], [1.06, -1.03, 1.05]], .048);
  box(head, charcoal, [.97, -1.025, 1.07], [.44, .21, .23], .1);
  return { head, eyes, glasses, expressions: [open, happy, wink, stars, hearts] };
}

function peaceHand(root: THREE.Group) {
  const wrist = group(root, [1.95, -1.16, 1.32]);
  wrist.scale.setScalar(.82);
  const fingers: THREE.Group[] = [];
  box(wrist, black, [0, -.04, 0], [.92, .31, .8], .15);
  box(wrist, cream, [0, .099, 0], [.92, .14, .78], .07);
  box(wrist, cream, [0, .46, 0], [.88, .82, .54], .25);
  for (const side of [-1, 1]) {
    const finger = group(wrist, [side * .22, .69, 0]);
    fingers.push(finger);
    box(finger, cream, [0, .17, 0], [.336, .56, .34], .165);
    box(finger, charcoal, [0, .44, 0], [.29, .16, .29], .08);
    box(finger, cream, [0, .705, 0], [.33, .54, .34], .16);
  }
  for (const x of [.13, .39]) {
    box(wrist, cream, [x, .625 - x * .46, .268], [.27, .44, .31], .13).rotation.z = -.18;
  }
  box(wrist, cream, [-.235, .535, .31], [.57, .32, .32], .156).rotation.z = -.24;
  return { wrist, fingers };
}

function laptop(root: THREE.Group) {
  const base = group(root, [-.67, -1.964, 1.54]);
  base.rotation.set(.12, -.46, 0, 'YXZ');
  box(base, charcoal, [0, 0, 0], [3.02, .19, 1.82], .09);
  box(base, alloy, [0, .071, 0], [3.005, .052, 1.81], .025);
  for (const z of [.51, .24, -.08]) box(base, black, [1.51, 0, z], [.017, .066, .17], .018);
  const lid = group(base, [0, .06, .83]);
  lid.rotation.x = .255;
  box(lid, alloy, [0, .874, 0], [3.02, 1.845, .122], .123);
  box(lid, charcoal, [0, .874, .026], [3, 1.82, .125], .119);
  for (const side of [-1, 1]) {
    for (const y of [-1, 1]) {
      box(lid, amberLed, [side * .307, .89 + y * .092, .097], [.314, .084, .027], .038).rotation.z = -side * y * .74;
    }
  }
  box(lid, amberLed, [0, .89, .097], [.09, .57, .027], .04).rotation.z = -.24;
  for (let i = 0; i < 4; i++) {
    box(lid, i === 0 ? amberLed : alloy, [.98 + i * .096, .156, .094], [.04, .108, .02], .009).rotation.z = -.32;
  }
}

// Rings run from bottom to top. Small changes in radius form the folds at the seams.
function cloth(parent: THREE.Group, profile: Point[], position: Point, depth: number) {
  const geometry = new THREE.LatheGeometry(profile.map(([radius, y]) => new THREE.Vector2(radius, y)), 64);
  const vertices = geometry.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const angle = Math.floor(i / profile.length) * Math.PI / 32;
    const fold = profile[i % profile.length][2];
    vertices.setY(i, vertices.getY(i) + fold * Math.sin(angle * 2 + .6));
  }
  geometry.computeVertexNormals();
  const mesh = part(parent, geometry, fabric, position);
  mesh.scale.z = depth;
  return mesh;
}

function hoodie(root: THREE.Group) {
  cloth(root, [
    [0, -2.10, 0], [.855, -2.10, 0], [.93, -2.03, 0], [.96, -1.9, .04],
    [.91, -1.83, .042], [.95, -1.78, .06], [.932, -1.61, .05], [.95, -1.19, 0],
    [1.07, -.86, 0], [.98, -.67, 0], [.64, -.39, 0], [0, -.39, 0],
  ], [.115, 0, 0], .8);
  const hood = cloth(root, [
    [.47, -.94, .068], [.81, -.86, .074], [1.04, -.74, .08], [1.10, -.58, .065],
    [1.08, -.42, .046], [.99, -.39, .035], [.73, -.65, .02], [.55, -.85, 0],
  ], [.09, 0, -.14], .93);
  hood.rotation.x = .17;
  oval(root, black, [.08, -.585, 0], [.78, .27, .83]);
  cord(root, cream, [[.69, -.95, .801], [.73, -1.21, .741], [.666, -1.59, .685]], .03);
  oval(root, charcoal, [.69, -.95, .79], [.076, .076, .04]);
  box(root, charcoal, [.666, -1.59, .685], [.077, .16, .08], .035).rotation.z = -.12;

  const upper = cloth(root, [[0, 0, 0], [.27, .035, 0], [.305, .25, .03], [.287, .67, 0],
    [.255, .86, 0], [.15, .95, 0], [0, 1, 0]], [0, 0, 0], .82);
  const lower = cloth(root, [[0, -.18, 0], [.19, -.13, 0], [.28, -.05, 0], [.30, .12, 0],
    [.292, .42, .051], [.263, .5, .051], [.29, .555, .051], [.28, .69, .045],
    [.248, .742, .045], [.29, .80, .038], [.295, .92, .02], [.255, 1, 0], [0, 1.07, 0]], [0, 0, 0], .82);
  const shoulder = new THREE.Vector3(.83, -.88, .1);
  const elbow = new THREE.Vector3();
  const axis = new THREE.Vector3(0, 1, 0);
  const direction = new THREE.Vector3();
  function fit(mesh: THREE.Mesh, start: THREE.Vector3, end: THREE.Vector3) {
    direction.subVectors(end, start);
    mesh.position.copy(start);
    mesh.scale.y = direction.length();
    mesh.quaternion.setFromUnitVectors(axis, direction.normalize());
  }
  return (wrist: THREE.Vector3, typing: number, adjusting: number) => {
    elbow.set(1.51 - .19 * typing - .09 * adjusting, -1.78 + .15 * adjusting, .67);
    fit(upper, elbow, shoulder);
    fit(lower, elbow, wrist);
  };
}

export function createMascot(scene: THREE.Scene) {
  const root = group(scene, [0, 0, 0]);
  laptop(root);
  return { ...helmet(root), ...peaceHand(root), fitSleeve: hoodie(root) };
}
