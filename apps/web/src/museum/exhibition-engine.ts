import * as THREE from 'three';
import { gsap } from 'gsap';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { nativeTokens } from '@lifemuseum/design-tokens/native';
import type { ExhibitionRoom, PlaceExhibit } from './exhibition-model';

const palette = nativeTokens.dark.scene;
const timing = nativeTokens.dark.motion;

export interface ExhibitionEngine {
  enter(room: ExhibitionRoom, done: () => void): void;
  setMotion(enabled: boolean): void;
  setExhibits(places: readonly PlaceExhibit[]): void;
  selectPlace(id: string | null): void;
  showFilm(title: string | null): void;
  destroy(): void;
}
interface SceneCallbacks {
  onRoom(room: ExhibitionRoom): void;
  onPlace(id: string): void;
  onError(): void;
}

const FONT = '500 64px "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif';

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** A sculptural hall. No geographic texture, boundaries or positioned location data are drawn. */
export function createExhibitionEngine(container: HTMLElement, callbacks: SceneCallbacks): ExhibitionEngine {
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(palette.canvas);
  scene.fog = new THREE.Fog(palette.canvas, 40, 96);

  const camera = new THREE.PerspectiveCamera(41, 1, 0.1, 150);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, coarse ? 1.25 : 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  renderer.domElement.dataset.room = 'lobby';
  container.appendChild(renderer.domElement);

  // Image based lighting is what separates lacquer, bronze and plaster from flat blocks.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.035);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.26;
  pmrem.dispose();

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType, samples: coarse ? 0 : 2,
  }));
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), coarse ? 0.16 : 0.24, 0.7, 0.9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const interactive: THREE.Object3D[] = [];
  const placeMeshes = new Map<string, THREE.Mesh>();
  let alive = true;
  let motion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let transitioning = false;
  let currentRoom: ExhibitionRoom = 'lobby';
  let tween: gsap.core.Timeline | null = null;
  const lookAt = new THREE.Vector3(0, 1.6, 0);
  const pointer = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  const cursorTarget = new THREE.Vector2();
  const lookOffset = new THREE.Vector2();
  const placeGroup = new THREE.Group();
  scene.add(placeGroup);

  function material(color: THREE.ColorRepresentation, options: THREE.MeshStandardMaterialParameters = {}) {
    const result = new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.02, ...options });
    materials.add(result);
    return result;
  }
  function lacquer(color: THREE.ColorRepresentation, options: THREE.MeshPhysicalMaterialParameters = {}) {
    const result = new THREE.MeshPhysicalMaterial({
      color, roughness: 0.3, metalness: 0.55, envMapIntensity: 1.1, ...options,
    });
    materials.add(result);
    return result;
  }
  /** Plaster and stone are dimmed locally: the hall is lit by lamps, not by ambient fill. */
  const dim = (hex: string, factor: number) => new THREE.Color(hex).multiplyScalar(factor);

  const stone = material(dim(palette.stone, 0.8), { roughness: 0.6, metalness: 0.05, envMapIntensity: 0.7 });
  const wall = material(dim(palette.wall, 0.6), { roughness: 0.95, metalness: 0, envMapIntensity: 0.42 });
  const floor = material(dim(palette.floor, 0.72), { roughness: 0.3, metalness: 0.22, envMapIntensity: 0.78 });
  const bronze = lacquer(palette.bronze, { metalness: 1, roughness: 0.26, envMapIntensity: 1.4 });
  const dark = material(dim(palette.panel, 0.9), { roughness: 0.82, metalness: 0.14, envMapIntensity: 0.6 });
  const velvet = material(dim(palette.velvet, 0.72), { roughness: 1, metalness: 0, envMapIntensity: 0.3 });
  const teal = lacquer(dim(palette.teal, 0.85), { metalness: 0.28, roughness: 0.52, envMapIntensity: 0.9 });
  const screen = material(palette.screen, { roughness: 0.62, metalness: 0.05, emissive: palette.screen, emissiveIntensity: 0.14 });
  const glow = material(palette.screen, { emissive: palette.screen, emissiveIntensity: 1.45, roughness: 1, metalness: 0 });
  const voidMat = material(palette.canvas, { roughness: 0.9, metalness: 0.05 });
  const shared = new Set<THREE.Material>([stone, wall, floor, bronze, dark, velvet, teal, screen, glow, voidMat]);

  function mesh(
    geometry: THREE.BufferGeometry, mat: THREE.Material,
    x: number, y: number, z: number,
    parent: THREE.Object3D = scene, shadows = true,
  ) {
    geometries.add(geometry);
    const object = new THREE.Mesh(geometry, mat);
    object.position.set(x, y, z);
    object.castShadow = shadows;
    object.receiveShadow = shadows;
    parent.add(object);
    return object;
  }
  function block(
    x: number, y: number, z: number, w: number, h: number, d: number,
    mat: THREE.Material = stone, parent: THREE.Object3D = scene, shadows = true,
  ) {
    return mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent, shadows);
  }
  function cylinder(
    x: number, y: number, z: number, radius: number, height: number,
    mat: THREE.Material = stone, parent: THREE.Object3D = scene, segments = 48, shadows = true,
  ) {
    return mesh(new THREE.CylinderGeometry(radius, radius, height, segments), mat, x, y, z, parent, shadows);
  }
  function ring(
    radius: number, tube: number, x: number, y: number, z: number,
    parent: THREE.Object3D, mat: THREE.Material = bronze, rx = 0, ry = 0, segments = 96,
  ) {
    const item = mesh(new THREE.TorusGeometry(radius, tube, 10, segments), mat, x, y, z, parent, false);
    item.rotation.set(rx, ry, 0);
    return item;
  }

  /** Engraved label. `plate` adds the dark enamel backing used for floor and wall signage. */
  function label(
    value: string, x: number, y: number, z: number, width: number,
    parent: THREE.Object3D = scene, front = false, color: string = palette.screen, plate = true,
  ) {
    const probe = document.createElement('canvas').getContext('2d');
    if (!probe) return;
    probe.font = FONT;
    const measured = Math.ceil(probe.measureText(value).width);
    const padX = 52;
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(1024, Math.max(192, measured + padX * 2));
    canvas.height = 144;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (plate) {
      ctx.fillStyle = 'rgba(16,20,17,0.72)';
      roundRect(ctx, 0, 0, canvas.width, canvas.height, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(189,151,93,0.5)';
      ctx.lineWidth = 2;
      roundRect(ctx, 2, 2, canvas.width - 4, canvas.height - 4, 7);
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.font = FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(value, canvas.width / 2, canvas.height / 2 + 2, canvas.width - padX);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    textures.add(texture);
    const mat = new THREE.MeshBasicMaterial({
      map: texture, transparent: true, side: THREE.DoubleSide, depthWrite: false,
    });
    materials.add(mat);
    const sign = mesh(new THREE.PlaneGeometry(width, width * canvas.height / canvas.width), mat, x, y, z, parent, false);
    if (!front) sign.rotation.x = -Math.PI / 2;
    sign.renderOrder = 2;
  }
  function hotspot(x: number, y: number, z: number, w: number, h: number, d: number, room: ExhibitionRoom) {
    const mat = new THREE.MeshBasicMaterial({ visible: false });
    materials.add(mat);
    const box = mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
    box.userData.room = room;
    box.castShadow = false; box.receiveShadow = false;
    interactive.push(box);
  }
  function spotlight(x: number, y: number, z: number, tx: number, ty: number, tz: number, color: string, intensity: number, angle = 0.44) {
    const light = new THREE.SpotLight(color, intensity, 34, angle, 0.92, 1.5);
    light.position.set(x, y, z);
    light.target.position.set(tx, ty, tz);
    scene.add(light, light.target);
    return light;
  }

  scene.add(new THREE.HemisphereLight(palette.wall, palette.floor, 0.26));
  const keyLight = new THREE.DirectionalLight(palette.screen, 1.15);
  keyLight.position.set(-11, 19, 13);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -21; keyLight.shadow.camera.right = 21;
  keyLight.shadow.camera.top = 21; keyLight.shadow.camera.bottom = -21;
  keyLight.shadow.camera.near = 1; keyLight.shadow.camera.far = 60;
  keyLight.shadow.normalBias = 0.035;
  keyLight.shadow.radius = 3;
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(palette.teal, 0.62);
  rimLight.position.set(15, 7, -16);
  scene.add(rimLight);

  /* ------------------------------------------------------------------ structure */

  // Plinth and polished stone deck.
  block(0, -0.78, 0, 26.4, 1.2, 19.4, voidMat);
  block(0, -0.14, 0, 25.6, 0.1, 18.6, bronze, scene, false);
  block(0, -0.02, 0, 25.4, 0.2, 18.4, stone, scene, false);
  block(0, 0.1, 0, 25, 0.06, 18, floor, scene, false);
  // Inlaid brass lines, drawn as hairlines rather than a grid texture.
  for (const x of [-9, -4.5, 0, 4.5, 9]) {
    const line = block(x, 0.135, 0, 0.024, 0.006, 17.6, bronze, scene, false);
    line.renderOrder = 1;
  }
  for (const z of [-6.5, -1.5, 3.5]) {
    block(0, 0.135, z, 24.4, 0.006, 0.024, bronze, scene, false);
  }
  // Entry steps, so the hall reads as architecture rather than a floating slab.
  for (let i = 0; i < 4; i++) {
    block(0, -0.1 - i * 0.12, 9.6 + i * 0.5, 6.4 + i * 0.7, 0.22, 0.55, dark, scene, false);
  }

  // Side walls, piers and cornice.
  for (const x of [-12.2, 12.2]) {
    block(x, 2.8, 0, 0.42, 5.6, 18.4, wall);
    block(x, 0.38, 0, 0.52, 0.12, 18.4, bronze, scene, false);
    for (const z of [-7.2, -3.6, 0, 3.6, 7.2]) {
      block(x, 2.8, z, 0.66, 5.6, 0.66, wall);
      block(x, 0.9, z, 0.72, 0.1, 0.72, bronze, scene, false);
    }
    for (const z of [-5.4, -1.8, 1.8, 5.4]) {
      block(x, 5.2, z, 0.72, 0.1, 0.72, bronze, scene, false);
    }
  }
  block(0, 2.8, -8.55, 25, 5.6, 0.4, wall);
  block(0, 0.38, -8.35, 25, 0.12, 0.2, bronze, scene, false);
  block(0, 5.44, -8.2, 25.4, 0.3, 0.7, wall);

  // Exposed roof edge only: no beam grid, so the cutaway stays clean from above.
  for (const x of [-12.1, 12.1]) {
    block(x, 5.56, 0, 0.5, 0.24, 18.6, wall, scene, false);
  }
  block(0, 5.56, -8.5, 25, 0.24, 0.5, wall, scene, false);
  // Cove lighting recessed into the wall heads.
  for (const x of [-11.86, 11.86]) {
    block(x, 5.2, 0, 0.05, 0.045, 17.2, glow, scene, false);
  }
  block(0, 5.2, -8.24, 23.6, 0.045, 0.05, glow, scene, false);

  /* ------------------------------------------------------------------ foyer */

  cylinder(0, 0.16, 0.4, 1.75, 0.08, stone, scene, 64, false);
  cylinder(0, 0.28, 0.4, 1.5, 0.2, dark, scene, 64, false);
  cylinder(0, 1.15, 0.4, 0.34, 1.9, bronze, scene, 32);
  cylinder(0, 2.14, 0.4, 0.62, 0.06, bronze, scene, 32, false);
  ring(0.88, 0.022, 0, 2.4, 0.4, scene, bronze, Math.PI / 2, 0);
  label('LifeMuseum', 0, 0.155, 2.45, 2.6);

  /* ------------------------------------------------------------------ cinema */

  const cinema = new THREE.Group();
  cinema.position.set(-6.3, 0, -2.3);
  scene.add(cinema);
  block(0, 0.2, 0, 8.6, 0.4, 7.4, dark, cinema);
  block(0, 0.42, -0.6, 8.2, 0.06, 6.2, velvet, cinema, false);
  // Screen wall with acoustic ribs.
  block(0, 2.4, -3.62, 8.6, 4.4, 0.26, dark, cinema);
  for (let i = 0; i < 32; i++) {
    block(-4.05 + i * 0.26, 2.3, -3.44, 0.055, 4.1, 0.06, bronze, cinema, false);
  }
  block(0, 2.62, -3.24, 6.05, 2.86, 0.14, voidMat, cinema);
  block(0, 2.62, -3.14, 5.5, 2.44, 0.06, screen, cinema, false);
  const screenTitle = new THREE.Group();
  cinema.add(screenTitle);
  function showFilm(title: string | null) {
    screenTitle.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose(); geometries.delete(object.geometry);
      if (object.material instanceof THREE.MeshBasicMaterial) {
        if (object.material.map) { object.material.map.dispose(); textures.delete(object.material.map); }
        object.material.dispose(); materials.delete(object.material);
      }
    });
    screenTitle.clear();
    label(title ?? '影视', 0, 2.62, -3.08, title ? 4.3 : 2.2, screenTitle, true, '#101410', false);
  }
  showFilm(null);
  // Velvet curtain folds flanking the screen.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const fold = cylinder(side * (2.95 + i * 0.16), 2.62, -3.0, 0.14, 2.5, velvet, cinema, 12);
      fold.scale.z = 0.55;
    }
  }
  // Stage lip and steps.
  block(0, 0.55, -2.62, 7.9, 0.34, 1.3, velvet, cinema);
  for (let i = 0; i < 2; i++) {
    block(0, 0.34 - i * 0.16, -1.9 + i * 0.34, 7.9, 0.16, 0.36, dark, cinema, false);
  }
  // Seating with soft aisle step strips.
  for (let row = 0; row < 3; row++) {
    const z = -1.1 + row * 1.35;
    block(0, 0.24 + row * 0.06, z, 7.8, 0.1, 1.2, voidMat, cinema, false);
    block(0, 0.295 + row * 0.06, z + 0.58, 7.6, 0.015, 0.03, glow, cinema, false);
    for (let seat = 0; seat < 7; seat++) {
      const x = -3.15 + seat * 1.05;
      mesh(new RoundedBoxGeometry(0.64, 0.18, 0.68, 2, 0.06), velvet, x, 0.52 + row * 0.06, z, cinema);
      mesh(new RoundedBoxGeometry(0.66, 0.66, 0.13, 2, 0.05), velvet, x, 0.85 + row * 0.06, z + 0.3, cinema);
      for (const dx of [-0.39, 0.39]) {
        block(x + dx, 0.68 + row * 0.06, z, 0.11, 0.14, 0.72, bronze, cinema, false);
      }
    }
  }
  // Door frame and lit poster boxes at the left front edge of the cinema stage.
  block(-4.55, 1.32, 2.55, 1.32, 2.5, 0.05, voidMat, cinema, false);
  for (const x of [-5.22, -3.88]) {
    block(x, 1.35, 2.58, 0.13, 2.6, 0.14, bronze, cinema);
  }
  block(-4.55, 2.72, 2.58, 1.48, 0.15, 0.16, bronze, cinema, false);
  label('放映厅', -4.55, 3.08, 2.66, 1.05, cinema, true);
  for (const [index, py] of [2.05, 1.05].entries()) {
    block(-2.95, py, 2.6, 0.92, 0.8, 0.08, voidMat, cinema);
    block(-2.95, py, 2.65, 0.78, 0.66, 0.02, index === 0 ? teal : bronze, cinema, false);
    block(-2.95, py, 2.67, 0.74, 0.62, 0.01, screen, cinema, false);
  }
  hotspot(-6.3, 1.6, -2.3, 8.7, 4.8, 7.6, 'cinema');
  const screenLight = new THREE.PointLight(palette.screen, 8, 9, 2);
  screenLight.position.set(-6.3, 2.6, -3.1);
  scene.add(screenLight);

  /* ------------------------------------------------------------------ travel */

  const travel = new THREE.Group();
  travel.position.set(6.3, 0, -1.6);
  scene.add(travel);
  cylinder(0, 0.16, 0, 4.5, 0.12, dark, travel, 64, false);
  cylinder(0, 0.26, 0, 4.1, 0.14, dark, travel, 64, false);
  cylinder(0, 0.42, 0, 3.7, 0.18, dark, travel, 64);
  ring(3.6, 0.03, 0, 0.53, 0, travel, bronze, Math.PI / 2, 0, 128);
  cylinder(0, 0.95, 0, 1.5, 0.62, dark, travel, 48);
  cylinder(0, 1.3, 0, 1.58, 0.06, dark, travel, 48, false);
  cylinder(0, 1.75, 0, 0.13, 0.92, bronze, travel, 24);
  label('旅游', 0, 0.525, 2.7, 1.85, travel);

  const globe = new THREE.Group();
  globe.position.set(0, 3.55, 0);
  globe.rotation.z = 0.22;
  travel.add(globe);
  mesh(new THREE.SphereGeometry(1.72, 64, 40), teal, 0, 0, 0, globe);
  // Latitude and longitude grid, read as an instrument rather than a map.
  for (let i = 0; i < 8; i++) ring(1.735, 0.011, 0, 0, 0, globe, bronze, 0, i * Math.PI / 8, 72);
  for (const latitude of [-1, -0.5, 0, 0.5, 1]) {
    ring(Math.sqrt(Math.max(1.735 ** 2 - latitude ** 2, 0.001)), 0.011, 0, latitude, 0, globe, bronze, Math.PI / 2, 0, 72);
  }
  ring(2.06, 0.05, 0, 0, 0, globe);
  ring(2.12, 0.032, 0, 0, 0, globe, bronze, Math.PI / 2);
  // The equator band is the only accent, kept thin so it stays an instrument.
  ring(1.75, 0.018, 0, 0, 0, globe, glow, Math.PI / 2, 0, 96);

  const airplane = new THREE.Group();
  airplane.position.set(-2.9, 4.95, 2.0);
  airplane.rotation.set(0.05, -0.62, -0.2);
  travel.add(airplane);
  const fuselage = mesh(new THREE.CapsuleGeometry(0.12, 1.85, 10, 20), wall, 0, 0, 0, airplane);
  fuselage.rotation.x = Math.PI / 2;
  const nose = mesh(new THREE.ConeGeometry(0.12, 0.36, 16), bronze, 0, 0, -1.1, airplane);
  nose.rotation.x = -Math.PI / 2;
  for (const side of [-1, 1]) {
    const sweptWing = mesh(new THREE.BoxGeometry(1.38, 0.048, 0.42), bronze, side * 0.68, -0.02, 0.1, airplane);
    sweptWing.rotation.y = side * -0.26;
    const beacon = mesh(new THREE.SphereGeometry(0.032, 8, 8), glow, side * 1.32, -0.01, 0.28, airplane, false);
    beacon.scale.set(1, 0.7, 1);
  }
  mesh(new THREE.BoxGeometry(0.98, 0.045, 0.26), wall, 0, 0.02, 0.9, airplane);
  mesh(new THREE.BoxGeometry(0.055, 0.48, 0.3), bronze, 0, 0.26, 0.94, airplane);
  mesh(new THREE.BoxGeometry(0.96, 0.04, 0.18), bronze, 0, 0.12, 0.92, airplane);
  for (const x of [-0.66, 0.66]) {
    const engine = mesh(new THREE.CapsuleGeometry(0.09, 0.32, 6, 14), dark, x, -0.14, 0.08, airplane);
    engine.rotation.x = Math.PI / 2;
    mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.025, 14), glow, x, -0.14, -0.11, airplane, false).rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 5; i++) {
    const porthole = mesh(new THREE.SphereGeometry(0.028, 8, 8), glow, 0, 0.05, 0.56 - i * 0.25, airplane, false);
    porthole.scale.set(1, 1, 0.5);
  }
  hotspot(6.3, 2.4, -1.6, 8.8, 6.8, 8.6, 'travel');

  // A sparse dust field around the instrument, read as depth rather than decoration.
  const dustGeometry = new THREE.BufferGeometry();
  const dustPositions = new Float32Array(84 * 3);
  for (let i = 0; i < 84; i++) {
    const radius = 2.5 + ((i * 37) % 100) / 100 * 1.1;
    const theta = (i * 2.399) % (Math.PI * 2);
    const phi = Math.acos(1 - 2 * (((i * 61) % 100) / 100));
    dustPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    dustPositions[i * 3 + 1] = radius * Math.cos(phi) * 0.62;
    dustPositions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
  }
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  geometries.add(dustGeometry);
  const dustMaterial = new THREE.PointsMaterial({
    color: palette.screen, size: 0.032, transparent: true, opacity: 0.5,
    depthWrite: false, sizeAttenuation: true,
  });
  materials.add(dustMaterial);
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  dust.position.copy(globe.position);
  travel.add(dust);

  /* ------------------------------------------------------------------ future halls */

  const library = new THREE.Group();
  library.position.set(-7.6, 0, 5.5);
  scene.add(library);
  block(0, 1.25, 0, 3.7, 2.3, 0.5, bronze, library);
  block(0, 1.25, -0.2, 3.5, 2.2, 0.3, voidMat, library, false);
  for (const y of [0.32, 1.12, 1.98]) {
    block(0, y, 0.3, 3.6, 0.07, 0.86, dark, library, false);
    for (let i = 0; i < 15; i++) {
      const spine = block(-1.55 + i * 0.22, y + 0.33, 0.2, 0.15, 0.5 + (i % 3) * 0.1, 0.42, i % 3 === 0 ? velvet : i % 3 === 1 ? wall : teal, library, false);
      spine.rotation.z = (i % 5 === 0 ? 0.06 : 0);
    }
  }
  block(0, 2.42, 0.28, 3.7, 0.05, 0.5, glow, library, false);
  label('小说', 0, 0.145, 1.15, 1.2, library);

  const music = new THREE.Group();
  music.position.set(-2.6, 0, 5.9);
  scene.add(music);
  block(0, 0.62, 0, 2.9, 1.1, 1.5, dark, music);
  block(0, 1.18, 0, 2.9, 0.05, 1.5, bronze, music, false);
  cylinder(0, 1.24, 0, 0.62, 0.05, bronze, music, 48, false);
  cylinder(0, 1.28, 0, 0.42, 0.02, voidMat, music, 48, false);
  block(0.82, 1.3, 0, 0.05, 0.04, 0.86, wall, music, false).rotation.y = 0.42;
  for (const x of [-1, 1]) {
    block(x, 1.0, -0.8, 0.52, 1.8, 0.48, teal, music);
    for (let i = 0; i < 3; i++) {
      block(x, 0.42 + i * 0.55, -0.55, 0.42, 0.4, 0.06, voidMat, music, false);
    }
  }
  label('音乐', 0, 0.145, 1.25, 1.2, music);

  /* ------------------------------------------------------------------ light */

  spotlight(-6.3, 4.9, -4.9, -6.3, 1.9, -2.6, palette.screen, 42, 0.5);
  spotlight(3.4, 7.0, 1.8, 6.3, 3.4, -1.6, palette.screen, 46, 0.44);
  spotlight(-7.6, 5.2, 4.2, -7.6, 1.4, 5.6, palette.screen, 26, 0.5);
  const foyerLight = new THREE.PointLight(palette.screen, 11, 15, 2);
  foyerLight.position.set(0, 4.6, 0.4);
  scene.add(foyerLight);

  // Floor focus ring that follows the pointer, so 3D targeting is legible.
  const focusMat = new THREE.MeshBasicMaterial({ color: palette.screen, transparent: true, opacity: 0, depthWrite: false });
  materials.add(focusMat);
  const focusRing = mesh(new THREE.RingGeometry(2.35, 2.42, 96), focusMat, 0, 0.15, 0, scene, false);
  focusRing.rotation.x = -Math.PI / 2;
  const focusTarget = new THREE.Vector3(0, 0.15, 0);
  let focusActive = false;

  /* ------------------------------------------------------------------ places */

  function clearPlaces() {
    placeGroup.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose(); geometries.delete(object.geometry);
      if (!Array.isArray(object.material) && !shared.has(object.material)) {
        if (object.material instanceof THREE.MeshBasicMaterial && object.material.map) {
          object.material.map.dispose(); textures.delete(object.material.map);
        }
        object.material.dispose(); materials.delete(object.material);
      }
    });
    placeGroup.clear(); placeMeshes.clear();
    for (let i = interactive.length - 1; i >= 0; i--) if (interactive[i]?.userData.place) interactive.splice(i, 1);
  }
  function setExhibits(places: readonly PlaceExhibit[]) {
    clearPlaces();
    // Plinth order is curatorial, never interpreted as coordinates on the earth.
    places.slice(0, 6).forEach((place, index) => {
      const angle = index / 6 * Math.PI * 1.5 + Math.PI * 0.12;
      const x = 6.3 + Math.cos(angle) * 3.9;
      const z = -1.6 + Math.sin(angle) * 3.9;
      cylinder(x, 0.75, z, 0.46, 1.25, stone, placeGroup, 32);
      cylinder(x, 1.39, z, 0.52, 0.06, bronze, placeGroup, 32, false);
      const item = cylinder(x, 1.44, z, 0.5, 0.05, glow, placeGroup, 32, false);
      item.userData.place = place.id;
      interactive.push(item);
      placeMeshes.set(place.id, item);
      label(place.name, x, 1.52, z + 0.18, 1.55, placeGroup);
    });
  }
  function selectPlace(id: string | null) {
    for (const [placeId, item] of placeMeshes) {
      item.scale.setScalar(placeId === id ? 1.16 : 1);
      item.material = placeId === id ? bronze : glow;
    }
  }

  /* ------------------------------------------------------------------ camera */

  const views: Record<ExhibitionRoom, { position: number[]; target: number[] }> = {
    lobby: { position: [14.6, 8.9, 20.4], target: [0, 1.9, -1.2] },
    cinema: { position: [-4.2, 4.5, 6.6], target: [-4.8, 2.3, -3.7] },
    travel: { position: [11.0, 6.4, 8.8], target: [7.8, 2.65, -1.6] },
  };
  function fit(room: ExhibitionRoom) {
    const view = views[room];
    const narrow = container.clientWidth < 700;
    const compact = container.clientWidth < 900;
    const position = new THREE.Vector3(view.position[0], view.position[1], view.position[2]);
    const target = new THREE.Vector3(view.target[0], view.target[1], view.target[2]);
    if (compact) {
      if (room === 'cinema') { position.set(-5.2, 4.6, 6.4); target.set(-6.5, 2.3, -3.9); }
      if (room === 'travel') { position.set(10.4, 6.4, 8.6); target.set(6.4, 2.7, -1.6); }
    }
    if (narrow) {
      position.sub(target).multiplyScalar(room === 'lobby' ? 1.28 : 1.12).add(target);
      if (room === 'lobby') { position.y -= 1.6; target.y = 0.9; }
    }
    return { position, target };
  }
  gsap.ticker.lagSmoothing(0);
  function enter(room: ExhibitionRoom, done: () => void) {
    if (!alive) return;
    tween?.kill(); transitioning = true; cursorTarget.set(0, 0); lookOffset.set(0, 0);
    const view = fit(room);
    currentRoom = room;
    renderer.domElement.dataset.room = room;
    tween = gsap.timeline({ onComplete: () => { transitioning = false; done(); } });
    const duration = motion ? timing.camera : 0;
    tween.to(camera.position, { x: view.position.x, y: view.position.y, z: view.position.z, duration, ease: 'power3.inOut' }, 0);
    tween.to(lookAt, { x: view.target.x, y: view.target.y, z: view.target.z, duration, ease: 'power3.inOut' }, 0);
  }
  function intro() {
    const view = fit('lobby');
    camera.position.set(view.position.x * 1.55, view.position.y * 1.75, view.position.z * 1.55);
    lookAt.copy(view.target);
    if (!motion) { camera.position.copy(view.position); return; }
    transitioning = true;
    tween = gsap.timeline({ onComplete: () => { transitioning = false; } });
    tween.to(camera.position, {
      x: view.position.x, y: view.position.y, z: view.position.z,
      duration: 2.1, ease: 'power3.inOut',
    }, 0);
  }

  function resize() {
    const width = container.clientWidth, height = container.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height);
    composer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (!transitioning) {
      const view = fit(currentRoom);
      camera.position.copy(view.position);
      lookAt.copy(view.target);
    }
  }
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();
  intro();

  /* ------------------------------------------------------------------ input */

  function hit(event: PointerEvent) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    const hits = ray.intersectObjects(interactive, false);
    return hits.find((entry) => entry.object.userData.place && currentRoom === 'travel')
      ?? hits.find((entry) => entry.object.userData.room);
  }
  const roomFocus: Record<ExhibitionRoom, THREE.Vector3> = {
    lobby: new THREE.Vector3(0, 0.15, 0.4),
    cinema: new THREE.Vector3(-6.3, 0.15, -1.4),
    travel: new THREE.Vector3(6.3, 0.15, -1.4),
  };
  function pointerMove(event: PointerEvent) {
    if (transitioning) return;
    const item = hit(event);
    renderer.domElement.style.cursor = item ? 'pointer' : 'default';
    if (!coarse && motion && currentRoom === 'lobby') cursorTarget.set(pointer.x * 0.32, pointer.y * 0.22);
    const room = item?.object.userData.room as ExhibitionRoom | undefined;
    focusActive = Boolean(room);
    if (room) focusTarget.copy(roomFocus[room]);
  }
  function pointerLeave() {
    focusActive = false;
    renderer.domElement.style.cursor = 'default';
  }
  function pointerClick(event: PointerEvent) {
    if (transitioning) return;
    const item = hit(event);
    if (item?.object.userData.place && currentRoom === 'travel') callbacks.onPlace(item.object.userData.place as string);
    else if (item?.object.userData.room) callbacks.onRoom(item.object.userData.room as ExhibitionRoom);
  }
  function contextLost(event: Event) { event.preventDefault(); callbacks.onError(); }
  renderer.domElement.addEventListener('pointermove', pointerMove);
  renderer.domElement.addEventListener('pointerleave', pointerLeave);
  renderer.domElement.addEventListener('pointerup', pointerClick);
  renderer.domElement.addEventListener('webglcontextlost', contextLost);

  /* ------------------------------------------------------------------ loop */

  let last = 0;
  let flightPhase = 2.4;
  function render(time: number) {
    if (!alive || document.hidden || time - last < (coarse ? 32 : 16)) return;
    const delta = Math.min((time - last) / 1000, 0.05);
    last = time;
    if (motion && !transitioning) {
      globe.rotation.y += delta * 0.07;
      dust.rotation.y -= delta * 0.024;
      flightPhase += delta * 0.24;
      const orbitR = 3.15;
      const ax = Math.cos(flightPhase) * orbitR;
      const az = Math.sin(flightPhase) * (orbitR * 0.78);
      const ay = 4.95 + Math.sin(flightPhase * 2) * 0.16;
      airplane.position.set(ax, ay, az);
      const tx = -Math.sin(flightPhase) * orbitR;
      const tz = Math.cos(flightPhase) * (orbitR * 0.78);
      airplane.rotation.set(Math.cos(flightPhase * 2) * 0.05, Math.atan2(-tx, -tz), -0.18);
      lookOffset.lerp(cursorTarget, 0.025);
    }
    const wanted = focusActive ? 0.55 : 0;
    focusMat.opacity += (wanted - focusMat.opacity) * 0.12;
    if (focusActive) focusRing.position.lerp(focusTarget, 0.16);
    camera.lookAt(lookAt.x + lookOffset.x, lookAt.y + lookOffset.y, lookAt.z);
    composer.render();
  }
  renderer.setAnimationLoop(render);

  return {
    enter, setExhibits, selectPlace, showFilm,
    setMotion(enabled) {
      motion = enabled;
      if (!enabled) {
        cursorTarget.set(0, 0); lookOffset.set(0, 0);
        if (transitioning) tween?.progress(1);
      }
    },
    destroy() {
      alive = false; tween?.kill(); observer.disconnect(); renderer.setAnimationLoop(null);
      renderer.domElement.removeEventListener('pointermove', pointerMove);
      renderer.domElement.removeEventListener('pointerleave', pointerLeave);
      renderer.domElement.removeEventListener('pointerup', pointerClick);
      renderer.domElement.removeEventListener('webglcontextlost', contextLost);
      for (const geometry of geometries) geometry.dispose();
      for (const mat of materials) mat.dispose();
      for (const texture of textures) texture.dispose();
      environment.dispose();
      composer.dispose();
      keyLight.shadow.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
