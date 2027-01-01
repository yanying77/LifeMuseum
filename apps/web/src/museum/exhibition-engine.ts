import * as THREE from 'three';
import { gsap } from 'gsap';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { nativeTokens } from '@lifemuseum/design-tokens/native';
import type { ExhibitionRoom, LifeLightExhibit, PlaceExhibit } from './exhibition-model';
import { findCinemaLibraryEntry } from './cinema-library';
import { renderGlobeDiscoveryCanvases, WORLD_ATLAS_UNITS } from './world-atlas';

const palette = nativeTokens.dark.scene;
const timing = nativeTokens.dark.motion;

export interface ExhibitionEngine {
  enter(room: ExhibitionRoom, done: () => void): void;
  setMotion(enabled: boolean): void;
  setExhibits(places: readonly PlaceExhibit[]): void;
  setLights(lights: readonly LifeLightExhibit[]): void;
  setStudioArtworks(urls: readonly string[]): void;
  setHallActivity(counts: {
    cinema: number;
    novel?: number;
    music?: number;
    gaming?: number;
    travel: number;
    food?: number;
    lifelight: number;
    studio?: number;
  }): void;
  playOpeningCeremony(): void;
  selectPlace(id: string | null): void;
  selectActivity(id: string | null): void;
  showFilm(title: string | null, subtitle?: string | null): void;
  highlightRoom(room: ExhibitionRoom | null): void;
  destroy(): void;
}
interface SceneCallbacks {
  onRoom(room: ExhibitionRoom): void;
  onPlace(id: string): void;
  onActivity?(id: string): void;
  onHover?(room: ExhibitionRoom | null): void;
  onError(): void;
}

