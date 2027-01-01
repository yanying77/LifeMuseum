import * as THREE from 'three';
import { gsap } from 'gsap';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { renderCloudLayerCanvas, renderGlobeDiscoveryCanvases, type GlobeIlluminationPoint } from './world-atlas';

export type GlobeMarkerKind = 'visited' | 'lived' | 'planned_next' | 'want_to_go' | 'unexplored';

export interface GlobePlaceMarker {
  readonly id: string;
  readonly name: string;
  readonly lat: number;
  readonly lng: number;
  readonly countryCode?: string | null;
  readonly kind: GlobeMarkerKind;
  readonly photoCount: number;
  readonly tripCount: number;
}

export interface GlobeFlightArc {
  readonly id: string;
  readonly from: { readonly lat: number; readonly lng: number };
  readonly to: { readonly lat: number; readonly lng: number };
  readonly label?: string;
}

export interface GlobePhotoProjection {
  readonly id: string;
  readonly placeId: string;
  readonly placeName: string;
  readonly lat: number;
  readonly lng: number;
  readonly imageUrl: string;
  readonly dateLabel?: string;
  readonly caption?: string | null;
}

export interface GlobeSceneData {
  readonly markers: readonly GlobePlaceMarker[];
  readonly arcs: readonly GlobeFlightArc[];
  readonly photos: readonly GlobePhotoProjection[];
  readonly selectedPlaceId: string | null;
  readonly showUnexplored: boolean;
  readonly photoProjectionEnabled: boolean;
}

export interface TravelGlobeEngine {
  setData(data: GlobeSceneData): void;
  flyTo(lat: number, lng: number, distance?: number): void;
  zoomBy(delta: number): void;
  setAutoRotate(enabled: boolean): void;
  destroy(): void;
}

export interface TravelGlobeCallbacks {
  onSelectPlace(placeId: string): void;
  onHoverPlace?(place: { id: string; name: string; kind: GlobeMarkerKind; x: number; y: number } | null): void;
  onClickPhoto?(photo: GlobePhotoProjection): void;
  onError?(): void;
}

const EARTH_RADIUS = 2.25;

/** Converts latitude/longitude (degrees) to 3D Cartesian coordinates matching Three.js SphereGeometry UV mapping. */
export function latLngToVector3(lat: number, lng: number, radius = EARTH_RADIUS): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const y = radius * Math.cos(phi);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  return new THREE.Vector3(x, y, z);
}

/** Converts a lat/lng point into the camera spherical angles (yaw, pitch) that face it straight on. */
function latLngToCameraAngles(lat: number, lng: number): { yaw: number; pitch: number } {
  const normal = latLngToVector3(lat, lng, 1);
  const yaw = Math.atan2(normal.x, normal.z);
  const pitch = Math.asin(Math.max(-0.85, Math.min(0.85, normal.y)));
  return { yaw, pitch };
}

