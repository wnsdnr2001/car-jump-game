// 하늘에서 부딪히는 것과 땅에 쌓인 것의 모양. 같은 것은 한 번에 그리고(InstancedMesh), 쓰고 나면 돌려쓴다
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex } from './world.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), ID = new THREE.Quaternion(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0).setPosition(0, -90, 0);
export class Pool {
  constructor(scene, geo, mat, n, { shadow = true, order = 0 } = {}) {
    const m = this.mesh = new THREE.InstancedMesh(geo, mat, n); m.castShadow = shadow; m.receiveShadow = shadow; m.frustumCulled = false; m.renderOrder = order; scene.add(m); this.n = n; this.clear();
  }
  clear() { this.used = new Set(); this.mesh.count = 0; this.free = Array.from({ length: this.n }, (_, i) => this.n - 1 - i); for (let i = 0; i < this.n; i++) this.mesh.setMatrixAt(i, HIDE); this.mesh.instanceMatrix.needsUpdate = true; }
  take(color) { const i = this.free.pop(); if (i === undefined) return i; this.used.add(i); this.mesh.count = Math.max(this.mesh.count, i + 1); if (color !== undefined) { this.mesh.setColorAt(i, new THREE.Color(color)); this.mesh.instanceColor.needsUpdate = true; } return i; }
  put(i) { this.mesh.setMatrixAt(i, HIDE); this.mesh.instanceMatrix.needsUpdate = true; this.used.delete(i); this.free.push(i); if (i === this.mesh.count - 1) this.mesh.count = Math.max(-1, ...this.used) + 1; } // 쓰는 만큼만 그린다
  set(i, x, y, z, q = ID, s = 1, sy = s) { this.mesh.setMatrixAt(i, M.compose(P.set(x, y, z), q, S.set(s, sy, s))); this.mesh.instanceMatrix.needsUpdate = true; }
}
const paint = (g, color) => { const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const merge = list => mergeGeometries(list.map(g => g.index ? g.toNonIndexed() : g)), lathe = (pts, n) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
const loader = new GLTFLoader();
async function scan(name, w, h, d, turn = 0) { // 사진 스캔 물건: 가운데를 맞추고 원하는 크기(m)로
  const g = await loader.loadAsync(`assets/props/${name}.glb`); let m; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isMesh) m ??= o; });
  const geo = m.geometry.clone().applyMatrix4(m.matrixWorld); if (turn) geo.rotateY(turn); geo.center(); const b = geo.boundingBox.getSize(new THREE.Vector3()); geo.scale(w / b.x, h / b.y, d / b.z); geo.computeVertexNormals(); m.material.envMapIntensity = 1.2; return [geo, m.material];
}

