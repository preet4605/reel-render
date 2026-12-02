import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const W = innerWidth, H = innerHeight;
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance'
});
renderer.setSize(W, H);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(38, W / H, 0.1, 40);
cam.position.set(0, 2.15, 4.6);
cam.lookAt(0, 0.72, 0);

const gl = renderer.getContext();
const dbg = gl.getExtension('WEBGL_debug_renderer_info');
console.warn('WEBGL_RENDERER:', dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown');

const texLoader = new THREE.TextureLoader();
const loadTex = (url, srgb = false) => texLoader.loadAsync(url).then(t => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
});

const [hdr, wDiff, wNor, wRough] = await Promise.all([
  new RGBELoader().loadAsync('/core/assets/polyhaven/lythwood_lounge_2k.hdr'),
  loadTex('/core/assets/polyhaven/walnut_diff.jpg', true),
  loadTex('/core/assets/polyhaven/walnut_nor.jpg'),
  loadTex('/core/assets/polyhaven/walnut_rough.jpg')
]);

hdr.mapping = THREE.EquirectangularReflectionMapping;
scene.environment = hdr;
scene.background = hdr;
scene.backgroundBlurriness = 0.22;
scene.environmentIntensity = 0.8;

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(10, 10),
  new THREE.MeshStandardMaterial({
    map: wDiff,
    normalMap: wNor,
    roughnessMap: wRough,
    color: '#d8b48e',
    roughness: 0.75,
    metalness: 0.0,
    envMapIntensity: 0.55
  })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const knot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(0.54, 0.17, 160, 28),
  new THREE.MeshStandardMaterial({
    color: '#e6c073',
    metalness: 0.88,
    roughness: 0.16,
    envMapIntensity: 1.4
  })
);
knot.position.set(0, 1.05, 0);
knot.castShadow = true;
knot.receiveShadow = true;
scene.add(knot);

const spot = new THREE.SpotLight('#fff4de', 85, 20, Math.PI / 5, 0.45, 2.0);
spot.position.set(2.3, 4.4, 2.4);
spot.target.position.set(0, 0.2, 0);
spot.castShadow = true;
spot.shadow.mapSize.set(1024, 1024);
spot.shadow.camera.near = 1.0;
spot.shadow.camera.far = 12.0;
spot.shadow.bias = -0.0005;
spot.shadow.radius = 4;
scene.add(spot, spot.target);

window.DUR = 2.0;
window.render = (t) => {
  const u = Math.max(0, Math.min(1, t / window.DUR));
  knot.rotation.y = u * Math.PI * 2;
  knot.rotation.x = 0.35 + 0.25 * Math.sin(u * Math.PI * 2);
  knot.position.y = 1.05 + 0.08 * Math.sin(u * Math.PI * 2);
  renderer.render(scene, cam);
};
window.READY = true;
