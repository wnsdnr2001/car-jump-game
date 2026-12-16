// 연기·불꽃(점), 튀는 조각(작은 상자), 무지개 꼬리, 땅에 퍼지는 먼지 고리
import * as THREE from 'three';

const rnd = (a, b) => a + Math.random() * (b - a), C = (h, k = 1) => new THREE.Color(h).multiplyScalar(k), pick = a => a[Math.floor(Math.random() * a.length)];
const FOG = '#ifdef USE_FOG\n#endif';

class Points {
  constructor(scene, n, map) { // map 이 있으면 연기, 없으면 빛
    this.n = n; this.i = 0; for (const [k, m] of [['p', 3], ['v', 3], ['c', 4], ['s', 2], ['life', 1], ['max', 1], ['grow', 1], ['g', 1], ['a', 1], ['drag', 1]]) this[k] = new Float32Array(n * m); this.max.fill(1);
    const geo = this.geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); geo.setAttribute('color', new THREE.BufferAttribute(this.c, 4)); geo.setAttribute('size', new THREE.BufferAttribute(this.s, 2));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { scale: { value: 1 }, map: { value: map } }, transparent: true, depthWrite: false, blending: map ? THREE.NormalBlending : THREE.AdditiveBlending,
      vertexShader: 'attribute vec2 size; attribute vec4 color; varying vec4 c; varying float r; uniform float scale; void main(){ c=color; r=size.y; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(size.x*scale/max(-m.z,.1),900.); vec4 n=projectionMatrix*vec4(m.xy,m.z+min(size.x*.8,-m.z*.6),1.); gl_Position.z=n.z/n.w*gl_Position.w; }', // 깊이를 앞으로 당겨서 땅에 닿은 자리가 칼로 자른 듯 끊기지 않게
      fragmentShader: map
        ? 'uniform sampler2D map; varying vec4 c; varying float r; void main(){ float a=r*6.283, k=floor(fract(r*7.)*4.); vec2 q=gl_PointCoord-.5; q=mat2(cos(a),-sin(a),sin(a),cos(a))*q*.95; if(max(abs(q.x),abs(q.y))>.495) discard; vec3 t=texture2D(map,(q+.5+vec2(mod(k,2.),floor(k*.5)))*.5).rgb; float al=c.a*t.r; if(al<.01) discard; gl_FragColor=vec4(c.rgb*mix(.5,1.25,t.g),al); }'
        : 'varying vec4 c; varying float r; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,0.,d); a*=a; gl_FragColor=vec4(c.rgb*(.7+a*a*1.6),c.a*a); if(gl_FragColor.a<.01) discard; }',
    });
    const m = new THREE.Points(geo, this.mat); m.frustumCulled = false; m.renderOrder = map ? 4 : 5; scene.add(m);
  }
  add(x, y, z, vx, vy, vz, size, life, color, alpha = 1, grow = 0, gravity = 0, drag = 0) {
    const i = this.i = (this.i + 1) % this.n;
    this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.c.set([color.r, color.g, color.b, alpha], i * 4); this.s.set([size, Math.random()], i * 2);
    this.life[i] = this.max[i] = life; this.grow[i] = grow; this.g[i] = gravity; this.a[i] = alpha; this.drag[i] = drag;
  }
  update(dt) {
    const { p, v, c, s, life } = this; let live = false;
    for (let i = 0; i < this.n; i++) {
      if (life[i] <= 0) { s[i * 2] = 0; continue; }
      live = true; life[i] -= dt; v[i * 3 + 1] -= this.g[i] * dt; const k = Math.exp(-this.drag[i] * dt);
      for (let j = 0; j < 3; j++) { v[i * 3 + j] *= k; p[i * 3 + j] += v[i * 3 + j] * dt; }
      if (p[i * 3 + 1] < .05) { p[i * 3 + 1] = .05; v[i * 3 + 1] *= -.4; }
      const u = Math.max(0, life[i] / this.max[i]); s[i * 2] += this.grow[i] * dt; c[i * 4 + 3] = this.a[i] * Math.min(1, u * 1.6);
    }
    if (live || this.live) for (const a of Object.values(this.geo.attributes)) a.needsUpdate = true; this.live = live;
  }
}