export async function buildThings(scene, time) {
  // 새: 몸통 + 펄럭이는 두 날개
  const wing = s => { const g = new THREE.BufferGeometry(), y = .05, v = [[.1, y, -.2], [.1, y, .16], [.62, y, -.24], [.62, y, .1], [1.15, y, -.02]].map(([a, b, c]) => [a * s, b, c]), f = s > 0 ? [0, 1, 2, 2, 1, 3, 2, 3, 4] : [0, 2, 1, 2, 3, 1, 2, 4, 3]; g.setAttribute('position', new THREE.Float32BufferAttribute(f.flatMap(i => v[i]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(18), 2)); g.computeVertexNormals(); const c = []; f.forEach(i => c.push(...(i === 4 ? [.12, .12, .14] : [1, 1, 1]))); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
  const birdGeo = merge([paint(new THREE.SphereGeometry(.15, 12, 8).scale(1, .9, 2.5), 0xffffff), paint(new THREE.SphereGeometry(.1, 10, 8).translate(0, .1, -.43), 0xffffff), paint(new THREE.ConeGeometry(.04, .18, 6).rotateX(-Math.PI / 2).translate(0, .08, -.58), 0xff9a1f), paint(new THREE.SphereGeometry(.02, 6, 4).translate(.08, .14, -.48), 0x111111), paint(new THREE.SphereGeometry(.02, 6, 4).translate(-.08, .14, -.48), 0x111111), paint(new THREE.ConeGeometry(.12, .3, 4).rotateX(Math.PI / 2).scale(1, .3, 1).translate(0, .02, .46), 0xe8ecef), wing(1), wing(-1)]);
  const birdMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: .12 });
  birdMat.onBeforeCompile = s => { s.uniforms.time = time; s.vertexShader = 'uniform float time;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float fl=sin(time*13.+instanceMatrix[3][0]*2.+instanceMatrix[3][1])*.8, ax=max(0.,abs(position.x)-.1); transformed.y+=ax*sin(fl); transformed.x=sign(position.x)*(min(abs(position.x),.1)+ax*cos(fl));'); };
  // 풍선과 끈
  const balloonGeo = merge([paint(lathe([[0, -1.22], [.12, -1.2], [.07, -1.1], [.28, -.82], [.62, -.3], [.8, .2], [.74, .62], [.46, .92], [0, 1.02]], 20), 0xffffff), paint(new THREE.CylinderGeometry(.012, .012, 2.6, 4).translate(0, -2.5, 0), 0xffffff)]);
  // 낙하산: 줄무늬 천과 줄
  const top = new THREE.SphereGeometry(3.1, 48, 8, 0, 6.2832, 0, 1.25).toNonIndexed(), tp = top.attributes.position, tc = new Float32Array(tp.count * 3), A = new THREE.Color(0xff4d3d), B = new THREE.Color(0xffffff);
  for (let i = 0; i < tp.count; i += 3) { const mx = (tp.getX(i) + tp.getX(i + 1) + tp.getX(i + 2)) / 3, mz = (tp.getZ(i) + tp.getZ(i + 1) + tp.getZ(i + 2)) / 3, c = Math.floor((Math.atan2(mz, mx) / 6.2832 + 1) * 12) % 2 ? A : B; for (let k = 0; k < 3; k++) c.toArray(tc, (i + k) * 3); }
  for (let i = 0; i < tp.count; i++) { const a = Math.atan2(tp.getZ(i), tp.getX(i)), e = Math.max(0, 1 - tp.getY(i) / 2.4); tp.setY(i, tp.getY(i) * .8 + Math.abs(Math.sin(a * 6)) * .34 * e); } top.computeVertexNormals(); top.setAttribute('color', new THREE.BufferAttribute(tc, 3));
  const lines = Array.from({ length: 8 }, (_, i) => { const a = i / 8 * 6.283, x = Math.cos(a) * 2.9, z = Math.sin(a) * 2.9, g = new THREE.CylinderGeometry(.018, .018, 1, 4).toNonIndexed(), from = new THREE.Vector3(x, 1, z), to = new THREE.Vector3(x * .12, -3.5, z * .12), d = to.clone().sub(from); g.scale(1, d.length(), 1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate(...from.add(to).multiplyScalar(.5)); return paint(g, 0xf1e6cf); });
  // 볼링 핀, 건초, 동전
  const pin = lathe([[0, 0], [.2, 0], [.26, .12], [.4, .75], [.37, 1.1], [.2, 1.6], [.17, 1.8], [.25, 2.12], [.2, 2.36], [0, 2.46]], 22), pp = pin.attributes.position, pc = new Float32Array(pp.count * 3); for (let i = 0; i < pp.count; i++) { const y = pp.getY(i); (y > 1.55 && y < 1.85 ? new THREE.Color(0xe01e37) : new THREE.Color(0xffffff)).toArray(pc, i * 3); } pin.setAttribute('color', new THREE.BufferAttribute(pc, 3)); pin.translate(0, -1.23, 0);
  const straw = canvasTex(512, 256, (x, w, h) => { x.fillStyle = '#b98f45'; x.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { const l = 30 + Math.random() * 40; x.strokeStyle = `hsl(${38 + Math.random() * 10} ${45 + Math.random() * 25}% ${30 + Math.random() * 45}%)`; x.lineWidth = .7 + Math.random() * 1.3; const a = Math.random() * w, b = Math.random() * h; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.random() * 40 - 8, b + Math.random() * 14 - 7); x.stroke(); } });
  const swirl = canvasTex(256, 256, (x, w) => { x.fillStyle = '#a27a38'; x.fillRect(0, 0, w, w); for (let i = 0; i < 2600; i++) { const r = Math.random() * 126, a = Math.random() * 6.283; x.strokeStyle = `hsl(${38 + Math.random() * 10} 50% ${28 + Math.random() * 44}%)`; x.lineWidth = 1.4; x.beginPath(); x.arc(128, 128, r, a, a + .25); x.stroke(); } });
  const baleMat = new THREE.MeshStandardMaterial({ map: straw, bumpMap: straw, bumpScale: 2, roughness: 1 }), baleEnd = new THREE.MeshStandardMaterial({ map: swirl, roughness: 1 });
  const coinTex = canvasTex(128, 128, x => { x.fillStyle = '#ffc61a'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#fff0a8'; x.lineWidth = 9; x.beginPath(); x.arc(64, 64, 50, 0, 7); x.stroke(); x.fillStyle = '#e08e00'; x.font = '900 78px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('★', 64, 68); });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc61a, metalness: .9, roughness: .18, emissive: 0x8a5200 }), face = new THREE.MeshStandardMaterial({ map: coinTex, metalness: .6, roughness: .22, emissive: 0x7a4a00 });
  // 밟는 구름의 웃는 얼굴과 무지개 테
  const smile = canvasTex(512, 256, x => { x.fillStyle = '#3b4663'; for (const a of [176, 336]) { x.beginPath(); x.ellipse(a, 92, 20, 29, 0, 0, 7); x.fill(); } x.fillStyle = '#fff'; for (const a of [183, 343]) { x.beginPath(); x.arc(a, 80, 8, 0, 7); x.fill(); } x.strokeStyle = '#3b4663'; x.lineWidth = 12; x.lineCap = 'round'; x.beginPath(); x.arc(256, 108, 44, .35, Math.PI - .35); x.stroke(); x.fillStyle = 'rgba(255,120,150,.55)'; for (const a of [120, 392]) { x.beginPath(); x.ellipse(a, 138, 30, 18, 0, 0, 7); x.fill(); } });
  const bow = canvasTex(512, 512, x => { const im = x.createImageData(512, 512); for (let j = 0; j < 512; j++) for (let i = 0; i < 512; i++) { const r = Math.hypot(i - 256, j - 256) / 256, t = (r - .7) / .27, k = (j * 512 + i) * 4; if (t < 0 || t > 1) continue; const c = new THREE.Color().setHSL((1 - t) * .8, 1, .6); im.data[k] = c.r * 255; im.data[k + 1] = c.g * 255; im.data[k + 2] = c.b * 255; im.data[k + 3] = Math.min(1, t * 6, (1 - t) * 6) * 235; } x.putImageData(im, 0, 0); });
  const [crate, box, drum] = await Promise.all([scan('crate', 1.9, .86, .92, Math.PI / 2), scan('box', 1.25, 1.02, 1.1), scan('drum', .82, 1.2, .82)]);
  const p = (geo, mat, n, o) => new Pool(scene, geo, mat, n, o);
  return {
    bird: p(birdGeo, birdMat, 36), balloon: p(balloonGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .13, emissive: 0xffffff, emissiveIntensity: .05 }), 44), chute: p(merge([top, ...lines]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: .06 }), 8),
    crate: p(...crate, 60), box: p(...box, 90), drum: p(...drum, 60), pin: p(pin, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .22 }), 48), bale: p(new THREE.CylinderGeometry(.85, .85, 1.3, 24).rotateZ(Math.PI / 2), [baleMat, baleEnd, baleEnd], 36),
    coin: p(new THREE.CylinderGeometry(.8, .8, .16, 26).rotateX(Math.PI / 2), [gold, face, face], 60), smile: p(new THREE.PlaneGeometry(8.4, 4.2), new THREE.MeshBasicMaterial({ map: smile, transparent: true, depthWrite: false }), 6, { shadow: false, order: 4 }), bow: p(new THREE.PlaneGeometry(21, 21), new THREE.MeshBasicMaterial({ map: bow, color: new THREE.Color(1.5, 1.5, 1.5), transparent: true, depthWrite: false }), 6, { shadow: false, order: 2 }),
  };
}
// 땅에 쌓인 것의 물리 크기: [반폭, 반높이, 반깊이] 또는 [반지름, 반높이]
export const SOLID = { crate: { half: [.95, .43, .46], bits: 'wood', snd: 'wood' }, box: { half: [.62, .51, .55], bits: 'wood', snd: 'pop' }, drum: { round: [.41, .6], bits: 'tin', snd: 'tin' }, pin: { round: [.34, 1.23], bits: 'white', snd: 'wood' }, bale: { lie: [.85, .65], bits: 'hay', snd: 'pop' } };
// 더미 모양: [종류, 옆, 위, 앞뒤, 돌림]
const stack = (k, w, h, rows) => rows.flatMap((n, r) => Array.from({ length: n }, (_, i) => [k, (i - (n - 1) / 2) * w, r * h, (r % 2) * .05, (Math.random() - .5) * .12]));
export const PILES = {
  boxes: () => stack('box', 1.32, 1.02, [4, 3, 2, 1]), tower: () => [...stack('crate', 1.98, .86, [2, 2, 1, 1]), ['box', -2.9, 0, .3, .4], ['box', 2.9, 0, -.2, 1]], crates: () => stack('crate', 1.98, .86, [3, 2, 1]),
  drums: () => stack('drum', .9, 1.2, [5, 4, 2]), bales: () => [['bale', -1.4, 0, 0, 0], ['bale', 0, 0, 0, 0], ['bale', 1.4, 0, 0, 0], ['bale', -.7, 1.5, 0, 0], ['bale', .7, 1.5, 0, 0], ['bale', 0, 3, 0, 0]],
  pins: () => [[0, 0], [-.75, -1.1], [.75, -1.1], [-1.5, -2.2], [0, -2.2], [1.5, -2.2]].map(([x, z]) => ['pin', x, 0, z, 0]), big: () => [...stack('box', 1.32, 1.02, [7, 6, 5, 4, 2]), ['drum', -5.6, 0, .4, 0], ['drum', 5.6, 0, .4, 0], ['drum', -6.5, 0, .2, 0], ['drum', 6.5, 0, .2, 0]],
};
