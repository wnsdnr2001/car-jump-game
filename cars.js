// 자동차 모델 불러오기. 모델은 앞이 -Z, 바닥이 y=0, 단위는 m 로 이미 맞춰져 있다 (tools/build-car.mjs)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { canvasTex } from './world.js';
import { COLORS } from './rules.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), cache = new Map();
const shade = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(128, 128, (x, w) => { const g = x.createRadialGradient(64, 64, 18, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); }) });

const square = new THREE.PlaneGeometry(1, 1), unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

function dress(root, lo) {
  root.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = lo; o.receiveShadow = !lo; // 자세한 모델의 그림자는 가벼운 모델이 대신 만든다
    if (o.material.name === 'paint') {
      const m = o.material;
      o.material = new THREE.MeshPhysicalMaterial({ name: 'paint', map: m.map, color: m.color, metalness: Math.min(m.metalness, 0.45), roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.03, side: m.side });
    }
  });
  return root;
}
const load = (file, lo) => {
  const url = `models/${file}${lo ? '.lo' : ''}.glb`;
  if (!cache.has(url)) cache.set(url, loader.loadAsync(url).then(g => dress(g.scene, lo)).catch(e => { cache.delete(url); throw e; }));
  return cache.get(url);
};
export const preload = load;

// 색 칠하기. paint: 차체 색, rim: 휠 색. undefined 면 원래 색으로 돌아간다
const rimMats = new Map(), rimMat = c => rimMats.get(c) || rimMats.set(c, new THREE.MeshStandardMaterial({ name: 'rim', color: c, metalness: 0.55, roughness: 0.3 })).get(c);
export function tint(car, paint, rim) {
  for (const [o, m] of car.paints) { o.material = paint === undefined ? m : m.clone(); if (paint !== undefined) o.material.color.set(paint); }
  for (const [o, m] of car.rims) o.material = rim === undefined ? m : rimMat(rim);
}
// 새 자동차 한 대: { root, body, wheels, size }. recolor 면 도색을 아무 색으로, paint·rim 이면 그 색으로
export async function makeCar(file, { lo = false, recolor = false, paint, rim } = {}) {
  const root = (await load(file, lo)).clone(true), wheels = [], paints = [], rims = [];
  const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  root.traverse(o => {
    if (/^wheel_..$/.test(o.name)) wheels.push(o);
    if (o.isMesh && o.material.name === 'paint') paints.push([o, o.material]);
    if (o.isMesh && o.material.name === 'rim') rims.push([o, o.material]);
  });
  const car = new THREE.Group(), under = new THREE.Mesh(square, shade);
  under.scale.set(size.x * 1.25, size.z * 1.12, 1); under.rotation.x = -Math.PI / 2; under.position.y = 0.025; car.add(root, under);
  if (!lo) { const s = (await load(file, true)).clone(true); s.traverse(o => { if (o.isMesh) o.material = unseen; }); root.add(s); }
  const out = { file, root: car, body: root, under, wheels, size, paints, rims };
  tint(out, paint ?? (recolor ? COLORS[Math.floor(Math.random() * COLORS.length)] : undefined), rim);
  return out;
}