// 무지개 꼬리: 지나온 자리를 잇는 빛의 띠
const BOW = ['#ff3b5c', '#ff9a3c', '#ffe94a', '#4cf07a', '#3fc8ff', '#6a6cff', '#d05cff'];
class Trail {
  constructor(scene, n = 70) {
    this.n = n; this.pts = []; this.t = 0; this.pos = new Float32Array(n * 6); this.uv = new Float32Array(n * 4); this.col = new Float32Array(n * 8);
    const idx = []; for (let i = 0; i < n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    const canvas = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const m = new THREE.CanvasTexture(cv); m.colorSpace = THREE.SRGBColorSpace; m.wrapT = THREE.RepeatWrapping; return m; };
    const bow = (x, w, h) => { const g = x.createLinearGradient(0, 0, w, 0); BOW.forEach((c, i) => g.addColorStop(.06 + i / 6 * .88, c)); x.fillStyle = g; x.fillRect(0, 0, w, h); };
    const soft = (x, w, h, e) => { const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(e, '#000'); g.addColorStop(1 - e, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(0, 0, w, h); };
    const base = canvas(256, 4, (x, w, h) => { bow(x, w, h); soft(x, w, h, .16); });
    const shine = this.shine = canvas(256, 512, (x, w, h) => {
      bow(x, w, h); x.fillStyle = 'rgba(0,0,0,.72)'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 46; i++) { const sx = Math.random() * w, sy = Math.random() * h, len = 60 + Math.random() * 200, g = x.createLinearGradient(0, sy, 0, sy + len); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, `rgba(255,255,255,${.35 + Math.random() * .5})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; for (const o of [0, -h]) x.fillRect(sx, sy + o, 1.5 + Math.random() * 3, len); }
      x.globalCompositeOperation = 'source-over'; soft(x, w, h, .1);
    });
    const geo = this.geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(this.col, 4)); geo.setIndex(idx); geo.setDrawRange(0, 0);
    const mat = o => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true, fog: false, ...o });
    [mat({ map: base, opacity: .9 }), mat({ map: shine, blending: THREE.AdditiveBlending, opacity: 1 })].forEach((m, i) => { m.color.setScalar(i ? 2 : 1.3); const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = 4 + i; scene.add(mesh); });
  }
  update(dt, on, x, y, z, w) {
    const p = this.pts, last = p[1]; this.t += dt; this.shine.offset.y = this.t * 1.6;
    if (on) { if (!last || Math.hypot(x - last.x, y - last.y, z - last.z) > 1.3) p.splice(1, 0, { x, y, z, w }); p[0] = { x, y, z, w }; if (p.length > this.n) p.pop(); }
    else if (p.length) { this.gone = (this.gone || 0) + dt * 80; while (this.gone >= 1 && p.length) { p.pop(); this.gone--; } }
    const len = Math.max(2, p.length), pulse = .88 + Math.sin(this.t * 14) * .12;
    for (let i = 0; i < p.length; i++) {
      const q = p[i], k = i / (len - 1), wave = Math.sin(i * .42 - this.t * 9), half = q.w / 2 * (1 + k * .9) * (1 + wave * .05 * Math.min(1, i / 3)), h = q.y + wave * .12 * Math.min(1, i / 4), a = Math.min(1, i / 1.5 + .35) * (1 - k) ** 1.1 * pulse;
      this.pos.set([q.x - half, h, q.z, q.x + half, h, q.z], i * 6); this.uv.set([0, i * .07, 1, i * .07], i * 4); this.col.set([1, 1, 1, a, 1, 1, 1, a], i * 8);
    }
    for (const k of ['position', 'uv', 'color']) this.geo.attributes[k].needsUpdate = true; this.geo.setDrawRange(0, Math.max(0, p.length - 1) * 6);
  }
  clear() { this.pts.length = 0; this.geo.setDrawRange(0, 0); }
}

const RAINBOW = [0xff2d2d, 0xff922b, 0xffe03d, 0x3ddc5a, 0x339af0, 0x4c4fd8, 0xb24dff].map(h => C(h, 1.4));
export const TIRE = C(0xd5dae0, .75); const FIRE = [C(0xffe9a0, 2.2), C(0xffb020, 2.2), C(0xff6a12, 2)], SMOKE = [C(0xe9ecef, .7), C(0xced4da, .6), C(0xadb5bd, .5)], WHITE = [C(0xffffff, 1.1)], BITS = [C(0x22262b), C(0xd9dee3), C(0xf2a900), C(0xd00f1e), C(0xf5f6f8)];
export const PAPER = [0xff3b5c, 0xffc233, 0x3ddc5a, 0x339af0, 0xb24dff, 0xffffff].map(h => C(h)), FEATHER = [C(0xffffff), C(0xeef1f4), C(0xdfe5ea)], WOOD = [0xb58a5a, 0x8d6a42, 0xd2aa78].map(h => C(h));
const N = 180;

export class Fx {
  constructor(scene) {
    const puff = new THREE.TextureLoader().load('assets/common/puff.webp'); puff.flipY = false;
    this.smoke = new Points(scene, 240, puff); this.spark = new Points(scene, 460); this.trail = new Trail(scene); this.dustColor = C(0xb7a27a, .8);
    this.bits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ metalness: .2, roughness: .6 }), N); this.bits.frustumCulled = false; this.bits.castShadow = true; scene.add(this.bits);
    this.list = Array.from({ length: N }, () => ({ life: 0, g: 16, d: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: new THREE.Vector3() })); this.k = 0; this.o = new THREE.Object3D();
    for (let i = 0; i < N; i++) this.bits.setColorAt(i, WHITE[0]);
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.lineCap = 'round'; x.filter = 'blur(2px)'; // 퍼지는 물결: 끊긴 가는 고리 여러 겹
    for (const [r, w, al] of [[120, 5, .35], [168, 8, .5], [206, 14, .75], [232, 7, .5]]) for (let i = 0; i < 70; i++) { const a = rnd(0, 6.283); x.strokeStyle = `rgba(255,255,255,${al * rnd(.15, .8)})`; x.lineWidth = w * rnd(.3, 1); x.beginPath(); x.arc(256, 256, r + rnd(-w, w), a, a + rnd(.08, .5)); x.stroke(); }
    this.wave = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false })); this.wave.renderOrder = 3; this.wave.visible = false; this.waveT = 1; scene.add(this.wave);
  }
  clear() { this.smoke.life.fill(0); this.spark.life.fill(0); for (const b of this.list) b.life = 0; this.trail.clear(); }
  resize(h, fov) { const s = h / (2 * Math.tan(fov * Math.PI / 360)); this.smoke.mat.uniforms.scale.value = this.spark.mat.uniforms.scale.value = s; }
  bit(x, y, z, vx, vy, vz, sx, sy, sz, color, life, g = 16, d = 0) { // 조각 하나. g: 무게, d: 공기에 걸리는 정도
    const j = this.k = (this.k + 1) % N, b = this.list[j]; Object.assign(b, { life, g, d }); b.p.set(x, y, z); b.v.set(vx, vy, vz); b.w.set(rnd(-14, 14), rnd(-14, 14), rnd(-14, 14)); b.s.set(sx, sy, sz); this.bits.setColorAt(j, color); this.bits.instanceColor.needsUpdate = true;
  }
  debris(x, y, z, speed, n, colors = BITS, size = 1) { for (let i = 0; i < n; i++) this.bit(x + rnd(-.8, .8), y + rnd(-.3, .5), z + rnd(-.5, .5), rnd(-7, 7), rnd(3, 10), -speed + rnd(-8, 5), rnd(.08, .34) * size, rnd(.03, .1) * size, rnd(.08, .4) * size, pick(colors), rnd(1, 2)); }
  crash(x, y, z, speed, power = 1, colors = BITS) {
    for (let i = 0; i < 46 * power; i++) this.spark.add(x + rnd(-.6, .6), y + rnd(-.3, .5), z, rnd(-9, 9), rnd(1, 11), -speed + rnd(-10, 8), rnd(.12, .4), rnd(.3, .8), pick(FIRE), 1, 0, 14);
    for (let i = 0; i < 3 * power; i++) this.spark.add(x, y, z, rnd(-1, 1), 1, -speed, rnd(2.4, 4), .13, FIRE[1], .5, 12);
    for (let i = 0; i < 9 * power; i++) this.smoke.add(x + rnd(-1, 1), y + rnd(-.5, .5), z + rnd(-.5, .5), rnd(-4, 4), rnd(.5, 4), -speed * .85 + rnd(-3, 3), rnd(1.2, 2.6), rnd(.7, 1.5), pick(SMOKE), .6, 4, 0, 1.5);
    this.debris(x, y, z, speed, 16 * power, colors);
  }
  land(x, z, speed, power = 1, color = this.dustColor) { // 땅에 쾅: 사방으로 퍼지는 흙먼지
    for (let i = 0; i < 44 * power; i++) { const a = i / 44 * 6.283 * 3, r = rnd(7, 24) * power; this.smoke.add(x + Math.cos(a) * 1.5, rnd(.3, 1.2), z + Math.sin(a) * 1.5, Math.cos(a) * r, rnd(1, 9), Math.sin(a) * r - speed * .3, rnd(2.2, 4.4), rnd(1, 2.3), color, .62, rnd(4, 8), 0, 2.4); }
    for (let i = 0; i < 30 * power; i++) this.bit(x + rnd(-1, 1), .3, z, rnd(-12, 12), rnd(6, 19), -speed * rnd(.1, .9), rnd(.1, .4), rnd(.08, .25), rnd(.1, .4), color, rnd(1.2, 2.4), 20);
    this.wave.position.set(x, .25, z); this.wave.material.color.copy(color).multiplyScalar(.8); this.waveT = 0; this.crash(x, .8, z, speed * .7, 1.3 * power);
  }
  splash(x, y, z, speed, power = 1) { // 물보라
    for (let i = 0; i < 42 * power; i++) { const a = rnd(0, 6.283), r = rnd(3, 13) * power; this.smoke.add(x + Math.cos(a), y + .3, z + Math.sin(a), Math.cos(a) * r, rnd(6, 24) * power, Math.sin(a) * r - speed * .35, rnd(.6, 1.9), rnd(.5, 1.2), WHITE[0], .7, 2, 18, .5); }
    for (let i = 0; i < 110 * power; i++) this.spark.add(x + rnd(-1.5, 1.5), y + .4, z, rnd(-12, 12), rnd(5, 26) * power, -speed * rnd(.1, .7), rnd(.12, .34), rnd(.7, 1.6), WHITE[0], .55, 0, 20);
    this.wave.position.set(x, y + .12, z); this.wave.material.color.setScalar(.8); this.waveT = 0;
  }
  scatter(x, y, z, speed, n, colors, size, g = 3, d = 2.4) { for (let i = 0; i < n; i++) this.bit(x + rnd(-1.6, 1.6), y + rnd(-1, 1), z + rnd(-1.6, 1.6), rnd(-11, 11), rnd(-3, 11), -speed * rnd(.5, 1.05) + rnd(-8, 8), rnd(.5, 1) * size, .02, rnd(.2, .5) * size, pick(colors), rnd(1.4, 2.6), g, d); } // 깃털·색종이: 천천히 흩날린다
  puff(x, y, z, speed, n = 22, size = 1) { for (let i = 0; i < n; i++) this.smoke.add(x + rnd(-3, 3), y + rnd(-1, 1), z + rnd(-2, 2), rnd(-9, 9), rnd(-6, 3), -speed * .5 + rnd(-8, 8), rnd(2, 4.5) * size, rnd(.6, 1.2), WHITE[0], .75, 6, 0, 2); }
  flame(x, y, z, vx, vy, vz) { for (let i = 0; i < 3; i++) this.spark.add(x + rnd(-.06, .06), y + rnd(-.06, .06), z + rnd(0, 1.2), vx + rnd(-.6, .6), vy + rnd(-.6, .6), vz + rnd(10, 26), rnd(.45, .85), rnd(.06, .17), FIRE[1 + (i & 1)], .55, -1.5); if (Math.random() < .6) this.smoke.add(x, y, z + 2, vx * .2 + rnd(-.6, .6), vy * .2 + rnd(-1, .4), vz * .2, rnd(.9, 1.6), rnd(.8, 1.5), SMOKE[0], .4, 3.4, 0, 1); }
  star(x, y, z, vy, vz) { this.spark.add(x + rnd(-.9, .9), y + rnd(0, .9), z, rnd(-2, 2), vy * .5 + rnd(0, 3), vz * rnd(.25, .6), rnd(.3, .6), rnd(.35, .7), pick(RAINBOW), 1, -.4); }
  ring(x, y, z, vz, colors = RAINBOW) { colors.forEach((c, k) => { for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, r = 6 + k * 1.5; this.spark.add(x, y, z, Math.cos(a) * r, Math.sin(a) * r, vz + rnd(-2, 2), .7, .7, c, 1, .3); } }); }
  twinkle(x, y, z, vz) { for (let k = 0; k < 8; k++) this.spark.add(x, y, z, rnd(-4, 4), rnd(0, 5), vz + rnd(-3, 3), .45, .45, RAINBOW[2], 1, 0, 8); }
  dust(x, y, z, speed, size = 1, color = this.dustColor) { this.smoke.add(x, y + .15, z, rnd(-1, 1), rnd(.3, 1.4), -speed * .5, .6 * size, rnd(.5, .9), color, .4, 3.2 * size, 0, 1); }
  update(dt) {
    this.smoke.update(dt); this.spark.update(dt);
    this.list.forEach((b, i) => {
      if (b.life > 0) {
        b.life -= dt; b.v.y -= b.g * dt; if (b.d) b.v.multiplyScalar(Math.exp(-b.d * dt)); b.p.addScaledVector(b.v, dt); b.r.x += b.w.x * dt; b.r.y += b.w.y * dt; b.r.z += b.w.z * dt;
        if (b.p.y < .04) { b.p.y = .04; b.v.y *= -.35; b.v.x *= .7; b.v.z *= .7; b.w.multiplyScalar(.6); }
      }
      this.o.position.copy(b.p); this.o.rotation.copy(b.r); this.o.scale.copy(b.s).multiplyScalar(b.life > 0 ? Math.min(1, b.life * 4) : 0); this.o.updateMatrix(); this.bits.setMatrixAt(i, this.o.matrix);
    });
    this.bits.instanceMatrix.needsUpdate = true;
    if (this.waveT < 1) { this.waveT = Math.min(1, this.waveT + dt * 1.25); const q = 1 - (1 - this.waveT) ** 3; this.wave.visible = this.waveT < 1; this.wave.scale.setScalar(4 + q * 64); this.wave.material.opacity = (1 - this.waveT) ** 1.3 * .7; }
  }
}