const FONT = '500 62px "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif';
const FONT_SUB = '400 28px "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif';

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function seededNoise(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** Procedural architectural basalt plaster & honed slate textures — zero network or external files. */
function createArchitecturalTexture(
  mode: 'wall' | 'floor',
  maxAnisotropy: number,
  repeatX: number,
  repeatY: number,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rand = seededNoise(mode === 'wall' ? 202612 : 918273);
    ctx.fillStyle = mode === 'wall' ? '#252c27' : '#1b231e';
    ctx.fillRect(0, 0, size, size);

    // Subtle architectural horizontal veining (smooth travertine/basalt, never blotchy spots)
    for (let i = 0; i < 180; i++) {
      const y = rand() * size;
      const h = 2 + rand() * (mode === 'wall' ? 14 : 10);
      const light = rand() > 0.52;
      const alpha = mode === 'wall' ? 0.008 + rand() * 0.012 : 0.007 + rand() * 0.011;
      ctx.fillStyle = light
        ? `rgba(215, 209, 187, ${alpha.toFixed(4)})`
        : `rgba(8, 12, 10, ${(alpha * 1.4).toFixed(4)})`;
      ctx.fillRect(0, y, size, h);
    }

    // Fine mineral micro-grain flecks
    for (let i = 0; i < 3200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const w = 1 + rand() * (mode === 'floor' ? 1.8 : 1.2);
      ctx.fillStyle = rand() > 0.65
        ? 'rgba(189, 151, 93, 0.032)'
        : 'rgba(242, 239, 229, 0.022)';
      ctx.fillRect(x, y, w, w);
    }

    // Subtle architectural stone joints
    ctx.strokeStyle = mode === 'wall' ? 'rgba(10, 14, 11, 0.32)' : 'rgba(10, 14, 11, 0.28)';
    ctx.lineWidth = 1.5;
    if (mode === 'wall') {
      for (const y of [128, 256, 384]) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
      }
    } else {
      for (const step of [128, 256, 384]) {
        ctx.beginPath();
        ctx.moveTo(step, 0); ctx.lineTo(step, size);
        ctx.moveTo(0, step); ctx.lineTo(size, step);
        ctx.stroke();
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  return texture;
}

function createLightBeamTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, 'rgba(242, 220, 182, 0)');
    gradient.addColorStop(0.14, 'rgba(242, 220, 182, 0.28)');
    gradient.addColorStop(0.45, 'rgba(242, 220, 182, 0.11)');
    gradient.addColorStop(0.84, 'rgba(242, 220, 182, 0.02)');
    gradient.addColorStop(1, 'rgba(242, 220, 182, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createMarqueeArtTexture(variant: 0 | 1): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 220;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = variant === 0 ? '#182420' : '#241816';
    ctx.fillRect(0, 0, 256, 220);
    ctx.strokeStyle = 'rgba(189, 151, 93, 0.72)';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, 228, 192);
    if (variant === 0) {
      const grad = ctx.createRadialGradient(128, 96, 12, 128, 96, 86);
      grad.addColorStop(0, '#f2dcb6');
      grad.addColorStop(0.55, '#658e81');
      grad.addColorStop(1, '#182420');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(128, 102, 58, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#141a17';
      ctx.fillRect(28, 126, 200, 66);
      ctx.fillStyle = 'rgba(242, 220, 182, 0.7)';
      ctx.fillRect(74, 154, 108, 4);
      ctx.fillRect(96, 168, 64, 3);
    } else {
      ctx.fillStyle = '#673e32';
      ctx.beginPath();
      ctx.arc(128, 114, 62, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#f2dcb6';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(128, 114, 42, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = 'rgba(242, 220, 182, 0.75)';
      ctx.fillRect(54, 134, 148, 3);
      ctx.fillRect(84, 152, 88, 3);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A sculptural dark-stone museum hall. No geographic texture, boundaries or positioned location data are drawn. */
export function createExhibitionEngine(container: HTMLElement, callbacks: SceneCallbacks): ExhibitionEngine {
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const lowTier = coarse || (container.clientWidth > 0 && container.clientWidth < 768);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0c0f0d');
  scene.fog = new THREE.Fog('#0c0f0d', 36, 84);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 150);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  const gl = renderer.getContext();
  const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
  const glRendererName = String(
    (dbg ? gl?.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER)) ?? '',
  );
  const isSoftwareGl = /swiftshader|llvmpipe|software|basic render/i.test(glRendererName);
  const perfLow = lowTier || isSoftwareGl;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, perfLow ? 1 : 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  renderer.domElement.dataset.room = 'lobby';
  container.appendChild(renderer.domElement);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.32;
  pmrem.dispose();

  let composer: EffectComposer | null = null;
  if (!isSoftwareGl) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType, samples: perfLow ? 0 : 2,
    }));
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), perfLow ? 0.18 : 0.28, 0.65, 0.88);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const interactive: THREE.Object3D[] = [];
  const placeMeshes = new Map<string, { crystal: THREE.Mesh; halo: THREE.Mesh }>();
  const activityMeshes = new Map<string, {
    core: THREE.Mesh;
    halo: THREE.Mesh;
    vitality: number;
    baseCoreEmissive: number;
    baseHaloOpacity: number;
  }>();
  let alive = true;
  let motion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let transitioning = false;
  let introPlaying = false;
  let currentRoom: ExhibitionRoom = 'lobby';
  let hoveredRoom: ExhibitionRoom | null = null;
  let externalHighlight: ExhibitionRoom | null = null;
  let tween: gsap.core.Timeline | null = null;
  const lookAt = new THREE.Vector3(0, 1.85, -1.1);
  const pointer = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  const cursorTarget = new THREE.Vector2();
  const lookOffset = new THREE.Vector2();
  let orbitYawTarget = 0;
  let orbitYaw = 0;
  let orbitPitchTarget = 0;
  let orbitPitch = 0;
  let dragStart: { x: number; y: number; yaw: number; pitch: number; moved: boolean } | null = null;
  const baseLobbyPos = new THREE.Vector3();
  const placeGroup = new THREE.Group();
  scene.add(placeGroup);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const wallTex = createArchitecturalTexture('wall', maxAniso, 3.2, 1.2);
  const floorTex = createArchitecturalTexture('floor', maxAniso, 4.5, 3.4);
  const beamTex = createLightBeamTexture();
  textures.add(wallTex);
  textures.add(floorTex);
  textures.add(beamTex);

  function material(color: THREE.ColorRepresentation, options: THREE.MeshStandardMaterialParameters = {}) {
    const result = new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.04, ...options });
    materials.add(result);
    return result;
  }
  function lacquer(color: THREE.ColorRepresentation, options: THREE.MeshPhysicalMaterialParameters = {}) {
    const result = new THREE.MeshPhysicalMaterial({
      color, roughness: 0.34, metalness: 0.55, envMapIntensity: 1.05, ...options,
    });
    materials.add(result);
    return result;
  }
  const dim = (hex: string, factor: number) => new THREE.Color(hex).multiplyScalar(factor);

  // Dark basalt architecture + brushed bronze + honed jade-slate floor
  const wall = material('#ffffff', { map: wallTex, roughness: 0.88, metalness: 0.04, envMapIntensity: 0.38 });
  const pilasterMat = material('#2e3630', { roughness: 0.78, metalness: 0.08, envMapIntensity: 0.45 });
  const floor = material('#ffffff', { map: floorTex, roughness: 0.42, metalness: 0.16, envMapIntensity: 0.65 });
  const stone = material('#323832', { roughness: 0.68, metalness: 0.08, envMapIntensity: 0.55 });
  const bronze = lacquer(palette.bronze, { metalness: 0.88, roughness: 0.32, envMapIntensity: 1.25 });
  const matteBronze = material(dim(palette.bronze, 0.58), { metalness: 0.42, roughness: 0.66, envMapIntensity: 0.55 });
  const dark = material('#161b17', { roughness: 0.76, metalness: 0.16, envMapIntensity: 0.55 });
  const leather = material('#221c18', { roughness: 0.58, metalness: 0.08, envMapIntensity: 0.5 });
  const velvet = material(dim(palette.velvet, 0.78), { roughness: 0.96, metalness: 0.0, envMapIntensity: 0.25 });
  const teal = lacquer('#3b6d62', { metalness: 0.28, roughness: 0.44, clearcoat: 0.22, clearcoatRoughness: 0.45, envMapIntensity: 0.95 });
  const ivory = material('#d8d0bc', { roughness: 0.55, metalness: 0.08, envMapIntensity: 0.6 });
  const screenMat = material('#f4e2c2', { roughness: 0.68, metalness: 0.02, emissive: '#f2dcb6', emissiveIntensity: 0.18 });
  const glow = material(palette.screen, { emissive: palette.screen, emissiveIntensity: 1.4, roughness: 1, metalness: 0 });
  const glowSoft = material(palette.screen, { emissive: palette.bronze, emissiveIntensity: 0.9, roughness: 0.8, metalness: 0.1 });
  const voidMat = material('#0d110e', { roughness: 0.9, metalness: 0.06 });
  const crystalIdle = new THREE.MeshStandardMaterial({
    color: palette.screen, emissive: palette.bronze, emissiveIntensity: 0.85, roughness: 0.25, metalness: 0.2,
  });
  const crystalActive = new THREE.MeshStandardMaterial({
    color: '#fff6e4', emissive: palette.screen, emissiveIntensity: 1.65, roughness: 0.15, metalness: 0.1,
  });
  materials.add(crystalIdle);
  materials.add(crystalActive);
  const shared = new Set<THREE.Material>([
    stone, wall, pilasterMat, floor, bronze, matteBronze, dark, leather, velvet, teal, ivory,
    screenMat, glow, glowSoft, voidMat, crystalIdle, crystalActive,
  ]);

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
  function lightCone(
    x: number, y: number, z: number,
    topR: number, bottomR: number, height: number,
    opacity = 0.08, parent: THREE.Object3D = scene,
  ) {
    const coneMat = new THREE.MeshBasicMaterial({
      map: beamTex,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    materials.add(coneMat);
    const cone = mesh(new THREE.CylinderGeometry(topR, bottomR, height, 32, 1, true), coneMat, x, y, z, parent, false);
    cone.renderOrder = 3;
    return cone;
  }

  /** Engraved enamel signage plate. */
  function label(
    value: string, x: number, y: number, z: number, width: number,
    parent: THREE.Object3D = scene, front = false, color: string = palette.screen, plate = true,
  ) {
    const probe = document.createElement('canvas').getContext('2d');
    if (!probe) return;
    probe.font = FONT;
    const measured = Math.ceil(probe.measureText(value).width);
    const padX = 56;
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(1024, Math.max(204, measured + padX * 2));
    canvas.height = 144;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (plate) {
      ctx.fillStyle = 'rgba(13,17,14,0.84)';
      roundRect(ctx, 0, 0, canvas.width, canvas.height, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(189,151,93,0.62)';
      ctx.lineWidth = 2.5;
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
    texture.anisotropy = Math.min(maxAniso, 8);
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
    const light = new THREE.SpotLight(color, intensity, 38, angle, 0.9, 1.45);
    light.position.set(x, y, z);
    light.target.position.set(tx, ty, tz);
    scene.add(light, light.target);
    return light;
  }

  // Gallery lighting architecture (slightly brighter honed ambiance + dynamic Light = Memory spotlights)
  const hemiLight = new THREE.HemisphereLight('#d4d8cc', '#121a16', 0.48);
  scene.add(hemiLight);
  const keyLight = new THREE.DirectionalLight('#f8e8ca', 1.48);
  keyLight.position.set(-12, 20, 14);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -21; keyLight.shadow.camera.right = 21;
  keyLight.shadow.camera.top = 21; keyLight.shadow.camera.bottom = -21;
  keyLight.shadow.camera.near = 1; keyLight.shadow.camera.far = 60;
  keyLight.shadow.normalBias = 0.04;
  keyLight.shadow.radius = 3;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#72b0a2', 0.88);
  rimLight.position.set(16, 8, -16);
  scene.add(rimLight);

  let hallActivity: {
    cinema: number;
    novel?: number;
    music?: number;
    gaming?: number;
    travel: number;
    food?: number;
    lifelight: number;
    studio?: number;
  } = {
    cinema: 0,
    novel: 0,
    music: 0,
    gaming: 0,
    travel: 0,
    food: 0,
    lifelight: 0,
    studio: 0,
  };
  let ceremonyLighting = false;

  /* ------------------------------------------------------------------ structure */

  // Architectural plinth & honed dark terrazzo floor
  block(0, -0.82, 0, 26.8, 1.3, 19.8, voidMat);
  block(0, -0.14, 0, 25.8, 0.08, 18.8, matteBronze, scene, false);
  block(0, -0.02, 0, 25.4, 0.18, 18.4, stone, scene, false);
  block(0, 0.1, 0, 25, 0.06, 18, floor, scene, false);

  // Inlaid hairline bronze tracks & directional foyer guide lines
  for (const x of [-9.5, -4.5, 0, 4.5, 9.5]) {
    const line = block(x, 0.134, 0, 0.022, 0.005, 17.4, matteBronze, scene, false);
    line.renderOrder = 1;
  }
  for (const z of [-6.5, -1.5, 3.6]) {
    block(0, 0.134, z, 24.2, 0.005, 0.022, matteBronze, scene, false);
  }
  // Entry steps with subtle bronze riser accents
  for (let i = 0; i < 4; i++) {
    const sy = -0.1 - i * 0.13;
    const sz = 9.58 + i * 0.52;
    const sw = 6.8 + i * 0.75;
    block(0, sy, sz, sw, 0.22, 0.56, dark, scene, false);
    block(0, sy + 0.115, sz + 0.265, sw - 0.1, 0.012, 0.02, i === 0 ? glowSoft : matteBronze, scene, false);
  }

  // Sculpted basalt side & rear walls with bronze pilasters and recessed cove lighting
  for (const x of [-12.2, 12.2]) {
    block(x, 2.9, 0, 0.44, 5.8, 18.4, wall);
    block(x, 0.34, 0, 0.54, 0.12, 18.4, matteBronze, scene, false);
    block(x, 0.2, 0, 0.58, 0.025, 17.8, glowSoft, scene, false);
    for (const z of [-7.2, -3.6, 0, 3.6, 7.2]) {
      block(x, 2.9, z, 0.7, 5.8, 0.64, pilasterMat);
      block(x, 0.88, z, 0.76, 0.08, 0.7, bronze, scene, false);
      block(x, 5.24, z, 0.76, 0.08, 0.7, bronze, scene, false);
    }
  }
  block(0, 2.9, -8.55, 25, 5.8, 0.44, wall);
  block(0, 0.34, -8.32, 25, 0.12, 0.18, matteBronze, scene, false);
  block(0, 0.2, -8.28, 23.8, 0.025, 0.03, glowSoft, scene, false);
  // Subtle architectural rear piers
  for (const x of [-10.8, -1.6, 1.8, 10.8]) {
    block(x, 2.9, -8.32, 0.58, 5.8, 0.5, pilasterMat);
    block(x, 5.24, -8.3, 0.64, 0.08, 0.56, bronze, scene, false);
  }
  block(0, 5.62, -8.22, 25.4, 0.32, 0.72, pilasterMat);
  for (const x of [-12.1, 12.1]) {
    block(x, 5.68, 0, 0.54, 0.24, 18.6, pilasterMat, scene, false);
  }
  block(0, 5.68, -8.5, 25, 0.24, 0.54, pilasterMat, scene, false);

  // Recessed warm amber architectural cove light strips
  for (const x of [-11.82, 11.82]) {
    block(x, 5.32, 0, 0.045, 0.038, 17.2, glow, scene, false);
  }
  block(0, 5.32, -8.22, 23.6, 0.038, 0.045, glow, scene, false);

  /* ------------------------------------------------------------------ foyer */

  const foyer = new THREE.Group();
  foyer.position.set(0, 0, 0.65);
  scene.add(foyer);
  cylinder(0, 0.15, 0, 1.82, 0.08, stone, foyer, 64, false);
  ring(1.78, 0.018, 0, 0.195, 0, foyer, bronze, Math.PI / 2, 0, 96);
  cylinder(0, 0.28, 0, 1.48, 0.18, dark, foyer, 64, false);
  ring(1.44, 0.015, 0, 0.38, 0, foyer, glowSoft, Math.PI / 2, 0, 96);
  // Fluted dark-bronze central column
  cylinder(0, 1.18, 0, 0.3, 1.65, dark, foyer, 24);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    block(Math.cos(a) * 0.3, 1.18, Math.sin(a) * 0.3, 0.04, 1.56, 0.04, matteBronze, foyer, false);
  }
  cylinder(0, 2.04, 0, 0.56, 0.06, bronze, foyer, 32, false);
  // Sculptural hovering celestial compass rings
  const foyerCompassOuter = ring(0.84, 0.02, 0, 2.52, 0, foyer, bronze, Math.PI / 2.2, 0, 96);
  const foyerCompassInner = ring(0.56, 0.015, 0, 2.52, 0, foyer, glowSoft, Math.PI / 3.4, 0.5, 72);
  mesh(new THREE.OctahedronGeometry(0.11, 0), glowSoft, 0, 2.52, 0, foyer, false);
  label('LifeMuseum', 0, 0.155, 2.38, 2.45, foyer);
  lightCone(0, 2.7, 0.65, 0.35, 2.0, 4.9, 0.065);

  // Gallery viewing bench positioned cleanly in front foyer axis
  const bench = new THREE.Group();
  bench.position.set(-0.05, 0, 7.65);
  scene.add(bench);
  mesh(new RoundedBoxGeometry(3.2, 0.16, 0.82, 2, 0.05), leather, 0, 0.62, 0, bench);
  block(0, 0.5, 0, 3.08, 0.06, 0.7, matteBronze, bench, false);
  for (const bx of [-1.28, 1.28]) {
    block(bx, 0.32, 0, 0.08, 0.42, 0.62, matteBronze, bench);
  }

  /* ------------------------------------------------------------------ cinema */

  const cinema = new THREE.Group();
  cinema.position.set(-6.3, 0, -2.3);
  scene.add(cinema);
  block(0, 0.2, 0, 8.6, 0.4, 7.4, dark, cinema);
  block(0, 0.42, -0.6, 8.2, 0.06, 6.2, velvet, cinema, false);
  // Acoustic slatted screen wall
  block(0, 2.45, -3.62, 8.6, 4.5, 0.26, dark, cinema);
  for (let i = 0; i < 32; i++) {
    block(-4.05 + i * 0.26, 2.35, -3.45, 0.05, 4.18, 0.055, matteBronze, cinema, false);
  }
  block(0, 2.66, -3.24, 6.12, 2.92, 0.14, voidMat, cinema);
  // Subtle brushed bronze frame around screen
  block(0, 4.13, -3.17, 6.16, 0.04, 0.08, bronze, cinema, false);
  block(0, 1.19, -3.17, 6.16, 0.04, 0.08, bronze, cinema, false);
  block(0, 2.66, -3.14, 5.54, 2.46, 0.05, screenMat, cinema, false);

  const screenProjection = new THREE.Group();
  cinema.add(screenProjection);
  function showFilm(title: string | null, subtitle?: string | null) {
    screenProjection.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose(); geometries.delete(object.geometry);
      if (object.material instanceof THREE.MeshBasicMaterial) {
        if (object.material.map) { object.material.map.dispose(); textures.delete(object.material.map); }
        object.material.dispose(); materials.delete(object.material);
      }
    });
    screenProjection.clear();

    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 456;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Warm cinema projection canvas tinted subtly by film artwork palette when matched
    const matchedFilm = title ? findCinemaLibraryEntry(null, title) : undefined;
    const bg = ctx.createRadialGradient(512, 228, 60, 512, 228, 560);
    if (matchedFilm) {
      bg.addColorStop(0, matchedFilm.palette[1]);
      bg.addColorStop(0.65, matchedFilm.palette[0]);
      bg.addColorStop(1, '#090b0f');
    } else {
      bg.addColorStop(0, '#f8ecd4');
      bg.addColorStop(0.75, '#eed9b4');
      bg.addColorStop(1, '#d8be92');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = matchedFilm ? `${matchedFilm.palette[2]}88` : 'rgba(20, 24, 18, 0.22)';
    ctx.lineWidth = 3;
    ctx.strokeRect(30, 28, canvas.width - 60, canvas.height - 56);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (title) {
      ctx.fillStyle = matchedFilm ? matchedFilm.palette[2] : 'rgba(92, 65, 34, 0.72)';
      ctx.font = '500 22px "Microsoft YaHei", "PingFang SC", sans-serif';
      ctx.fillText(
        matchedFilm ? `02 · 放映厅 · ${matchedFilm.genres.slice(0, 2).join(' / ')}` : '02 · 放映厅',
        canvas.width / 2,
        108,
      );

      const fontSize = title.length > 14 ? 46 : title.length > 8 ? 58 : 72;
      ctx.fillStyle = matchedFilm ? '#faf6ec' : '#151914';
      ctx.font = `600 ${fontSize}px "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif`;
      ctx.fillText(title, canvas.width / 2, 222, canvas.width - 140);

      if (matchedFilm?.tagline) {
        ctx.fillStyle = matchedFilm.palette[2];
        ctx.font = '400 24px "Microsoft YaHei", "PingFang SC", sans-serif';
        ctx.fillText(`“${matchedFilm.tagline}”`, canvas.width / 2, 294, canvas.width - 180);
      }

      if (subtitle) {
        ctx.fillStyle = matchedFilm ? 'rgba(244, 239, 229, 0.78)' : 'rgba(30, 35, 28, 0.66)';
        ctx.font = FONT_SUB;
        ctx.fillText(subtitle, canvas.width / 2, 354, canvas.width - 160);
      }
    } else {
      ctx.fillStyle = 'rgba(92, 65, 34, 0.6)';
      ctx.font = '500 22px "Microsoft YaHei", "PingFang SC", sans-serif';
      ctx.fillText('02 · 影视', canvas.width / 2, 146);

      ctx.fillStyle = '#151914';
      ctx.font = '600 84px "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif';
      ctx.fillText('放映厅', canvas.width / 2, 248);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(maxAniso, 8);
    textures.add(texture);
    const mat = new THREE.MeshBasicMaterial({ map: texture });
    materials.add(mat);
    mesh(new THREE.PlaneGeometry(5.52, 2.44), mat, 0, 2.66, -3.11, screenProjection, false);
  }
  showFilm(null);

  // Velvet curtain folds
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const fold = cylinder(side * (2.96 + i * 0.16), 2.66, -3.02, 0.14, 2.56, velvet, cinema, 12);
      fold.scale.z = 0.55;
    }
  }
  // Stage lip with bronze trim
  block(0, 0.55, -2.62, 7.9, 0.34, 1.3, velvet, cinema);
  block(0, 0.725, -1.97, 7.9, 0.02, 0.04, matteBronze, cinema, false);
  for (let i = 0; i < 2; i++) {
    block(0, 0.34 - i * 0.16, -1.9 + i * 0.34, 7.9, 0.16, 0.36, dark, cinema, false);
  }
  // Tiered stadium seating with matte bronze armrests (eliminates blown-out specular glare!)
  for (let row = 0; row < 3; row++) {
    const z = -1.1 + row * 1.35;
    block(0, 0.24 + row * 0.08, z, 7.8, 0.12, 1.2, voidMat, cinema, false);
    block(0, 0.305 + row * 0.08, z + 0.58, 7.6, 0.014, 0.026, glowSoft, cinema, false);
    for (let seat = 0; seat < 7; seat++) {
      const x = -3.15 + seat * 1.05;
      mesh(new RoundedBoxGeometry(0.64, 0.18, 0.68, 2, 0.06), velvet, x, 0.54 + row * 0.08, z, cinema);
      mesh(new RoundedBoxGeometry(0.66, 0.68, 0.13, 2, 0.05), velvet, x, 0.87 + row * 0.08, z + 0.3, cinema);
      for (const dx of [-0.39, 0.39]) {
        block(x + dx, 0.7 + row * 0.08, z, 0.1, 0.13, 0.7, matteBronze, cinema, false);
      }
    }
  }

  // Sleek roofline-mounted cinema projector housing + gentle warm projection beam
  block(0, 5.36, 2.72, 0.56, 0.24, 0.42, dark, cinema);
  cylinder(0, 5.34, 2.48, 0.085, 0.12, bronze, cinema, 20, false).rotation.x = Math.PI / 2;
  cylinder(0, 5.34, 2.41, 0.065, 0.02, glow, cinema, 20, false).rotation.x = Math.PI / 2;
  const projBeam = lightCone(0, 4.02, -0.35, 0.12, 1.75, 5.4, 0.045, cinema);
  projBeam.rotation.x = Math.PI / 2 + 0.44;

  // Entrance door frame & illuminated geometric marquee lightboxes
  block(-4.55, 1.32, 2.55, 1.32, 2.5, 0.05, voidMat, cinema, false);
  for (const x of [-5.22, -3.88]) {
    block(x, 1.35, 2.58, 0.13, 2.6, 0.14, bronze, cinema);
  }
  block(-4.55, 2.72, 2.58, 1.48, 0.15, 0.16, bronze, cinema, false);
  label('放映厅', -4.55, 3.08, 2.66, 1.08, cinema, true);
  for (const [index, py] of [2.05, 1.05].entries()) {
    block(-2.95, py, 2.6, 0.94, 0.82, 0.08, voidMat, cinema);
    block(-2.95, py, 2.64, 0.86, 0.74, 0.02, bronze, cinema, false);
    const posterTex = createMarqueeArtTexture(index === 0 ? 0 : 1);
    textures.add(posterTex);
    const posterMat = new THREE.MeshBasicMaterial({ map: posterTex });
    materials.add(posterMat);
    mesh(new THREE.PlaneGeometry(0.76, 0.64), posterMat, -2.95, py, 2.665, cinema, false);
  }
  hotspot(-6.3, 1.7, -2.3, 8.7, 4.8, 7.6, 'cinema');
  const screenLight = new THREE.PointLight('#f2dcb6', 8.5, 11, 2);
  screenLight.position.set(-6.3, 2.7, -2.8);
  scene.add(screenLight);

  /* ------------------------------------------------------------------ travel */

  const travel = new THREE.Group();
  travel.position.set(6.3, 0, -1.6);
  scene.add(travel);
  cylinder(0, 0.16, 0, 4.52, 0.12, dark, travel, 64, false);
  ring(4.46, 0.015, 0, 0.225, 0, travel, matteBronze, Math.PI / 2, 0, 128);
  cylinder(0, 0.27, 0, 4.1, 0.14, dark, travel, 64, false);
  cylinder(0, 0.42, 0, 3.7, 0.18, dark, travel, 64);
  ring(3.6, 0.028, 0, 0.525, 0, travel, bronze, Math.PI / 2, 0, 128);
  ring(1.62, 0.018, 0, 0.525, 0, travel, glowSoft, Math.PI / 2, 0, 96);
  cylinder(0, 0.95, 0, 1.5, 0.62, dark, travel, 48);
  cylinder(0, 1.29, 0, 1.58, 0.06, matteBronze, travel, 48, false);
  cylinder(0, 1.78, 0, 0.12, 0.96, bronze, travel, 24);
  label('旅游', 0, 0.528, 2.72, 1.85, travel);
  lightCone(6.3, 3.0, -1.6, 0.5, 2.7, 4.6, 0.065);

  // Sculptural illuminated celestial Earth globe inside brass armillary rings
  const globe = new THREE.Group();
  globe.position.set(0, 3.55, 0);
  globe.rotation.z = 0.22;
  travel.add(globe);
  const initialGlobeCanvases = renderGlobeDiscoveryCanvases([], 1024, 512);
  let hallGlobeColorTex = new THREE.CanvasTexture(initialGlobeCanvases.colorCanvas);
  hallGlobeColorTex.colorSpace = THREE.SRGBColorSpace;
  textures.add(hallGlobeColorTex);
  let hallGlobeEmissiveTex = new THREE.CanvasTexture(initialGlobeCanvases.emissiveCanvas);
  hallGlobeEmissiveTex.colorSpace = THREE.SRGBColorSpace;
  textures.add(hallGlobeEmissiveTex);
  const hallGlobeMat = new THREE.MeshStandardMaterial({
    map: hallGlobeColorTex,
    emissiveMap: hallGlobeEmissiveTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 1.35,
    roughness: 0.45,
    metalness: 0.16,
  });
  materials.add(hallGlobeMat);
  mesh(new THREE.SphereGeometry(1.72, 64, 40), hallGlobeMat, 0, 0, 0, globe);
  for (let i = 0; i < 8; i++) ring(1.736, 0.008, 0, 0, 0, globe, bronze, 0, i * Math.PI / 8, 72);
  for (const latitude of [-1, -0.5, 0, 0.5, 1]) {
    ring(Math.sqrt(Math.max(1.736 ** 2 - latitude ** 2, 0.001)), 0.008, 0, latitude, 0, globe, bronze, Math.PI / 2, 0, 72);
  }
  ring(1.75, 0.015, 0, 0, 0, globe, glow, Math.PI / 2, 0, 96);

  // Outer graduated brass meridian armature
  const armature = new THREE.Group();
  armature.position.copy(globe.position);
  armature.rotation.z = 0.22;
  travel.add(armature);
  ring(2.08, 0.044, 0, 0, 0, armature, bronze, 0, 0, 112);
  ring(2.14, 0.026, 0, 0, 0, armature, bronze, Math.PI / 2, 0, 112);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const tick = block(Math.cos(a) * 2.15, Math.sin(a) * 2.15, 0, 0.08, 0.022, 0.03, bronze, armature, false);
    tick.rotation.z = a;
  }

  // Sculptural aircraft + glowing segmented orbital flight trail
  const airplane = new THREE.Group();
  airplane.position.set(-2.9, 4.95, 2.0);
  airplane.rotation.set(0.05, -0.62, -0.2);
  travel.add(airplane);
  const fuselage = mesh(new THREE.CapsuleGeometry(0.115, 1.88, 10, 20), ivory, 0, 0, 0, airplane);
  fuselage.rotation.x = Math.PI / 2;
  const nose = mesh(new THREE.ConeGeometry(0.115, 0.38, 16), bronze, 0, 0, -1.12, airplane);
  nose.rotation.x = -Math.PI / 2;
  for (const side of [-1, 1]) {
    const sweptWing = mesh(new THREE.BoxGeometry(1.42, 0.042, 0.38), bronze, side * 0.7, -0.02, 0.08, airplane);
    sweptWing.rotation.y = side * -0.28;
    const winglet = mesh(new THREE.BoxGeometry(0.036, 0.2, 0.16), ivory, side * 1.36, 0.06, 0.26, airplane, false);
    winglet.rotation.z = side * -0.22;
    const beacon = mesh(new THREE.SphereGeometry(0.03, 8, 8), glow, side * 1.38, 0.15, 0.28, airplane, false);
    beacon.scale.set(1, 0.7, 1);
  }
  mesh(new THREE.BoxGeometry(0.96, 0.04, 0.24), ivory, 0, 0.02, 0.9, airplane);
  mesh(new THREE.BoxGeometry(0.05, 0.5, 0.3), bronze, 0, 0.27, 0.95, airplane);
  for (const x of [-0.66, 0.66]) {
    const engine = mesh(new THREE.CapsuleGeometry(0.082, 0.32, 6, 14), dark, x, -0.13, 0.06, airplane);
    engine.rotation.x = Math.PI / 2;
    mesh(new THREE.CylinderGeometry(0.086, 0.086, 0.022, 14), glow, x, -0.13, -0.12, airplane, false).rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 6; i++) {
    const porthole = mesh(new THREE.SphereGeometry(0.025, 8, 8), glow, 0, 0.048, 0.6 - i * 0.23, airplane, false);
    porthole.scale.set(1, 1, 0.5);
  }

  // Glowing dotted orbital flight arc trailing behind the aircraft
  const trailDots: THREE.Mesh[] = [];
  const trailGeo = new THREE.SphereGeometry(0.036, 8, 8);
  geometries.add(trailGeo);
  for (let i = 0; i < 14; i++) {
    const tMat = new THREE.MeshBasicMaterial({
      color: palette.screen,
      transparent: true,
      opacity: Math.max(0.08, 0.72 * (1 - i / 14)),
      depthWrite: false,
    });
    materials.add(tMat);
    const dot = new THREE.Mesh(trailGeo, tMat);
    dot.scale.setScalar(1 - i * 0.045);
    travel.add(dot);
    trailDots.push(dot);
  }
  hotspot(6.3, 2.4, -1.6, 8.8, 6.8, 8.6, 'travel');

  // Sparse warm dust motes around the armillary
  const dustGeometry = new THREE.BufferGeometry();
  const dustPositions = new Float32Array(96 * 3);
  for (let i = 0; i < 96; i++) {
    const radius = 2.45 + ((i * 37) % 100) / 100 * 1.25;
    const theta = (i * 2.399) % (Math.PI * 2);
    const phi = Math.acos(1 - 2 * (((i * 61) % 100) / 100));
    dustPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    dustPositions[i * 3 + 1] = radius * Math.cos(phi) * 0.62;
    dustPositions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
  }
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  geometries.add(dustGeometry);
  const dustMaterial = new THREE.PointsMaterial({
    color: palette.screen, size: 0.034, transparent: true, opacity: 0.54,
    depthWrite: false, sizeAttenuation: true,
  });
  materials.add(dustMaterial);
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  dust.position.copy(globe.position);
  travel.add(dust);

  /* ------------------------------------------------------------------ 03 novel study & 04 music vinyl lounge */

  const library = new THREE.Group();
  library.position.set(-7.6, 0, 5.5);
  scene.add(library);
  block(0, 1.28, 0, 3.74, 2.36, 0.52, dark, library);
  block(0, 1.28, -0.22, 3.54, 2.22, 0.24, voidMat, library, false);
  block(0, 2.48, 0.16, 3.84, 0.06, 0.88, matteBronze, library, false);
  for (const y of [0.34, 1.14, 1.94]) {
    block(0, y, 0.28, 3.62, 0.06, 0.84, matteBronze, library, false);
    block(0, y + 0.72, 0.34, 3.4, 0.015, 0.02, glowSoft, library, false);
    for (let i = 0; i < 15; i++) {
      const bookMat = i % 4 === 0 ? velvet : i % 4 === 1 ? ivory : i % 4 === 2 ? teal : stone;
      const spine = block(-1.55 + i * 0.22, y + 0.33, 0.2, 0.145, 0.46 + (i % 3) * 0.1, 0.42, bookMat, library, false);
      spine.rotation.z = i % 5 === 0 ? 0.07 : 0;
    }
  }
  block(0, 2.42, 0.56, 3.6, 0.025, 0.035, glow, library, false);
  label('小说书房', 0, 0.148, 1.18, 1.68, library);
  lightCone(-7.6, 2.72, 5.55, 0.34, 1.85, 3.8, 0.048);
  hotspot(-7.6, 1.35, 5.55, 4.2, 2.9, 1.9, 'novel');

  const music = new THREE.Group();
  music.position.set(-2.6, 0, 5.9);
  scene.add(music);
  block(0, 0.62, 0, 2.94, 1.1, 1.52, dark, music);
  block(0, 1.18, 0, 2.98, 0.05, 1.56, matteBronze, music, false);
  const vinylPlatter = new THREE.Group();
  vinylPlatter.position.set(-0.22, 1.24, 0);
  music.add(vinylPlatter);
  cylinder(0, 0, 0, 0.62, 0.04, bronze, vinylPlatter, 48, false);
  cylinder(0, 0.03, 0, 0.56, 0.016, voidMat, vinylPlatter, 48, false);
  ring(0.42, 0.006, 0, 0.042, 0, vinylPlatter, matteBronze, Math.PI / 2, 0, 48);
  cylinder(0, 0.04, 0, 0.18, 0.016, velvet, vinylPlatter, 32, false);
  block(0.12, 0.045, 0, 0.06, 0.012, 0.014, glowSoft, vinylPlatter, false);
  // Tonearm
  cylinder(0.76, 1.26, -0.35, 0.09, 0.12, bronze, music, 16, false);
  block(0.54, 1.32, -0.02, 0.04, 0.03, 0.84, ivory, music, false).rotation.y = 0.48;
  for (const x of [-1.05, 1.05]) {
    block(x, 1.02, -0.82, 0.54, 1.84, 0.48, dark, music);
    block(x, 1.95, -0.82, 0.56, 0.04, 0.5, matteBronze, music, false);
    for (let i = 0; i < 3; i++) {
      cylinder(x, 0.46 + i * 0.54, -0.56, i === 2 ? 0.12 : 0.18, 0.04, voidMat, music, 24, false).rotation.x = Math.PI / 2;
      ring(i === 2 ? 0.12 : 0.18, 0.012, x, 0.46 + i * 0.54, -0.54, music, bronze, 0, 0, 32);
    }
  }
  label('音乐唱片', 0, 0.148, 1.26, 1.68, music);
  lightCone(-2.6, 2.58, 5.9, 0.32, 1.65, 3.6, 0.048);
  hotspot(-2.6, 1.18, 5.9, 3.6, 2.5, 2.3, 'music');

  /* ------------------------------------------------------------------ lifelight */

  const lifelight = new THREE.Group();
  lifelight.position.set(7.8, 0, 5.2);
  lifelight.rotation.y = -0.34;
  scene.add(lifelight);
  block(0, 0.19, 0, 4.72, 0.18, 1.82, dark, lifelight);
  block(0, 0.285, 0, 4.78, 0.025, 1.88, matteBronze, lifelight, false);
  // Dark basalt monolith housing the 4x3 dual-axis light-wall matrix
  block(0, 1.72, -0.18, 4.32, 2.86, 0.3, dark, lifelight);
  block(0, 3.17, -0.18, 4.4, 0.05, 0.36, bronze, lifelight, false);
  block(0, 0.3, -0.18, 4.4, 0.05, 0.36, bronze, lifelight, false);
  for (const sx of [-2.17, 2.17]) {
    block(sx, 1.72, -0.18, 0.05, 2.9, 0.36, bronze, lifelight, false);
  }
  // Recessed bronze channel mullions separating Sports / Talent / Learning columns
  for (const mx of [-0.95, 0.95]) {
    block(mx, 1.72, -0.02, 0.018, 2.66, 0.025, matteBronze, lifelight, false);
  }
  const socketCols = [-1.46, -0.49, 0.49, 1.46];
  const socketRows = [2.44, 1.72, 1.0];
  for (const sy of socketRows) {
    for (const sx of socketCols) {
      ring(0.24, 0.014, sx, sy, -0.022, lifelight, matteBronze, 0, 0, 36);
      cylinder(sx, sy, -0.032, 0.22, 0.014, voidMat, lifelight, 28, false).rotation.x = Math.PI / 2;
    }
  }
  const lightWallGroup = new THREE.Group();
  lifelight.add(lightWallGroup);
  label('生命之光', 0, 0.148, 1.56, 1.9, lifelight);
  lightCone(7.8, 3.0, 5.2, 0.36, 1.95, 4.2, 0.052);
  hotspot(7.8, 1.75, 5.2, 5.0, 3.6, 2.8, 'lifelight');

  /* ------------------------------------------------------------------ studio gallery (09 art / 10 photography) */

  const studio = new THREE.Group();
  studio.position.set(2.45, 0, 5.55);
  studio.rotation.y = -0.12;
  scene.add(studio);
  // Honed dark-stone gallery plinth & exhibition wall
  block(0, 0.19, 0, 3.88, 0.18, 1.48, dark, studio);
  block(0, 0.285, 0, 3.94, 0.025, 1.54, matteBronze, studio, false);
  block(0, 1.66, -0.14, 3.62, 2.74, 0.28, dark, studio);
  block(0, 3.05, -0.14, 3.7, 0.05, 0.34, bronze, studio, false);
  // Overhead gallery track lamp bar
  block(0, 2.82, 0.16, 3.24, 0.04, 0.04, bronze, studio, false);
  block(0, 2.8, 0.17, 3.16, 0.018, 0.02, glowSoft, studio, false);
  // Three museum-matted exhibition frames (ivory mat + real user photography/artworks when curated!)
  const studioFrameXs = [-1.1, 0, 1.1];
  const studioCanvasMeshes: { mesh: THREE.Mesh; fallback: THREE.Material; width: number; height: number }[] = [];
  const studioDynamicTextures: THREE.Texture[] = [];
  for (const [idx, fx] of studioFrameXs.entries()) {
    const fw = idx === 1 ? 0.96 : 0.78;
    const fh = idx === 1 ? 1.24 : 1.02;
    // Outer brass gallery frame
    block(fx, 1.66, 0.02, fw + 0.08, fh + 0.08, 0.04, bronze, studio, false);
    // Ivory museum acid-free mat board
    block(fx, 1.66, 0.036, fw, fh, 0.024, ivory, studio, false);
    // Inner exhibition canvas (displays real user artworks when available, quiet matte canvas when empty)
    const artMat = idx === 0 ? teal : idx === 1 ? velvet : stone;
    const canvasW = fw - 0.18;
    const canvasH = fh - 0.24;
    const canvasPlane = mesh(new THREE.PlaneGeometry(canvasW, canvasH), artMat, fx, 1.69, 0.052, studio, false);
    studioCanvasMeshes.push({ mesh: canvasPlane, fallback: artMat, width: canvasW, height: canvasH });
  }
  let studioArtGeneration = 0;
  function clearStudioArtTextures() {
    for (const tex of studioDynamicTextures) {
      tex.dispose();
      textures.delete(tex);
    }
    studioDynamicTextures.length = 0;
    for (const slot of studioCanvasMeshes) {
      if (!Array.isArray(slot.mesh.material) && !shared.has(slot.mesh.material)) {
        slot.mesh.material.dispose();
        materials.delete(slot.mesh.material);
      }
      slot.mesh.material = slot.fallback;
    }
  }
  function setStudioArtworks(urls: readonly string[]) {
    studioArtGeneration += 1;
    const gen = studioArtGeneration;
    clearStudioArtTextures();
    // Center frame gets featured work #0, left frame gets #1, right frame gets #2
    const slotOrder = [1, 0, 2];
    urls.slice(0, 3).forEach((url, index) => {
      const slot = studioCanvasMeshes[slotOrder[index]!];
      if (!slot) return;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (!alive || gen !== studioArtGeneration) return;
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = Math.round(512 * (slot.height / slot.width));
        const ctx = c.getContext('2d');
        if (!ctx) return;
        const imgRatio = (img.naturalWidth || 4) / (img.naturalHeight || 3);
        const boxRatio = c.width / c.height;
        let dw = c.width;
        let dh = c.height;
        let dx = 0;
        let dy = 0;
        if (imgRatio > boxRatio) {
          dw = c.height * imgRatio;
          dx = -(dw - c.width) / 2;
        } else {
          dh = c.width / imgRatio;
          dy = -(dh - c.height) / 2;
        }
        ctx.drawImage(img, dx, dy, dw, dh);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(maxAniso, 8);
        textures.add(tex);
        studioDynamicTextures.push(tex);
        const mat = new THREE.MeshStandardMaterial({
          color: '#d6d2c8',
          map: tex,
          roughness: 0.88,
          metalness: 0.0,
          emissive: '#000000',
          emissiveIntensity: 0,
        });
        materials.add(mat);
        slot.mesh.material = mat;
      };
      img.src = url;
    });
  }
  label('光影画廊', 0, 0.148, 1.28, 1.85, studio);
  lightCone(2.45, 2.9, 5.55, 0.32, 1.7, 3.9, 0.048);
  hotspot(2.45, 1.66, 5.55, 4.1, 3.4, 2.3, 'studio');

  /* ------------------------------------------------------------------ 05 gaming arcade & cartridge showcase */

  const gaming = new THREE.Group();
  gaming.position.set(0.1, 0, -6.95);
  scene.add(gaming);
  // Dark basalt plinth framed cleanly between rear architectural pilasters (-1.6..+1.8)
  block(0, 0.19, 0, 3.05, 0.18, 1.72, dark, gaming);
  block(0, 0.285, 0, 3.12, 0.025, 1.78, matteBronze, gaming, false);

  // Retro-luxury museum arcade cabinet
  const cab = new THREE.Group();
  cab.position.set(-0.56, 0.28, -0.08);
  gaming.add(cab);
  block(0, 1.06, 0, 1.12, 2.12, 0.94, dark, cab);
  block(-0.58, 1.12, 0.04, 0.06, 2.24, 1.02, matteBronze, cab, false);
  block(0.58, 1.12, 0.04, 0.06, 2.24, 1.02, matteBronze, cab, false);
  // Illuminated marquee crown
  const arcadeCyan = material('#54e8ff', { emissive: '#54e8ff', emissiveIntensity: 1.1, roughness: 0.3, metalness: 0.1 });
  block(0, 2.04, 0.42, 1.04, 0.24, 0.16, voidMat, cab);
  block(0, 2.04, 0.51, 0.94, 0.16, 0.02, arcadeCyan, cab, false);
  // Recessed CRT screen with pixel-art shader-like canvas
  const crtCanvas = document.createElement('canvas');
  crtCanvas.width = 256;
  crtCanvas.height = 192;
  const crtCtx = crtCanvas.getContext('2d');
  if (crtCtx) {
    const bg = crtCtx.createRadialGradient(128, 96, 12, 128, 96, 128);
    bg.addColorStop(0, '#183848');
    bg.addColorStop(1, '#080e16');
    crtCtx.fillStyle = bg;
    crtCtx.fillRect(0, 0, 256, 192);
    crtCtx.strokeStyle = 'rgba(84, 232, 255, 0.45)';
    crtCtx.lineWidth = 3;
    crtCtx.strokeRect(10, 10, 236, 172);
    crtCtx.fillStyle = '#54e8ff';
    crtCtx.font = '600 20px monospace';
    crtCtx.textAlign = 'center';
    crtCtx.fillText('05 · ARCADE', 128, 66);
    crtCtx.fillStyle = '#ffd670';
    crtCtx.font = '600 28px "Microsoft YaHei", sans-serif';
    crtCtx.fillText('游戏收藏室', 128, 114);
    crtCtx.fillStyle = 'rgba(104, 234, 184, 0.85)';
    crtCtx.fillRect(68, 138, 120, 6);
  }
  const crtTex = new THREE.CanvasTexture(crtCanvas);
  crtTex.colorSpace = THREE.SRGBColorSpace;
  textures.add(crtTex);
  const crtMat = new THREE.MeshBasicMaterial({ map: crtTex });
  materials.add(crtMat);
  block(0, 1.44, 0.44, 0.98, 0.78, 0.14, voidMat, cab);
  const crtPlane = mesh(new THREE.PlaneGeometry(0.86, 0.64), crtMat, 0, 1.44, 0.525, cab, false);
  crtPlane.rotation.x = -0.06;
  // Control deck + joystick + glowing arcade buttons
  block(0, 0.95, 0.52, 1.08, 0.12, 0.44, leather, cab);
  cylinder(-0.28, 1.08, 0.56, 0.02, 0.14, bronze, cab, 12, false);
  mesh(new THREE.SphereGeometry(0.055, 12, 12), glow, -0.28, 1.17, 0.56, cab, false);
  for (let b = 0; b < 4; b++) {
    cylinder(0.04 + b * 0.11, 1.02, 0.54 + (b % 2) * 0.06, 0.036, 0.03, b % 2 === 0 ? arcadeCyan : glow, cab, 14, false);
  }

  // Collector Cartridge Vitrine pedestal beside the cabinet
  const vitrine = new THREE.Group();
  vitrine.position.set(0.76, 0.28, 0.02);
  gaming.add(vitrine);
  block(0, 0.54, 0, 1.12, 1.08, 0.72, dark, vitrine);
  block(0, 1.1, 0, 1.18, 0.05, 0.78, bronze, vitrine, false);
  const cartMats = [arcadeCyan, glowSoft, velvet, teal];
  for (let c = 0; c < 4; c++) {
    const cx = -0.36 + c * 0.24;
    block(cx, 1.38, 0, 0.15, 0.44, 0.08, dark, vitrine);
    block(cx, 1.42, 0.045, 0.11, 0.26, 0.014, cartMats[c % cartMats.length]!, vitrine, false);
    block(cx, 1.15, 0, 0.13, 0.05, 0.05, bronze, vitrine, false);
  }
  label('游戏卡带', 0, 0.148, 1.24, 1.72, gaming);
  lightCone(0.1, 3.05, -6.95, 0.34, 1.75, 4.3, 0.05);
  hotspot(0.1, 1.55, -6.95, 3.4, 3.1, 2.2, 'gaming');

  /* ------------------------------------------------------------------ 11 food culinary tasting counter */

  const food = new THREE.Group();
  food.position.set(-10.72, 0, 3.35);
  food.rotation.y = Math.PI / 2;
  scene.add(food);
  // Honed dark-stone counter plinth + warm oak-bronze tasting table
  block(0, 0.19, 0, 2.66, 0.18, 1.24, dark, food);
  block(0, 0.285, 0, 2.72, 0.025, 1.3, matteBronze, food, false);
  block(0, 0.74, -0.05, 2.42, 0.74, 0.88, dark, food);
  block(0, 1.14, -0.05, 2.52, 0.06, 0.98, matteBronze, food, false);
  // Illuminated spice & ceramics backboard
  block(0, 1.98, -0.44, 2.48, 1.56, 0.14, dark, food);
  block(0, 2.78, -0.44, 2.54, 0.05, 0.2, bronze, food, false);
  block(0, 2.22, -0.34, 2.26, 0.04, 0.22, bronze, food, false);
  block(0, 2.18, -0.34, 2.18, 0.018, 0.02, glowSoft, food, false);
  // Hand-thrown ceramic tasting plates + brass cloche dome + teapot on counter
  cylinder(-0.74, 1.2, 0.04, 0.26, 0.035, ivory, food, 32, false);
  cylinder(-0.74, 1.225, 0.04, 0.18, 0.02, velvet, food, 24, false);
  cylinder(0, 1.2, 0.02, 0.3, 0.035, ivory, food, 32, false);
  // Domed brushed-brass chef's cloche
  const cloche = mesh(new THREE.SphereGeometry(0.24, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), bronze, 0, 1.21, 0.02, food);
  cloche.castShadow = true;
  mesh(new THREE.SphereGeometry(0.038, 12, 12), glow, 0, 1.46, 0.02, food, false);
  // Celadon tasting bowl + porcelain teapot
  cylinder(0.74, 1.22, 0.06, 0.2, 0.07, teal, food, 28, false);
  cylinder(0.68, 2.38, -0.32, 0.12, 0.24, ivory, food, 20, false);
  cylinder(-0.62, 2.36, -0.32, 0.11, 0.2, teal, food, 20, false);
  cylinder(0, 2.4, -0.32, 0.13, 0.28, velvet, food, 20, false);
  label('风味手帐', 0, 0.148, 1.05, 1.62, food);
  lightCone(-10.72, 2.95, 3.35, 0.3, 1.55, 4.1, 0.048);
  hotspot(-10.72, 1.45, 3.35, 2.1, 3.0, 2.9, 'food');

  /* ------------------------------------------------------------------ light */

  const cinemaSpot = spotlight(-6.3, 5.4, -4.6, -6.3, 2.0, -2.8, '#f5e2c0', 38, 0.52);
  const travelSpot = spotlight(3.6, 7.2, 2.0, 6.3, 3.4, -1.6, '#f5e2c0', 52, 0.46);
  const lifelightSpot = spotlight(5.4, 6.2, 8.6, 7.8, 1.75, 5.2, '#f4e0bc', 34, 0.48);
  const studioSpot = spotlight(1.4, 5.8, 8.8, 2.45, 1.66, 5.55, '#eef3fa', 24, 0.5);
  const novelSpot = spotlight(-8.4, 5.4, 8.8, -7.6, 1.4, 5.55, '#f5dfb2', 26, 0.52);
  const musicSpot = spotlight(-3.2, 5.4, 9.2, -2.6, 1.2, 5.85, '#dfccff', 26, 0.5);
  const gamingSpot = spotlight(0.2, 5.8, -3.2, 0.1, 1.5, -6.95, '#9eeeff', 28, 0.5);
  const foodSpot = spotlight(-7.2, 5.4, 3.6, -10.72, 1.4, 3.35, '#ffcca0', 26, 0.5);
  const foyerLight = new THREE.PointLight('#f2dcb6', 14, 16, 2);
  foyerLight.position.set(0, 4.8, 0.65);
  scene.add(foyerLight);

  // Subtle floor focus ring tracking hovered wing
  const focusMat = new THREE.MeshBasicMaterial({ color: palette.screen, transparent: true, opacity: 0, depthWrite: false });
  materials.add(focusMat);
  const focusRing = mesh(new THREE.RingGeometry(2.55, 2.63, 96), focusMat, 0, 0.15, 0, scene, false);
  focusRing.rotation.x = -Math.PI / 2;
  const focusTarget = new THREE.Vector3(0, 0.15, 0);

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
  const atlasCoordsById = new Map(
    WORLD_ATLAS_UNITS.filter((u) => u.coordinates).map((u) => [u.id, u.coordinates!]),
  );

  function setExhibits(places: readonly PlaceExhibit[]) {
    clearPlaces();
    // Illuminate the 3D Hall's centerpiece globe to mirror the user's real explored cities!
    const illum = places
      .map((place) => atlasCoordsById.get(place.id))
      .filter((coord): coord is NonNullable<typeof coord> => coord !== undefined)
      .map((coord) => ({ lat: coord.lat, lng: coord.lng, kind: 'visited' as const }));
    const nextCanvases = renderGlobeDiscoveryCanvases(illum, 1024, 512);
    const nextColor = new THREE.CanvasTexture(nextCanvases.colorCanvas);
    nextColor.colorSpace = THREE.SRGBColorSpace;
    const nextEmissive = new THREE.CanvasTexture(nextCanvases.emissiveCanvas);
    nextEmissive.colorSpace = THREE.SRGBColorSpace;
    hallGlobeMat.map = nextColor;
    hallGlobeMat.emissiveMap = nextEmissive;
    hallGlobeMat.needsUpdate = true;
    textures.delete(hallGlobeColorTex);
    textures.delete(hallGlobeEmissiveTex);
    hallGlobeColorTex.dispose();
    hallGlobeEmissiveTex.dispose();
    hallGlobeColorTex = nextColor;
    hallGlobeEmissiveTex = nextEmissive;
    textures.add(hallGlobeColorTex);
    textures.add(hallGlobeEmissiveTex);

    // Curatorial arc flanking left/right of the rotunda, keeping the front "旅游" nameplate unobstructed.
    const slots = [0.16, -0.14, 0.84, 1.14, -0.42, 1.42];
    places.slice(0, slots.length).forEach((place, index) => {
      const angle = slots[index]! * Math.PI;
      const x = 6.3 + Math.cos(angle) * 3.92;
      const z = -1.6 + Math.sin(angle) * 3.92;
      cylinder(x, 0.72, z, 0.42, 1.18, dark, placeGroup, 32);
      cylinder(x, 1.33, z, 0.48, 0.05, bronze, placeGroup, 32, false);
      const crystal = mesh(new THREE.OctahedronGeometry(0.22, 0), crystalIdle, x, 1.62, z, placeGroup, false);
      crystal.userData.place = place.id;
      const haloMat = new THREE.MeshBasicMaterial({
        color: palette.screen, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
      });
      materials.add(haloMat);
      const halo = mesh(new THREE.RingGeometry(0.56, 0.64, 48), haloMat, x, 0.16, z, placeGroup, false);
      halo.rotation.x = -Math.PI / 2;
      interactive.push(crystal);
      placeMeshes.set(place.id, { crystal, halo });
      label(place.name, x, 1.4, z + 0.2, 1.5, placeGroup);
    });
  }
  function selectPlace(id: string | null) {
    for (const [placeId, entry] of placeMeshes) {
      const active = placeId === id;
      entry.crystal.scale.setScalar(active ? 1.24 : 1);
      entry.crystal.material = active ? crystalActive : crystalIdle;
      if (entry.halo.material instanceof THREE.MeshBasicMaterial) {
        entry.halo.material.opacity = active ? 0.72 : 0;
      }
    }
  }

  function clearLights() {
    lightWallGroup.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose(); geometries.delete(object.geometry);
      if (!Array.isArray(object.material) && !shared.has(object.material)) {
        if (object.material instanceof THREE.MeshBasicMaterial && object.material.map) {
          object.material.map.dispose(); textures.delete(object.material.map);
        }
        object.material.dispose(); materials.delete(object.material);
      }
    });
    lightWallGroup.clear();
    activityMeshes.clear();
    for (let i = interactive.length - 1; i >= 0; i--) {
      if (interactive[i]?.userData.activity) interactive.splice(i, 1);
    }
  }

  function setLights(lights: readonly LifeLightExhibit[]) {
    clearLights();
    const maxSlots = socketCols.length * socketRows.length;
    lights.slice(0, maxSlots).forEach((item, index) => {
      const col = index % socketCols.length;
      const row = Math.floor(index / socketCols.length);
      const sx = socketCols[col]!;
      const sy = socketRows[row]!;

      const coreRadius = 0.062 + item.historicalPresence * 0.088;
      const baseCoreEmissive = item.historicalPresence > 0
        ? 0.65 + item.historicalPresence * 1.15
        : 0.34;
      const coreColor = item.hallCode === 'sports'
        ? '#f3dfc0'
        : item.hallCode === 'talent'
          ? '#f0d2a8'
          : '#d9ede4';
      const coreMat = new THREE.MeshStandardMaterial({
        color: coreColor,
        emissive: item.historicalPresence > 0 ? palette.screen : palette.bronze,
        emissiveIntensity: baseCoreEmissive,
        roughness: 0.22,
        metalness: 0.1,
      });
      materials.add(coreMat);
      const core = mesh(new THREE.SphereGeometry(coreRadius, 24, 24), coreMat, sx, sy, 0.03, lightWallGroup, false);
      core.userData.activity = item.id;
      interactive.push(core);

      const baseHaloOpacity = 0.16 + item.currentVitality * 0.72;
      const haloColor = item.currentVitality >= 0.45 ? '#8fc0b0' : palette.bronze;
      const haloMat = new THREE.MeshBasicMaterial({
        color: haloColor,
        transparent: true,
        opacity: baseHaloOpacity,
        depthWrite: false,
      });
      materials.add(haloMat);
      const halo = ring(
        0.165 + item.currentVitality * 0.055,
        0.015,
        sx,
        sy,
        0.018,
        lightWallGroup,
        haloMat,
        0,
        0,
        40,
      );

      label(item.name, sx, sy - 0.32, 0.01, 0.78, lightWallGroup, true, palette.text, false);
      activityMeshes.set(item.id, {
        core,
        halo,
        vitality: item.currentVitality,
        baseCoreEmissive,
        baseHaloOpacity,
      });
    });
  }

  function selectActivity(id: string | null) {
    for (const [activityId, entry] of activityMeshes) {
      const active = activityId === id;
      entry.core.scale.setScalar(active ? 1.24 : 1);
      if (entry.core.material instanceof THREE.MeshStandardMaterial) {
        entry.core.material.emissiveIntensity = active ? entry.baseCoreEmissive + 0.55 : entry.baseCoreEmissive;
      }
      if (entry.halo.material instanceof THREE.MeshBasicMaterial) {
        entry.halo.material.opacity = active ? Math.min(1, entry.baseHaloOpacity + 0.28) : entry.baseHaloOpacity;
      }
    }
  }

  /* ------------------------------------------------------------------ camera */

  const views: Record<ExhibitionRoom, { position: number[]; target: number[] }> = {
    lobby: { position: [14.4, 9.0, 20.2], target: [0, 1.85, -1.1] },
    cinema: { position: [-4.2, 4.45, 6.55], target: [-4.95, 2.35, -3.7] },
    novel: { position: [-8.9, 2.55, 11.85], target: [-6.1, 1.38, 5.55] },
    music: { position: [-3.55, 2.55, 10.65], target: [-1.85, 1.18, 5.8] },
    gaming: { position: [0.85, 2.65, -1.75], target: [0.65, 1.55, -6.95] },
    travel: { position: [10.9, 6.35, 8.75], target: [7.65, 2.7, -1.6] },
    food: { position: [-5.35, 2.6, 4.35], target: [-10.72, 1.42, 3.95] },
    lifelight: { position: [5.85, 2.65, 10.65], target: [8.85, 1.68, 5.55] },
    studio: { position: [1.15, 2.55, 10.45], target: [3.2, 1.66, 5.55] },
  };
  function fit(room: ExhibitionRoom) {
    const view = views[room];
    const narrow = container.clientWidth < 700;
    const compact = container.clientWidth < 900;
    const position = new THREE.Vector3(view.position[0], view.position[1], view.position[2]);
    const target = new THREE.Vector3(view.target[0], view.target[1], view.target[2]);
    if (compact) {
      if (room === 'cinema') { position.set(-5.2, 4.6, 6.4); target.set(-6.4, 2.35, -3.9); }
      if (room === 'novel') { position.set(-8.1, 2.55, 10.85); target.set(-7.6, 1.35, 5.5); }
      if (room === 'music') { position.set(-2.95, 2.65, 10.85); target.set(-2.6, 1.18, 5.8); }
      if (room === 'gaming') { position.set(0.15, 2.7, -1.65); target.set(0.1, 1.55, -6.95); }
      if (room === 'travel') { position.set(10.3, 6.35, 8.6); target.set(6.4, 2.7, -1.6); }
      if (room === 'food') { position.set(-5.65, 2.65, 3.75); target.set(-10.72, 1.38, 3.35); }
      if (room === 'lifelight') { position.set(6.15, 2.75, 10.9); target.set(7.8, 1.68, 5.2); }
      if (room === 'studio') { position.set(1.8, 2.6, 10.6); target.set(2.45, 1.66, 5.55); }
    }
    if (narrow) {
      position.sub(target).multiplyScalar(room === 'lobby' ? 1.46 : 1.15).add(target);
      if (room === 'lobby') { position.y -= 1.05; target.y = 1.05; }
    }
    return { position, target };
  }
  gsap.ticker.lagSmoothing(0);
  function enter(room: ExhibitionRoom, done: () => void) {
    if (!alive) return;
    tween?.kill();
    introPlaying = false;
    transitioning = true;
    cursorTarget.set(0, 0);
    lookOffset.set(0, 0);
    orbitYawTarget = 0;
    orbitPitchTarget = 0;
    orbitYaw = 0;
    orbitPitch = 0;
    const view = fit(room);
    if (room === 'lobby') baseLobbyPos.copy(view.position);
    currentRoom = room;
    hoveredRoom = null;
    callbacks.onHover?.(null);
    renderer.domElement.dataset.room = room;
    tween = gsap.timeline({ onComplete: () => { transitioning = false; done(); } });
    const duration = motion ? timing.camera : 0;
    tween.to(camera.position, { x: view.position.x, y: view.position.y, z: view.position.z, duration, ease: 'power3.inOut' }, 0);
    tween.to(lookAt, { x: view.target.x, y: view.target.y, z: view.target.z, duration, ease: 'power3.inOut' }, 0);
  }
  function intro() {
    const view = fit('lobby');
    baseLobbyPos.copy(view.position);
    camera.position.set(view.position.x * 1.44, view.position.y * 1.58, view.position.z * 1.44);
    lookAt.copy(view.target);
    if (!motion) {
      camera.position.copy(view.position);
      hemiLight.intensity = 0.48;
      keyLight.intensity = 1.48;
      return;
    }
    introPlaying = true;
    transitioning = true;
    ceremonyLighting = true;
    hemiLight.intensity = 0.1;
    keyLight.intensity = 0.18;
    cinemaSpot.intensity = 0;
    travelSpot.intensity = 0;
    lifelightSpot.intensity = 0;
    studioSpot.intensity = 0;
    novelSpot.intensity = 0;
    musicSpot.intensity = 0;
    gamingSpot.intensity = 0;
    foodSpot.intensity = 0;
    tween = gsap.timeline({
      onComplete: () => {
        transitioning = false;
        introPlaying = false;
        ceremonyLighting = false;
      },
    });
    tween.to(hemiLight, { intensity: 0.48, duration: 1.1, ease: 'power2.out' }, 0);
    tween.to(keyLight, { intensity: 1.48, duration: 1.25, ease: 'power2.out' }, 0.1);
    tween.to(cinemaSpot, { intensity: 40, duration: 0.9, ease: 'power2.out' }, 0.35);
    tween.to(gamingSpot, { intensity: 32, duration: 0.85, ease: 'power2.out' }, 0.42);
    tween.to(novelSpot, { intensity: 30, duration: 0.85, ease: 'power2.out' }, 0.48);
    tween.to(foodSpot, { intensity: 30, duration: 0.85, ease: 'power2.out' }, 0.52);
    tween.to(musicSpot, { intensity: 30, duration: 0.85, ease: 'power2.out' }, 0.56);
    tween.to(travelSpot, { intensity: 50, duration: 0.95, ease: 'power2.out' }, 0.62);
    tween.to(studioSpot, { intensity: 36, duration: 0.9, ease: 'power2.out' }, 0.78);
    tween.to(lifelightSpot, { intensity: 36, duration: 0.9, ease: 'power2.out' }, 0.92);
    tween.to(camera.position, {
      x: view.position.x, y: view.position.y, z: view.position.z,
      duration: 2.05, ease: 'power3.out',
    }, 0.05);
  }

  function resize() {
    const width = container.clientWidth, height = container.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height);
    composer?.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const lobbyView = fit('lobby');
    baseLobbyPos.copy(lobbyView.position);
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
      ?? hits.find((entry) => entry.object.userData.activity && currentRoom === 'lifelight')
      ?? hits.find((entry) => entry.object.userData.room);
  }
  const roomFocus: Record<ExhibitionRoom, THREE.Vector3> = {
    lobby: new THREE.Vector3(0, 0.15, 0.65),
    cinema: new THREE.Vector3(-6.3, 0.15, -1.6),
    novel: new THREE.Vector3(-7.6, 0.15, 5.55),
    music: new THREE.Vector3(-2.6, 0.15, 5.9),
    gaming: new THREE.Vector3(0.1, 0.15, -6.95),
    travel: new THREE.Vector3(6.3, 0.15, -1.6),
    food: new THREE.Vector3(-10.72, 0.15, 3.35),
    lifelight: new THREE.Vector3(7.8, 0.15, 5.2),
    studio: new THREE.Vector3(2.45, 0.15, 5.55),
  };

  function pointerDown(event: PointerEvent) {
    if (currentRoom !== 'lobby' || (transitioning && !introPlaying)) return;
    if (introPlaying) {
      tween?.progress(1);
      introPlaying = false;
      transitioning = false;
    }
    dragStart = { x: event.clientX, y: event.clientY, yaw: orbitYawTarget, pitch: orbitPitchTarget, moved: false };
  }

  function pointerMove(event: PointerEvent) {
    if (dragStart && currentRoom === 'lobby') {
      const dx = event.clientX - dragStart.x;
      const dy = event.clientY - dragStart.y;
      if (Math.hypot(dx, dy) > 6) {
        dragStart.moved = true;
        renderer.domElement.style.cursor = 'grabbing';
      }
      if (dragStart.moved) {
        orbitYawTarget = Math.max(-0.42, Math.min(0.42, dragStart.yaw - dx * 0.0022));
        orbitPitchTarget = Math.max(-0.14, Math.min(0.16, dragStart.pitch + dy * 0.0014));
        return;
      }
    }
    if (transitioning && !introPlaying) return;
    const item = hit(event);
    renderer.domElement.style.cursor = item ? 'pointer' : (currentRoom === 'lobby' ? 'grab' : 'default');
    if (!coarse && motion && currentRoom === 'lobby') cursorTarget.set(pointer.x * 0.34, pointer.y * 0.22);
    const room = (item?.object.userData.room as ExhibitionRoom | undefined) ?? null;
    if (room !== hoveredRoom) {
      hoveredRoom = room;
      callbacks.onHover?.(room);
    }
  }

  function pointerLeave() {
    dragStart = null;
    if (hoveredRoom !== null) {
      hoveredRoom = null;
      callbacks.onHover?.(null);
    }
    renderer.domElement.style.cursor = 'default';
  }

  function pointerUp(event: PointerEvent) {
    const dragged = dragStart?.moved === true;
    dragStart = null;
    if (dragged) {
      renderer.domElement.style.cursor = currentRoom === 'lobby' ? 'grab' : 'default';
      return;
    }
    if (transitioning && !introPlaying) return;
    const item = hit(event);
    if (item?.object.userData.place && currentRoom === 'travel') callbacks.onPlace(item.object.userData.place as string);
    else if (item?.object.userData.activity && currentRoom === 'lifelight') callbacks.onActivity?.(item.object.userData.activity as string);
    else if (item?.object.userData.room) callbacks.onRoom(item.object.userData.room as ExhibitionRoom);
  }

  function contextLost(event: Event) { event.preventDefault(); callbacks.onError(); }
  renderer.domElement.addEventListener('pointerdown', pointerDown);
  renderer.domElement.addEventListener('pointermove', pointerMove);
  renderer.domElement.addEventListener('pointerleave', pointerLeave);
  renderer.domElement.addEventListener('pointerup', pointerUp);
  renderer.domElement.addEventListener('webglcontextlost', contextLost);

  /* ------------------------------------------------------------------ loop */

  function positionOnOrbit(phase: number, out: THREE.Vector3) {
    const orbitR = 3.18;
    out.set(
      Math.cos(phase) * orbitR,
      4.98 + Math.sin(phase * 2) * 0.16,
      Math.sin(phase) * (orbitR * 0.78),
    );
  }

  let last = 0;
  let flightPhase = 2.4;
  const orbitTmp = new THREE.Vector3();
  const offsetTmp = new THREE.Vector3();

  function render(time: number) {
    if (!alive || document.hidden || time - last < (coarse ? 32 : 16)) return;
    const delta = Math.min((time - last) / 1000, 0.05);
    last = time;

    if (motion && (!transitioning || introPlaying)) {
      globe.rotation.y += delta * 0.075;
      dust.rotation.y -= delta * 0.025;
      foyerCompassOuter.rotation.z += delta * 0.16;
      foyerCompassInner.rotation.y -= delta * 0.28;
      vinylPlatter.rotation.y -= delta * (currentRoom === 'music' ? 1.65 : (hallActivity.music ?? 0) > 0 ? 1.15 : 0.72);
      for (const entry of placeMeshes.values()) {
        entry.crystal.rotation.y += delta * 0.55;
      }
      let idx = 0;
      for (const entry of activityMeshes.values()) {
        const pulse = 1 + Math.sin(time * 0.0022 + idx * 0.9) * (0.025 + entry.vitality * 0.045);
        entry.halo.scale.setScalar(pulse);
        idx += 1;
      }

      flightPhase += delta * 0.24;
      positionOnOrbit(flightPhase, airplane.position);
      const tx = -Math.sin(flightPhase) * 3.18;
      const tz = Math.cos(flightPhase) * (3.18 * 0.78);
      airplane.rotation.set(Math.cos(flightPhase * 2) * 0.05, Math.atan2(-tx, -tz), -0.18);

      for (let i = 0; i < trailDots.length; i++) {
        positionOnOrbit(flightPhase - (i + 1) * 0.11, orbitTmp);
        trailDots[i]!.position.copy(orbitTmp);
      }
      lookOffset.lerp(cursorTarget, 0.03);
    }

    // Damped lobby drag-to-orbit inspection
    if (currentRoom === 'lobby' && !transitioning) {
      orbitYaw += (orbitYawTarget - orbitYaw) * 0.08;
      orbitPitch += (orbitPitchTarget - orbitPitch) * 0.08;
      offsetTmp.copy(baseLobbyPos).sub(lookAt);
      const cosY = Math.cos(orbitYaw);
      const sinY = Math.sin(orbitYaw);
      const rx = offsetTmp.x * cosY - offsetTmp.z * sinY;
      const rz = offsetTmp.x * sinY + offsetTmp.z * cosY;
      camera.position.set(
        lookAt.x + rx,
        Math.max(4.4, Math.min(13.5, baseLobbyPos.y + orbitPitch * 11)),
        lookAt.z + rz,
      );
    }

    // Smooth spotlight & focus-ring response to hover AND real memory density ("光 = 记忆")
    if (!ceremonyLighting) {
      const activeHover = currentRoom === 'lobby' ? (hoveredRoom ?? externalHighlight) : null;
      const cinemaBoost = hallActivity.cinema > 0 ? 12 : 0;
      const novelBoost = (hallActivity.novel ?? 0) > 0 ? 12 : 0;
      const musicBoost = (hallActivity.music ?? 0) > 0 ? 12 : 0;
      const gamingBoost = (hallActivity.gaming ?? 0) > 0 ? 12 : 0;
      const travelBoost = hallActivity.travel > 0 ? 14 : 0;
      const foodBoost = (hallActivity.food ?? 0) > 0 ? 12 : 0;
      const lifelightBoost = hallActivity.lifelight > 0 ? 14 : 0;
      const studioBoost = (hallActivity.studio ?? 0) > 0 ? 6 : 0;
      const cinemaTargetIntensity = currentRoom === 'cinema' ? 60 : activeHover === 'cinema' ? 58 : 34 + cinemaBoost;
      const novelTargetIntensity = currentRoom === 'novel' ? 52 : activeHover === 'novel' ? 48 : 24 + novelBoost;
      const musicTargetIntensity = currentRoom === 'music' ? 52 : activeHover === 'music' ? 48 : 24 + musicBoost;
      const gamingTargetIntensity = currentRoom === 'gaming' ? 54 : activeHover === 'gaming' ? 50 : 26 + gamingBoost;
      const travelTargetIntensity = currentRoom === 'travel' ? 68 : activeHover === 'travel' ? 66 : 44 + travelBoost;
      const foodTargetIntensity = currentRoom === 'food' ? 52 : activeHover === 'food' ? 48 : 24 + foodBoost;
      const lifelightTargetIntensity = currentRoom === 'lifelight' ? 60 : activeHover === 'lifelight' ? 56 : 30 + lifelightBoost;
      const studioTargetIntensity = currentRoom === 'studio' ? 28 : activeHover === 'studio' ? 32 : 20 + studioBoost;
      cinemaSpot.intensity += (cinemaTargetIntensity - cinemaSpot.intensity) * 0.08;
      novelSpot.intensity += (novelTargetIntensity - novelSpot.intensity) * 0.08;
      musicSpot.intensity += (musicTargetIntensity - musicSpot.intensity) * 0.08;
      gamingSpot.intensity += (gamingTargetIntensity - gamingSpot.intensity) * 0.08;
      travelSpot.intensity += (travelTargetIntensity - travelSpot.intensity) * 0.08;
      foodSpot.intensity += (foodTargetIntensity - foodSpot.intensity) * 0.08;
      lifelightSpot.intensity += (lifelightTargetIntensity - lifelightSpot.intensity) * 0.08;
      studioSpot.intensity += (studioTargetIntensity - studioSpot.intensity) * 0.08;
    }

    const activeHover = currentRoom === 'lobby' ? (hoveredRoom ?? externalHighlight) : null;

    const wantedFocus = activeHover ? 0.62 : 0;
    focusMat.opacity += (wantedFocus - focusMat.opacity) * 0.12;
    if (activeHover) {
      focusTarget.copy(roomFocus[activeHover]);
      focusRing.position.lerp(focusTarget, 0.16);
    }

    camera.lookAt(lookAt.x + lookOffset.x, lookAt.y + lookOffset.y, lookAt.z);
    if (!composer) renderer.render(scene, camera);
    else composer.render();
  }
  renderer.setAnimationLoop(render);

  return {
    enter,
    setExhibits,
    setLights,
    setStudioArtworks,
    setHallActivity(counts) { hallActivity = counts; },
    playOpeningCeremony() {
      if (!alive) return;
      tween?.kill();
      intro();
    },
    selectPlace,
    selectActivity,
    showFilm,
    highlightRoom(room) { externalHighlight = room; },
    setMotion(enabled) {
      motion = enabled;
      if (!enabled) {
        cursorTarget.set(0, 0); lookOffset.set(0, 0);
        if (transitioning) tween?.progress(1);
      }
    },
    destroy() {
      alive = false; tween?.kill(); observer.disconnect(); renderer.setAnimationLoop(null);
      renderer.domElement.removeEventListener('pointerdown', pointerDown);
      renderer.domElement.removeEventListener('pointermove', pointerMove);
      renderer.domElement.removeEventListener('pointerleave', pointerLeave);
      renderer.domElement.removeEventListener('pointerup', pointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', contextLost);
      for (const geometry of geometries) geometry.dispose();
      for (const mat of materials) mat.dispose();
      for (const texture of textures) texture.dispose();
      environment.dispose();
      composer?.dispose();
      keyLight.shadow.dispose();
      renderer.forceContextLoss();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