/** Creates an illuminated floating exhibition photo frame canvas for direct 3D Globe projection! */
function createProjectedPhotoTexture(
  image: HTMLImageElement,
  placeName: string,
  dateLabel?: string,
  maxAniso = 4,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 420;
  canvas.height = 332;
  const ctx = canvas.getContext('2d')!;

  // Polaroid-style museum exhibition frame with fine gold corner brackets
  ctx.fillStyle = '#0c1320';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = 'rgba(244, 214, 152, 0.88)';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

  // Subtle corner accent ticks
  ctx.strokeStyle = '#fff0c6';
  ctx.lineWidth = 3;
  const c = 18;
  ctx.beginPath();
  ctx.moveTo(4, c); ctx.lineTo(4, 4); ctx.lineTo(c, 4);
  ctx.moveTo(canvas.width - c, 4); ctx.lineTo(canvas.width - 4, 4); ctx.lineTo(canvas.width - 4, c);
  ctx.moveTo(4, canvas.height - c); ctx.lineTo(4, canvas.height - 4); ctx.lineTo(c, canvas.height - 4);
  ctx.moveTo(canvas.width - c, canvas.height - 4); ctx.lineTo(canvas.width - 4, canvas.height - 4); ctx.lineTo(canvas.width - 4, canvas.height - c);
  ctx.stroke();

  // Draw cover-cropped photo inside mat window
  const pad = 16;
  const photoW = canvas.width - pad * 2;
  const photoH = 248;
  ctx.save();
  ctx.beginPath();
  ctx.rect(pad, pad, photoW, photoH);
  ctx.clip();

  const imgRatio = (image.naturalWidth || 4) / (image.naturalHeight || 3);
  const boxRatio = photoW / photoH;
  let drawW = photoW;
  let drawH = photoH;
  let dx = pad;
  let dy = pad;
  if (imgRatio > boxRatio) {
    drawW = photoH * imgRatio;
    dx = pad - (drawW - photoW) / 2;
  } else {
    drawH = photoW / imgRatio;
    dy = pad - (drawH - photoH) / 2;
  }
  ctx.drawImage(image, dx, dy, drawW, drawH);
  ctx.restore();

  // Inner fine border around photo
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(pad, pad, photoW, photoH);

  // Serif exhibition nameplate footer
  ctx.fillStyle = '#faf5ea';
  ctx.font = '600 22px "Noto Serif SC", "Songti SC", "Microsoft YaHei", serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(placeName, pad + 2, 296, 220);

  if (dateLabel) {
    ctx.fillStyle = 'rgba(146, 220, 232, 0.88)';
    ctx.font = '400 16px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(dateLabel, canvas.width - pad - 2, 296, 170);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(maxAniso, 8);
  return texture;
}

function createPinLabelTexture(text: string, accent: string, maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 280;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(7, 15, 28, 0.86)';
  ctx.beginPath();
  ctx.roundRect(4, 6, 272, 52, 8);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#f5f2e8';
  ctx.font = '600 26px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 140, 33, 240);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(maxAniso, 8);
  return texture;
}

export function createTravelGlobeEngine(
  container: HTMLElement,
  callbacks: TravelGlobeCallbacks,
): TravelGlobeEngine {
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const lowTier = coarse || (container.clientWidth > 0 && container.clientWidth < 768);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#040914');

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 120);
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    stencil: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowTier ? 1.3 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.touchAction = 'none';
  container.appendChild(renderer.domElement);

  // Detect software WebGL (SwiftShader / llvmpipe) to avoid HalfFloat FBO resolve flicker
  const isSoftwareGl = (() => {
    try {
      const gl = renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const unmasked = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '') : '';
      return /swiftshader|software|llvmpipe|basic render/i.test(unmasked);
    } catch {
      return false;
    }
  })();

  const useBloomComposer = !isSoftwareGl && !lowTier;
  let composer: EffectComposer | null = null;
  if (useBloomComposer) {
    composer = new EffectComposer(
      renderer,
      new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 0 }),
    );
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.28, 0.55, 0.78);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  // Realistic Orbital Day / Twilight / Night Lighting (sunlit specular oceans + glowing night cities!)
  scene.add(new THREE.AmbientLight('#799dc8', 0.72));
  const sunLight = new THREE.DirectionalLight('#fff1d6', 2.25);
  sunLight.position.set(12, 5.5, 9);
  scene.add(sunLight);
  const rimLight = new THREE.DirectionalLight('#4baef5', 0.75);
  rimLight.position.set(-12, -5, -9);
  scene.add(rimLight);

  const rootGroup = new THREE.Group();
  scene.add(rootGroup);

  // Starfield backdrop
  const starCount = 900;
  const starPos = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i += 1) {
    const r = 18 + ((i * 53) % 100) * 0.24;
    const u = ((i * 71) % 1000) / 1000;
    const v = ((i * 137) % 1000) / 1000;
    const theta = 2 * Math.PI * u;
    const phi = Math.acos(2 * v - 1);
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    const warm = i % 5 === 0;
    starColors[i * 3] = warm ? 1.0 : 0.76;
    starColors[i * 3 + 1] = warm ? 0.9 : 0.88;
    starColors[i * 3 + 2] = warm ? 0.72 : 1.0;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const starMat = new THREE.PointsMaterial({
    size: 0.085,
    vertexColors: true,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // High-Precision Earth Sphere (96x64) with 4 PBR Maps: Albedo + Night-Lights Emissive + Specular Ocean Roughness + Terrain Relief Bump
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const initialCanvases = renderGlobeDiscoveryCanvases([]);
  let earthColorTex = new THREE.CanvasTexture(initialCanvases.colorCanvas);
  earthColorTex.colorSpace = THREE.SRGBColorSpace;
  earthColorTex.anisotropy = Math.min(maxAniso, 8);
  let earthEmissiveTex = new THREE.CanvasTexture(initialCanvases.emissiveCanvas);
  earthEmissiveTex.colorSpace = THREE.SRGBColorSpace;
  earthEmissiveTex.anisotropy = Math.min(maxAniso, 8);
  const earthRoughnessTex = new THREE.CanvasTexture(initialCanvases.roughnessCanvas);
  earthRoughnessTex.anisotropy = Math.min(maxAniso, 8);
  const earthBumpTex = new THREE.CanvasTexture(initialCanvases.bumpCanvas);
  earthBumpTex.anisotropy = Math.min(maxAniso, 8);

  const earthGeo = new THREE.SphereGeometry(EARTH_RADIUS, 96, 64);
  const earthMat = new THREE.MeshStandardMaterial({
    map: earthColorTex,
    emissiveMap: earthEmissiveTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 1.5,
    roughnessMap: earthRoughnessTex,
    roughness: 1.0,
    metalness: 0.14,
    bumpMap: earthBumpTex,
    bumpScale: 0.042,
  });
  const earthMesh = new THREE.Mesh(earthGeo, earthMat);
  earthMesh.renderOrder = 0;
  rootGroup.add(earthMesh);

  // Drifting Volumetric Cloud Sphere floating gently above the oceans & continents
  const cloudCanvas = renderCloudLayerCanvas();
  const cloudTex = new THREE.CanvasTexture(cloudCanvas);
  cloudTex.colorSpace = THREE.SRGBColorSpace;
  cloudTex.wrapS = THREE.RepeatWrapping;
  const cloudGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.018, 64, 48);
  const cloudMat = new THREE.MeshStandardMaterial({
    map: cloudTex,
    transparent: true,
    opacity: 0.4,
    roughness: 0.9,
    metalness: 0,
    depthWrite: false,
  });
  const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
  cloudMesh.renderOrder = 2;
  rootGroup.add(cloudMesh);

  // Dual-Layer Orbital Atmosphere: explicit renderOrder prevents concentric (0,0,0) depth-sort flipping flicker!
  const atmoInnerGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.009, 64, 40);
  const atmoInnerMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#5ec2ff') },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float fresnel = pow(1.0 - max(0.0, dot(vNormal, vViewDir)), 3.6);
        gl_FragColor = vec4(uColor, fresnel * 0.42);
      }
    `,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    transparent: true,
    depthWrite: false,
  });
  const atmoInnerMesh = new THREE.Mesh(atmoInnerGeo, atmoInnerMat);
  atmoInnerMesh.renderOrder = 1;
  rootGroup.add(atmoInnerMesh);

  const atmoGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.12, 64, 40);
  const atmoMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#3ca4f2') },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float radial = clamp(-dot(vNormal, vViewDir) * 1.45, 0.0, 1.0);
        float glow = pow(radial, 3.8) * 0.4;
        gl_FragColor = vec4(uColor, glow);
      }
    `,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
  });
  const atmoOuterMesh = new THREE.Mesh(atmoGeo, atmoMat);
  atmoOuterMesh.renderOrder = -2;
  rootGroup.add(atmoOuterMesh);

  // Dual Architectural Brass-Gold Astrolabe Gimbal Rings around the planet
  const compassGeo = new THREE.TorusGeometry(EARTH_RADIUS * 1.24, 0.007, 10, 144);
  const compassMat = new THREE.MeshBasicMaterial({
    color: '#d4b274',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const compassRing = new THREE.Mesh(compassGeo, compassMat);
  compassRing.rotation.x = Math.PI / 2;
  compassRing.renderOrder = 3;
  rootGroup.add(compassRing);

  const meridianGeo = new THREE.TorusGeometry(EARTH_RADIUS * 1.29, 0.005, 8, 144);
  const meridianMat = new THREE.MeshBasicMaterial({
    color: '#6bb8e8',
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const meridianRing = new THREE.Mesh(meridianGeo, meridianMat);
  meridianRing.rotation.y = Math.PI / 5;
  meridianRing.rotation.x = 0.24;
  meridianRing.renderOrder = 3;
  rootGroup.add(meridianRing);

  // Dynamic overlay groups
  const markerGroup = new THREE.Group();
  const arcGroup = new THREE.Group();
  const projectionGroup = new THREE.Group();
  rootGroup.add(markerGroup, arcGroup, projectionGroup);

  const interactiveObjects: THREE.Object3D[] = [];
  const pulseRings: { mesh: THREE.Mesh; phase: number; baseOpacity: number }[] = [];
  const arcComets: { curve: THREE.CatmullRomCurve3; mesh: THREE.Mesh; speed: number; offset: number }[] = [];
  const photoBillboards: { group: THREE.Group; basePos: THREE.Vector3; phase: number }[] = [];
  const dynamicDisposables = new Set<THREE.BufferGeometry | THREE.Material | THREE.Texture>();
  const imageCache = new Map<string, HTMLImageElement>();

  function clearGroup(group: THREE.Group) {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Sprite) {
        if (obj.geometry) {
          obj.geometry.dispose();
          dynamicDisposables.delete(obj.geometry);
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m) continue;
          if ('map' in m && m.map instanceof THREE.Texture) {
            m.map.dispose();
            dynamicDisposables.delete(m.map);
          }
          m.dispose();
          dynamicDisposables.delete(m);
        }
      }
    });
    group.clear();
  }

  let dataGeneration = 0;
  let lastExploredSig = '__init__';
  let lastPhotoSig = '__init__';

  function loadImage(url: string): Promise<HTMLImageElement> {
    const cached = imageCache.get(url);
    if (cached && cached.complete && cached.naturalWidth > 0) return Promise.resolve(cached);
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        imageCache.set(url, img);
        resolve(img);
      };
      img.onerror = reject;
      img.src = url;
    });
  }

  function rebuildEarthTextures(markers: readonly GlobePlaceMarker[]) {
    const points: GlobeIlluminationPoint[] = [];
    for (const marker of markers) {
      if (marker.kind === 'unexplored') continue;
      points.push({
        lat: marker.lat,
        lng: marker.lng,
        kind: marker.kind,
        countryCode: marker.countryCode ?? null,
      });
    }
    const { colorCanvas, emissiveCanvas } = renderGlobeDiscoveryCanvases(points);
    const nextColor = new THREE.CanvasTexture(colorCanvas);
    nextColor.colorSpace = THREE.SRGBColorSpace;
    nextColor.anisotropy = Math.min(maxAniso, 8);
    const nextEmissive = new THREE.CanvasTexture(emissiveCanvas);
    nextEmissive.colorSpace = THREE.SRGBColorSpace;
    nextEmissive.anisotropy = Math.min(maxAniso, 8);

    earthMat.map = nextColor;
    earthMat.emissiveMap = nextEmissive;
    earthMat.needsUpdate = true;

    earthColorTex.dispose();
    earthEmissiveTex.dispose();
    earthColorTex = nextColor;
    earthEmissiveTex = nextEmissive;
  }

  function setData(data: GlobeSceneData) {
    // Only re-rasterize 2048x1024 Earth discovery textures when explored cities/countries actually change!
    const nextExploredSig = data.markers
      .filter((m) => m.kind !== 'unexplored')
      .map((m) => `${m.id}:${m.kind}`)
      .sort()
      .join('|');
    if (nextExploredSig !== lastExploredSig) {
      lastExploredSig = nextExploredSig;
      rebuildEarthTextures(data.markers);
    }

    const nextPhotoSig = data.photoProjectionEnabled && data.photos.length > 0
      ? `${data.selectedPlaceId ?? ''}::${data.photos.map((p) => p.id).join('|')}`
      : 'off';
    const rebuildPhotos = nextPhotoSig !== lastPhotoSig;

    clearGroup(markerGroup);
    clearGroup(arcGroup);
    if (rebuildPhotos) {
      dataGeneration += 1;
      lastPhotoSig = nextPhotoSig;
      clearGroup(projectionGroup);
      photoBillboards.length = 0;
    }
    const gen = dataGeneration;
    // Keep any loaded photo planes inside interactiveObjects when projectionGroup is preserved
    const preservedPlanes: THREE.Object3D[] = [];
    if (!rebuildPhotos) {
      projectionGroup.traverse((obj) => {
        if (obj.userData?.projectedPhoto) preservedPlanes.push(obj);
      });
    }
    interactiveObjects.length = 0;
    interactiveObjects.push(...preservedPlanes);
    pulseRings.length = 0;
    arcComets.length = 0;

    // 1. Place Beacons
    const upVec = new THREE.Vector3(0, 1, 0);
    for (const [idx, marker] of data.markers.entries()) {
      if (marker.kind === 'unexplored' && !data.showUnexplored && marker.id !== data.selectedPlaceId) continue;

      const selected = marker.id === data.selectedPlaceId;
      const surfacePos = latLngToVector3(marker.lat, marker.lng, EARTH_RADIUS + 0.008);
      const normal = surfacePos.clone().normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(upVec, normal);

      const isExplored = marker.kind === 'visited' || marker.kind === 'lived';
      const color = marker.kind === 'lived'
        ? '#68eab8'
        : marker.kind === 'visited'
          ? '#ffd573'
          : marker.kind === 'planned_next'
            ? '#52dcff'
            : marker.kind === 'want_to_go'
              ? '#8eb8ff'
              : '#6f89a6';

      const holder = new THREE.Group();
      holder.position.copy(surfacePos);
      holder.quaternion.copy(quat);
      markerGroup.add(holder);

      if (marker.kind === 'unexplored' && !selected) {
        const dotGeo = new THREE.SphereGeometry(0.02, 10, 10);
        const dotMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.42 });
        const dot = new THREE.Mesh(dotGeo, dotMat);
        dot.position.y = 0.014;
        dot.userData.placeMarker = marker;
        holder.add(dot);
        interactiveObjects.push(dot);
      } else {
        const height = selected ? 0.34 : marker.kind === 'lived' ? 0.28 : isExplored ? 0.22 : 0.16;
        const spireGeo = new THREE.CylinderGeometry(0.008, 0.022, height, 12);
        const spireMat = new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: selected ? 1.85 : isExplored ? 1.35 : 0.95,
          roughness: 0.25,
          metalness: 0.2,
        });
        const spire = new THREE.Mesh(spireGeo, spireMat);
        spire.position.y = height / 2;
        spire.userData.placeMarker = marker;
        holder.add(spire);
        interactiveObjects.push(spire);

        // Luminous crystal head
        const headGeo = new THREE.OctahedronGeometry(selected ? 0.068 : 0.048, 0);
        const headMat = new THREE.MeshBasicMaterial({ color: selected ? '#ffffff' : color });
        const head = new THREE.Mesh(headGeo, headMat);
        head.position.y = height + 0.045;
        head.userData.placeMarker = marker;
        holder.add(head);
        interactiveObjects.push(head);

        // Ground halo ring (polygonOffset + fixed renderOrder eliminates surface z-fighting!)
        const ringGeo = new THREE.RingGeometry(0.045, 0.072, 28);
        const baseOpacity = selected ? 0.92 : isExplored ? 0.72 : 0.54;
        const ringMat = new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: baseOpacity,
          side: THREE.DoubleSide,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        });
        const halo = new THREE.Mesh(ringGeo, ringMat);
        halo.rotation.x = -Math.PI / 2;
        halo.position.y = 0.016;
        halo.renderOrder = 4;
        holder.add(halo);
        pulseRings.push({ mesh: halo, phase: idx * 0.7, baseOpacity });

        // Crisp floating city nameplate for explored, next-stop, or selected cities
        if (selected || isExplored || marker.kind === 'planned_next') {
          const labelTex = createPinLabelTexture(marker.name, color, maxAniso);
          const spriteMat = new THREE.SpriteMaterial({
            map: labelTex,
            transparent: true,
            depthTest: true,
            depthWrite: false,
          });
          const sprite = new THREE.Sprite(spriteMat);
          sprite.scale.set(selected ? 0.52 : 0.38, selected ? 0.12 : 0.09, 1);
          sprite.position.y = height + 0.15;
          sprite.renderOrder = selected ? 10 : 9;
          holder.add(sprite);
        }
      }

      // Generous invisible hit sphere for effortless touch & mouse clicking
      const hitGeo = new THREE.SphereGeometry(marker.kind === 'unexplored' ? 0.095 : 0.14, 8, 8);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitSphere = new THREE.Mesh(hitGeo, hitMat);
      hitSphere.position.y = 0.08;
      hitSphere.userData.placeMarker = marker;
      holder.add(hitSphere);
      interactiveObjects.push(hitSphere);
    }

    // 2. Great-Circle Flight Arcs between stops of recorded trips
    for (const [arcIdx, arc] of data.arcs.entries()) {
      const start = latLngToVector3(arc.from.lat, arc.from.lng, EARTH_RADIUS + 0.02);
      const end = latLngToVector3(arc.to.lat, arc.to.lng, EARTH_RADIUS + 0.02);
      const chord = start.distanceTo(end);
      if (chord < 0.04) continue;

      const mid = start.clone().add(end).multiplyScalar(0.5);
      const lift = Math.min(1.35, 0.24 + chord * 0.28);
      mid.normalize().multiplyScalar(EARTH_RADIUS + lift);

      const q1 = start.clone().lerp(mid, 0.5).normalize().multiplyScalar(EARTH_RADIUS + lift * 0.72);
      const q2 = end.clone().lerp(mid, 0.5).normalize().multiplyScalar(EARTH_RADIUS + lift * 0.72);
      const curve = new THREE.CatmullRomCurve3([start, q1, mid, q2, end]);

      const tubeGeo = new THREE.TubeGeometry(curve, 44, 0.011, 6, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: '#ffd985',
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const arcMesh = new THREE.Mesh(tubeGeo, tubeMat);
      arcMesh.renderOrder = 5;
      arcGroup.add(arcMesh);

      // Animated comet traveling smoothly along the flight arc
      const cometGeo = new THREE.SphereGeometry(0.032, 10, 10);
      const cometMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
      const comet = new THREE.Mesh(cometGeo, cometMat);
      arcGroup.add(comet);
      arcComets.push({ curve, mesh: comet, speed: 0.22 + (arcIdx % 3) * 0.05, offset: (arcIdx * 0.37) % 1 });
    }

    // 3. DIRECT 3D PHOTO PROJECTIONS rising right out of visited cities!
    if (rebuildPhotos && data.photoProjectionEnabled && data.photos.length > 0) {
      // Group photos by placeId; selected place fans out up to 4 frames, other places project their lead photo (up to 12 total)
      const byPlace = new Map<string, GlobePhotoProjection[]>();
      for (const photo of data.photos) {
        const list = byPlace.get(photo.placeId) ?? [];
        list.push(photo);
        byPlace.set(photo.placeId, list);
      }

      const toRender: { photo: GlobePhotoProjection; fanIndex: number; fanCount: number; focused: boolean }[] = [];
      for (const [placeId, list] of byPlace) {
        const focused = placeId === data.selectedPlaceId;
        const cap = focused ? Math.min(4, list.length) : 1;
        for (let i = 0; i < cap; i += 1) {
          toRender.push({ photo: list[i]!, fanIndex: i, fanCount: cap, focused });
        }
        if (toRender.length >= 14) break;
      }

      for (const [idx, item] of toRender.entries()) {
        const { photo, fanIndex, fanCount, focused } = item;
        const surface = latLngToVector3(photo.lat, photo.lng, EARTH_RADIUS + 0.04);
        const normal = surface.clone().normalize();

        // Compute tangent right/up vectors on the sphere to gracefully fan multiple projected photos
        const refUp = Math.abs(normal.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
        const tangentRight = new THREE.Vector3().crossVectors(refUp, normal).normalize();
        const tangentUp = new THREE.Vector3().crossVectors(normal, tangentRight).normalize();

        const spread = fanCount > 1 ? (fanIndex - (fanCount - 1) / 2) : 0;
        const altitude = focused ? 0.92 + Math.abs(spread) * 0.09 : 0.74;
        const framePos = normal
          .clone()
          .multiplyScalar(EARTH_RADIUS + altitude)
          .addScaledVector(tangentRight, spread * 0.54)
          .addScaledVector(tangentUp, focused ? 0.24 - Math.abs(spread) * 0.06 : 0.16);

        // Luminous volumetric projection beam from city surface to floating 3D photo frame
        const beamVec = framePos.clone().sub(surface);
        const beamLen = beamVec.length();
        const beamGeo = new THREE.CylinderGeometry(focused ? 0.052 : 0.036, 0.01, beamLen, 16, 1, true);
        const beamMat = new THREE.MeshBasicMaterial({
          color: focused ? '#66e4ff' : '#ffd57a',
          transparent: true,
          opacity: focused ? 0.3 : 0.2,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const beam = new THREE.Mesh(beamGeo, beamMat);
        beam.position.copy(surface).addScaledVector(beamVec, 0.5);
        beam.quaternion.setFromUnitVectors(upVec, beamVec.clone().normalize());
        beam.renderOrder = 6;
        projectionGroup.add(beam);

        // Load actual user photo asynchronously & mount 3D exhibition frame
        void loadImage(photo.imageUrl).then((img) => {
          if (!alive || gen !== dataGeneration) return;
          const tex = createProjectedPhotoTexture(img, photo.placeName, photo.dateLabel, maxAniso);
          const frameW = focused ? 0.58 : 0.44;
          const frameH = frameW * (332 / 420);

          const frameHolder = new THREE.Group();
          frameHolder.position.copy(framePos);
          projectionGroup.add(frameHolder);

          const planeGeo = new THREE.PlaneGeometry(frameW, frameH);
          const planeMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
          const plane = new THREE.Mesh(planeGeo, planeMat);
          plane.renderOrder = 8;
          plane.userData.projectedPhoto = photo;
          frameHolder.add(plane);
          interactiveObjects.push(plane);

          // Soft ambient backlight rim behind floating photo frame
          const backGeo = new THREE.PlaneGeometry(frameW + 0.05, frameH + 0.05);
          const backMat = new THREE.MeshBasicMaterial({
            color: focused ? '#76e8ff' : '#ffd57a',
            transparent: true,
            opacity: focused ? 0.34 : 0.22,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          const back = new THREE.Mesh(backGeo, backMat);
          back.renderOrder = 7;
          back.position.z = -0.01;
          frameHolder.add(back);

          photoBillboards.push({ group: frameHolder, basePos: framePos.clone(), phase: idx * 0.9 });
        }).catch(() => undefined);
      }
    }
  }

  // Camera orbital controls (silky damped spherical orbit facing China/East Asia initially)
  const narrowViewport = container.clientWidth > 0 && container.clientWidth < 640;
  const defaultDistance = narrowViewport ? 9.6 : 8.2;
  const initialAngles = latLngToCameraAngles(31, 114);
  const orbit = {
    yaw: initialAngles.yaw,
    pitch: initialAngles.pitch,
    targetYaw: initialAngles.yaw,
    targetPitch: initialAngles.pitch,
    distance: defaultDistance,
    targetDistance: defaultDistance,
  };
  let autoRotate = true;
  let alive = true;
  let flyTween: gsap.core.Timeline | null = null;
  let drag: { x: number; y: number; yaw: number; pitch: number; moved: boolean } | null = null;
  const pointer = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();

  function flyTo(lat: number, lng: number, distance = narrowViewport ? 7.8 : 6.5) {
    flyTween?.kill();
    autoRotate = false;
    const target = latLngToCameraAngles(lat, lng);
    // True mathematical shortest angular delta in [-PI, PI] (handles negative JS modulo cleanly)
    const tau = Math.PI * 2;
    const rawDiff = target.yaw - orbit.targetYaw;
    const deltaYaw = ((((rawDiff + Math.PI) % tau) + tau) % tau) - Math.PI;
    const nextYaw = orbit.targetYaw + deltaYaw;

    flyTween = gsap.timeline();
    flyTween.to(orbit, {
      targetYaw: nextYaw,
      targetPitch: Math.max(-1.15, Math.min(1.15, target.pitch)),
      targetDistance: Math.max(4.4, Math.min(12.2, distance)),
      duration: 1.05,
      ease: 'power3.inOut',
    }, 0);
  }

  function zoomBy(delta: number) {
    flyTween?.kill();
    orbit.targetDistance = Math.max(4.4, Math.min(12.4, orbit.targetDistance + delta));
  }

  function pickInteractive(event: PointerEvent) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(interactiveObjects, false);
    const photoHit = hits.find((h) => h.object.userData.projectedPhoto);
    if (photoHit) return { type: 'photo' as const, photo: photoHit.object.userData.projectedPhoto as GlobePhotoProjection };
    const placeHit = hits.find((h) => h.object.userData.placeMarker);
    if (placeHit) return { type: 'place' as const, marker: placeHit.object.userData.placeMarker as GlobePlaceMarker };
    return null;
  }

  function onPointerDown(event: PointerEvent) {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    flyTween?.kill();
    drag = { x: event.clientX, y: event.clientY, yaw: orbit.targetYaw, pitch: orbit.targetPitch, moved: false };
  }

  function onPointerMove(event: PointerEvent) {
    if (drag) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 5) {
        drag.moved = true;
        autoRotate = false;
        renderer.domElement.style.cursor = 'grabbing';
        try { renderer.domElement.setPointerCapture(event.pointerId); } catch { /* ignore */ }
      }
      if (drag.moved) {
        const speed = 0.0055 * (orbit.distance / 7.2);
        orbit.targetYaw = drag.yaw - dx * speed;
        orbit.targetPitch = Math.max(-1.22, Math.min(1.22, drag.pitch + dy * speed));
        callbacks.onHoverPlace?.(null);
        return;
      }
    }
    const picked = pickInteractive(event);
    renderer.domElement.style.cursor = picked ? 'pointer' : 'grab';
    if (picked?.type === 'place') {
      const rect = renderer.domElement.getBoundingClientRect();
      callbacks.onHoverPlace?.({
        id: picked.marker.id,
        name: picked.marker.name,
        kind: picked.marker.kind,
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      });
    } else {
      callbacks.onHoverPlace?.(null);
    }
  }

  function onPointerUp(event: PointerEvent) {
    const moved = drag?.moved === true;
    drag = null;
    try { renderer.domElement.releasePointerCapture(event.pointerId); } catch { /* ignore */ }
    renderer.domElement.style.cursor = 'grab';
    if (moved) return;

    const picked = pickInteractive(event);
    if (picked?.type === 'photo') {
      callbacks.onClickPhoto?.(picked.photo);
    } else if (picked?.type === 'place') {
      flyTo(picked.marker.lat, picked.marker.lng);
      callbacks.onSelectPlace(picked.marker.id);
    }
  }

  function onPointerLeave() {
    callbacks.onHoverPlace?.(null);
  }

  function onWheel(event: WheelEvent) {
    event.preventDefault();
    zoomBy(event.deltaY * 0.0032);
  }

  function onContextLost(event: Event) {
    event.preventDefault();
    callbacks.onError?.();
  }

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointerleave', onPointerLeave);
  renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    composer?.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  let inView = true;
  const viewObserver = typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver((entries) => {
      inView = entries.some((entry) => entry.isIntersecting);
    }, { threshold: 0.02 })
    : null;
  viewObserver?.observe(container);

  let lastTime = 0;
  function animate(time: number) {
    if (!alive || document.hidden || !inView) {
      lastTime = 0;
      return;
    }
    const delta = lastTime === 0 ? 0.016 : Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;

    if (autoRotate && !drag) {
      orbit.targetYaw += delta * 0.075;
    }

    const damp = 1 - Math.exp(-delta * 6.8);
    orbit.yaw += (orbit.targetYaw - orbit.yaw) * damp;
    orbit.pitch += (orbit.targetPitch - orbit.pitch) * damp;
    orbit.distance += (orbit.targetDistance - orbit.distance) * damp;

    const cosP = Math.cos(orbit.pitch);
    camera.position.set(
      orbit.distance * cosP * Math.sin(orbit.yaw),
      orbit.distance * Math.sin(orbit.pitch),
      orbit.distance * cosP * Math.cos(orbit.yaw),
    );
    camera.lookAt(0, 0, 0);

    // Subtle cosmic & meteorological animations
    stars.rotation.y += delta * 0.008;
    cloudMesh.rotation.y += delta * 0.011;
    compassRing.rotation.z += delta * 0.028;
    meridianRing.rotation.y -= delta * 0.014;

    for (const item of pulseRings) {
      const pulse = 1 + Math.sin(time * 0.003 + item.phase) * 0.24;
      item.mesh.scale.setScalar(pulse);
      if (item.mesh.material instanceof THREE.MeshBasicMaterial) {
        item.mesh.material.opacity = item.baseOpacity * (0.65 + 0.35 * Math.cos(time * 0.003 + item.phase));
      }
    }

    for (const comet of arcComets) {
      const t = ((time * 0.00045 * comet.speed) + comet.offset) % 1;
      comet.curve.getPoint(t, comet.mesh.position);
    }

    for (const item of photoBillboards) {
      const bob = Math.sin(time * 0.002 + item.phase) * 0.025;
      item.group.position.copy(item.basePos).addScaledVector(item.basePos.clone().normalize(), bob);
      item.group.lookAt(camera.position);
    }

    if (composer) composer.render();
    else renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(animate);

  return {
    setData,
    flyTo,
    zoomBy,
    setAutoRotate(enabled) { autoRotate = enabled; },
    destroy() {
      alive = false;
      flyTween?.kill();
      observer.disconnect();
      viewObserver?.disconnect();
      renderer.setAnimationLoop(null);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      clearGroup(markerGroup);
      clearGroup(arcGroup);
      clearGroup(projectionGroup);
      earthGeo.dispose();
      earthMat.dispose();
      earthColorTex.dispose();
      earthEmissiveTex.dispose();
      earthRoughnessTex.dispose();
      earthBumpTex.dispose();
      cloudGeo.dispose();
      cloudMat.dispose();
      cloudTex.dispose();
      atmoInnerGeo.dispose();
      atmoInnerMat.dispose();
      atmoGeo.dispose();
      atmoMat.dispose();
      compassGeo.dispose();
      compassMat.dispose();
      meridianGeo.dispose();
      meridianMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      composer?.dispose();
      renderer.forceContextLoss();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
