// 한 판: 길 → 언덕 → 날기 → 쾅 → 깃발. 길과 하늘은 계산(rules.js)대로 움직이고, 땅에 닿는 순간부터 물리(Rapier)로 구른다
import * as THREE from 'three';
import RAPIER from 'rapier';
import { topSpeed, takeoff, flightStep, firstRocket, fireRocket, rocketReady, skyHit, bounce, ringBoost, level, cloudSpot, placeEnd, path, hitPay, FLY } from './rules.js';
import { MAPS } from './maps.js';
import { HILL, roadY, roadPitch, canvasTex } from './world.js';
import { PAPER, FEATHER, WOOD, TIRE } from './fx.js';
import { SOLID, PILES } from './things.js';
import { sfx, say, engineSpeed, engineOff, wind, windOff } from './sound.js';

export const initPhysics = () => RAPIER.init();
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = THREE.MathUtils.lerp, V = (x, y, z) => new THREE.Vector3(x, y, z);
const TIN = [0xe03131, 0x1971c2, 0xced4da].map(c => new THREE.Color(c)), HAY = [0xd9b45f, 0xb98f45, 0xf0d489].map(c => new THREE.Color(c)), GOLD = [0xfff3a8, 0xffd43b, 0xff9d1f].map(c => new THREE.Color(c)), NEON = [0x5cffb0, 0x39c8ff, 0xc77dff].map(c => new THREE.Color(c)), BITS = { wood: WOOD, tin: TIN, white: FEATHER, hay: HAY, duck: [0xffcc14, 0xffb90a, 0xff7a12].map(c => new THREE.Color(c)), party: PAPER, cone: [0xff5a12, 0xffffff].map(c => new THREE.Color(c)), rubber: [0x1c1e22, 0x2e3238].map(c => new THREE.Color(c)), snow: [0xffffff, 0xe6f0ff].map(c => new THREE.Color(c)), ice: [0xb5e4ff, 0xe8f8ff, 0x7fc8f0].map(c => new THREE.Color(c)), rock: [0x8d8880, 0x5f5b55].map(c => new THREE.Color(c)) };
const DRUM = [0xff5a4d, 0x4da3ff, 0x5fd068, 0xffc233], BALLOON = [0xff2d46, 0xffb300, 0x22c55e, 0x2f8dff, 0xa64dff, 0xff5fa8], LANE = 7, MEDAL = ['#ffd43b', '#dfe6ee', '#e8975a'];
const ROW = 15, SIDE = 30; // 땅의 더미 사이 거리(m), 하늘에서 옆으로 가는 빠르기(m/s)
const ORDER = Object.keys(MAPS), hash = k => Math.abs(Math.sin(k * 12.9898 + 4.1) * 43758.5453) % 1;
const q1 = new THREE.Quaternion(), e1 = new THREE.Euler(), v1 = V(), v2 = V();

export class Run {
  constructor(world, fx, camera, hud, things) {
    Object.assign(this, { world, fx, camera, hud, things, scene: world.scene, active: false, sky: [], rows: new Map(), loose: [], wheels: [], targetX: 0, held: false, parked: [], speedFx: 0 });
    this.phys = new RAPIER.World({ x: 0, y: -16, z: 0 }); this.floor = this.phys.createCollider(RAPIER.ColliderDesc.cuboid(300, 2, 6000).setTranslation(0, -2, -5000).setFriction(.5).setRestitution(.2));
    const s = this.scene, flat = (w, h, map, o) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, ...o })); s.add(m); return m; };
    // 초록 화살표 발판
    const pad = canvasTex(256, 512, x => { const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, 'rgba(47,255,110,.8)'); g.addColorStop(1, 'rgba(20,160,70,.2)'); x.fillStyle = g; x.fillRect(0, 0, 256, 512); x.strokeStyle = '#f2fff2'; x.lineWidth = 40; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(40, 190 + i * 140); x.lineTo(128, 100 + i * 140); x.lineTo(216, 190 + i * 140); x.stroke(); } x.strokeStyle = '#a8ffb5'; x.lineWidth = 14; x.strokeRect(7, 7, 242, 498); });
    this.pads = Array.from({ length: 4 }, () => flat(2.9, 6.4, pad, { color: new THREE.Color(1.7, 1.7, 1.7), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    // 땅에 커지는 내 차 그림자
    this.drop = flat(1, 1, canvasTex(128, 128, x => { const g = x.createRadialGradient(64, 64, 10, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); })); this.drop.renderOrder = 1;
    // 거리 숫자: 100 m 마다 풀밭에 흰 칠
    const nums = canvasTex(2048, 1152, () => {}), pos = [], uv = [], idx = [];
    for (const cx of [0, -92, 92]) for (let i = 0; i < 36; i++) { const z = -(i + 1) * 100, u = i % 4 / 4, v = 1 - Math.floor(i / 4) / 9, k = pos.length / 3; pos.push(cx - 26, .14, z - 6.5, cx + 26, .14, z - 6.5, cx + 26, .14, z + 6.5, cx - 26, .14, z + 6.5); uv.push(u, v, u + .25, v, u + .25, v - 1 / 9, u, v - 1 / 9); idx.push(k, k + 2, k + 1, k, k + 3, k + 2); }
    const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ng.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); ng.setIndex(idx); this.numbers = new THREE.Mesh(ng, new THREE.MeshBasicMaterial({ map: nums, transparent: true, depthWrite: false, opacity: .92, color: new THREE.Color(1.15, 1.15, 1.15), polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); this.numbers.frustumCulled = false; s.add(this.numbers);
    // 깃발: 기록 셋과 이번 판 하나
    const flag = (text, color, h) => { const g = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(h * .009, h * .012, h, 10).translate(0, h / 2, 0), new THREE.MeshStandardMaterial({ color: 0xf1f3f5, metalness: .7, roughness: .25 })), ball = new THREE.Mesh(new THREE.SphereGeometry(h * .025, 16, 12).translate(0, h, 0), new THREE.MeshStandardMaterial({ color: 0xffd43b, metalness: .9, roughness: .2 }));
      const w = h * .5, cloth = new THREE.Mesh(new THREE.PlaneGeometry(w, w * .62, 14, 4).translate(w / 2, h - w * .34, 0), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .7, map: canvasTex(512, 318, (x, a, b) => { x.fillStyle = color; x.fillRect(0, 0, a, b); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 18; x.strokeRect(16, 16, a - 32, b - 32); x.font = '900 220px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#2b2b33'; x.fillText(text, a / 2, b / 2 + 14); }) }));
      cloth.material.onBeforeCompile = c => { c.uniforms.time = world.time; c.vertexShader = 'uniform float time;\n' + c.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.z+=sin(position.x*1.5-time*6.)*.06*position.x; transformed.y+=sin(position.x*1.1-time*5.)*.03*position.x;'); };
      pole.castShadow = cloth.castShadow = true; g.add(pole, ball, cloth); g.visible = false; s.add(g); return g; };
    this.records = MEDAL.map((c, i) => flag(String(i + 1), c, 15)); this.mine = flag('🏁', '#ff4d6d', 5.2); this.pair = [flag('👦', '#ff5a5a', 15), flag('👨', '#4d8dff', 15)]; // pair: 대결하는 두 사람의 제일 먼 자리
    this.snd = {};
  }
  get top() { return topSpeed(this.info.cls, this.save.engine); }
  get dist() { return this.s ? Math.max(this.s.d, this.far) : 0; }
  result() { return { dist: Math.round(this.dist), hits: this.hits, coins: this.coins, pile: this.pile }; }

  clear() {
    for (const o of this.sky) this.drop1(o); for (const [k] of this.rows) this.dropRow(k); for (const p of this.loose) if (p.body) this.phys.removeRigidBody(p.body);
    for (const w of this.wheels) { this.phys.removeRigidBody(w.body); this.scene.remove(w.mesh); } if (this.body) this.phys.removeRigidBody(this.body); if (this.car) this.scene.remove(this.car.root); if (this.clouds) { this.scene.remove(this.clouds); this.clouds.geometry.dispose(); }
    for (const c of this.parked) this.scene.remove(c.root); for (const p of Object.values(this.things)) p.clear(); for (const f of [this.mine, ...this.records, ...this.pair]) f.visible = false; this.next?.drop(); for (const p of this.pads) p.visible = false;
    Object.assign(this, { sky: [], rows: new Map(), loose: [], wheels: [], body: null, car: null, clouds: null, next: null, active: false, s: null, parkFree: [] }); this.drop.visible = this.numbers.visible = false; this.fx.trail.clear();
  }
  // car: 내 차, parked: 땅에 세워 둔 차들, marks: 땅에 꽂을 깃발 [{ d, icon, flag }], help: 구름을 더 잘 밟게 돕기
  start({ save, info, car, parked, marks, help = 1 }) {
    this.clear(); const top = topSpeed(info.cls, save.engine), z0 = this.z0 = HILL.len + 2.5 * top + 15;
    Object.assign(this, { save, info, car, parked, parkFree: [...parked], marks: marks.map(m => ({ ...m })), help, base: 0, place: 0, next: null, asked: false, passing: 0, retry: 0, ufoAt: 2, shown: 0, guide: null, active: true, go: false, phase: 'ready', t: 0, x: 0, y: 0, z: z0, v: 0, vx: 0, roll: 0, yaw: 0, pitch: 0, targetX: 0, boost: 0, padHits: 0, armed: false, first: false, readyT: 0, burn: 0, slow: 0, slowRate: 1, shake: 0, far: 0, hits: 0, coins: 0, pile: 0, crashT: 0, still: 0, endT: 0, whistled: false, side: 0, kinds: [], snd: {} });
    this.settle();
    car.root.position.set(0, .06, z0); car.root.rotation.set(0, 0, 0, 'YXZ'); this.scene.add(car.root); car.under.visible = true;
    const pz = [HILL.len + top * 1.5 + 8, HILL.len + top * .5 + 4, HILL.len * .72, HILL.len * .34]; this.pads.forEach((p, i) => { const z = pz[i], x = pick([-3, 0, 3]); p.position.set(x, roadY(z) + .1, z); p.rotation.x = roadPitch(z); p.visible = true; p.used = false; });
    this.clouds = this.world.cloudMesh(Array.from({ length: 6 }, (_, i) => [0, -90, 0, .01, i % 3]), this.world.map.cloudMat); this.clouds.renderOrder = 3; this.scene.add(this.clouds); this.cloudN = 0;
    this.rowsAt(0); this.off = V(3.4, 1.7, 7.4); this.aim = V(-1.4, 1.3, -8); this.cam(0, true);
  }
  // 지금 있는 장소에 맞추기: 바닥, 먼지 색, 거리 숫자, 깃발. 자리는 z = base - 거리
  settle() {
    const cfg = this.cfg = this.world.map.cfg, { base } = this; this.wet = cfg.surface === 'water'; this.floor.setTranslation({ x: 0, y: this.wet ? -2.5 : -2, z: -5000 }); // 바다에서는 반쯤 잠겨 떠 있다
    this.fx.dustColor.setRGB(...(cfg.dust || [.5, .42, .27])); this.numbers.visible = true; this.numbers.geometry.setDrawRange(0, cfg.city ? 216 : Infinity);
    const t = this.numbers.material.map, x = t.image.getContext('2d'); x.clearRect(0, 0, 2048, 1152); x.fillStyle = '#fff'; x.font = '900 104px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i < 36; i++) { const cx = i % 4 * 512 + 256, cy = Math.floor(i / 4) * 128 + 64, n = base + (i + 1) * 100, w = n > 9999 ? 190 : 170; x.fillText(n, cx, cy + 6); x.fillRect(cx - 250, cy - 5, 250 - w, 10); x.fillRect(cx + w, cy - 5, 250 - w, 10); } t.needsUpdate = true;
    this.marks.forEach((m, i) => { m.x = [-16, 14, -22][i]; m.flag.visible = m.d > base && m.d < base + 6000; m.flag.position.set(this.x + m.x, 0, base - m.d); });
  }
  sound(name, gap = .09) { if (!(this.t - (this.snd[name] ?? -9) < gap)) { this.snd[name] = this.t; sfx[name](); } }
  screen(x, y, z) { v1.set(x, y, z).project(this.camera); return [(v1.x * .5 + .5) * innerWidth, (-v1.y * .5 + .5) * innerHeight]; }

  // ── 로켓 ──
  get button() { // 화면의 🚀 단추: 얼마나 찼는지, 누를 수 있는지
    if (this.phase === 'road') return { fill: this.armed ? 1 : clamp(1 - (this.z - HILL.len * .3) / (HILL.len * .5), 0, 1), on: !this.armed && this.z < HILL.len * .8 };
    if (this.phase === 'fly') return this.first ? { fill: this.s.charge, on: rocketReady(this.s) } : { fill: 1, on: true };
    return { fill: 0, on: false, gone: true };
  }
  press() {
    if (this.phase === 'road' && this.z < HILL.len * .8) { if (!this.armed) { this.armed = true; sfx.tick(); } return true; }
    if (this.phase !== 'fly') return false; if (!this.first) { this.ignite(true); return true; } return rocketReady(this.s) ? (this.ignite(), true) : false;
  }
  ignite(first) {
    if (first) { this.first = true; firstRocket(this.s); } else if (!fireRocket(this.s)) return;
    this.burn = 1.7; this.readyT = 0; this.shake = Math.max(this.shake, .5); sfx.rocket(); navigator.vibrate?.(110); this.fx.ring(this.x, this.y + .6, this.z, -this.s.vd); this.hud.boost(); if (!first) say('rocket'); this.plan(true);
  }

  // ── 하늘에 놓기: 지금 날아갈 길을 계산해서 그 위에 놓는다 ──
  plan(moved) { // moved: 로켓이나 고리로 길이 바뀌었다 → 앞에 있던 구름은 새 길로 미끄러져 간다
    const { s } = this, lv = level(s), old = moved ? this.sky.filter(o => o.kind === 'cloud' && !o.hit && o.z < this.z) : [], spot = cloudSpot(s), p = path(s), Z = d => this.base - d;
    for (const o of this.sky) if (!o.hit && !old.includes(o) && o.z < this.z - s.vd * 1.6) o.dead = true; // 멀리 있던 것은 치운다
    let cx = this.x;
    if (spot && old.length) { for (const o of old) { o.to = { y: spot.y - 3.2, z: Z(spot.d) }; if (!spot.rocket) this.unsign(o); } cx = old[old.length >> 1].x; }
    else if (spot) {
      if (!lv) { cx += pick([-.8, 0, 0, .8]) * LANE; for (const k of s.clouds ? [-1, 0, 1].filter(k => !k || Math.random() < .75) : [-1, 0, 1]) this.put('cloud', cx + k * 2.2 * LANE, spot.y, spot.d); } // 셋씩
      else { cx += pick([-1, 1]) * Math.min(lv === 1 ? 11 + (s.clouds - FLY.easy) * 4 + rnd(0, 14) : rnd(8, 38 + (s.clouds - FLY.far) * 3), (spot.t - 1.2) * SIDE * .55); this.put('cloud', cx, spot.y, spot.d, spot.rocket); } // 하나씩, 점점 옆으로
    }
    const end = spot ? spot.d - s.vd * .45 : Infinity, from = s.t + (moved ? .9 : 1.05); let lane = 0, i = p.findIndex(q => q.t > from), n = 0;
    for (; i > 0 && i < p.length; n++) { // 쾅 할 것들: 구름까지 가는 길 둘레에
      const q = p[i]; if (q.d > end || q.y < 12) break; if (!this.kinds.length) this.kinds = [...(this.cfg.air || ['bird', 'balloon', 'chute', 'coins', 'drone', 'ring', 'balloon', 'bird'])].sort(() => Math.random() - .5);
      const at = d => spot ? lerp(this.x, cx, clamp((d - s.d) / (spot.d - s.d), 0, 1)) : this.x, left = spot ? (end - q.d) / s.vd : 9, ufo = lv && s.clouds >= this.ufoAt && Math.random() < .3, next = clamp(lane + pick([-2, -1, 1, 2]), -2, 2), kind = ufo ? 'ufo' : left < 1 && lv ? 'coins' : this.kinds.pop();
      if (kind === 'coins') { const to = left < 1 && lv ? 0 : next; for (let k = 0; k < 5; k++) { const c = p[i + k * 3]; if (c && c.d < end) this.put('coin', at(c.d) + lerp(lane, to, k / 4) * LANE, c.y, c.d); } i += 16; lane = to; }
      else { if (ufo) this.ufoAt = s.clouds + 3; this.put(kind, at(q.d) + next * LANE + rnd(-.8, .8), q.y, q.d, Math.atan2(q.vy, q.vd)); i += 17; lane = next; }
    }
  }
  unsign(o) { o.parts = o.parts.filter(p => p.pool !== this.things.sign || p.pool.put(p.i)); } // 로켓을 썼으면 🚀 표시를 뗀다
  put(kind, x, y, d, extra) {
    const T = this.things, o = { kind, x, y: y + .7, z: this.base - d, parts: [], born: this.world.time.value, hit: false, r: 3.1 }, part = (pool, dx, dy, dz, color, more) => { const i = T[pool].take(color); if (i !== undefined) o.parts.push({ pool: T[pool], i, dx, dy, dz, ...more }); };
    if (kind === 'bird') { for (let k = 0; k < 6; k++) part('bird', (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 1.5, -Math.ceil(k / 2) * .25 + rnd(-.2, .2), Math.ceil(k / 2) * 1.2, undefined, { s: 1.7 }); }
    else if (kind === 'balloon') for (let k = 0; k < 8; k++) { const a = k * 2.4, r = .75 * Math.sqrt(k); part('balloon', Math.cos(a) * r, Math.sin(a) * r * .8 + .6, rnd(-.6, .6), BALLOON[(k + (o.born * 10 | 0)) % 6], { s: 1.05 }); }
    else if (kind === 'chute') { part('chute', 0, 4.1, 0); part('crate', 0, 0, 0, undefined, { s: 1.35 }); }
    else if (kind === 'drone') for (const [a, b, c] of [[0, 0, 0], [-3, .9, 2.4], [3, .9, 2.4]]) part('drone', a, b, c, undefined, { s: a ? 1.5 : 2 });
    else if (kind === 'ufo') { part('ufo', 0, 0, 0); o.r = 5.2; }
    else if (kind === 'ring') { part('ring', 0, 0, 0); o.r = 4.4; o.pitch = extra; }
    else if (kind === 'coin') { part('coin', 0, 0, 0); o.r = 2.4; }
    else if (kind === 'cloud') { o.slot = this.cloudN++ % 6; o.y = y - 3.2; o.r = 5.6; part('bow', 0, 1.2, -1.2); part('smile', 0, .6, 1); if (extra) part('sign', 0, 12.5, .5); }
    if (o.parts.length) this.sky.push(o);
  }
  drop1(o) { for (const p of o.parts) p.pool.put(p.i); if (o.kind === 'cloud') this.cloud(o, 0); }
  cloud(o, s) { const a = this.clouds.geometry.attributes.a; if (o.slot !== undefined) { a.setXYZW(o.slot, o.x, s ? o.y : -90, o.z, Math.max(.01, 19 * s)); a.needsUpdate = true; } }
  touch(o) { // 하늘에서 쾅
    const { fx, s } = this, vz = s.vd; o.hit = true; o.at = this.world.time.value;
    if (o.kind === 'coin') { this.coins++; this.sound('coin', .04); fx.twinkle(o.x, o.y, o.z, -vz); o.dead = true; return; }
    if (o.kind === 'cloud') {
      const was = level(s); bounce(s); this.retry = 0; sfx.cloud(); if (s.clouds === 1 || Math.random() < .25) say('boing'); if (level(s) > was) { say(level(s) === 1 ? 'onecloud' : 'userocket'); this.hud.level(level(s)); } navigator.vibrate?.(50); fx.puff(o.x, o.y + 2, o.z, vz, 34, 1.3); fx.ring(this.x, this.y, this.z, -vz); this.hud.bang(this.screen(o.x, o.y + 7, o.z), '', 'cloud'); for (const c of this.sky) if (c.kind === 'cloud' && c !== o) c.dead = true; this.plan(); return;
    }
    if (o.kind === 'ring') { ringBoost(s); sfx.ring(); fx.ring(o.x, o.y, o.z, -vz, GOLD); for (let k = 0; k < 10; k++) fx.twinkle(o.x + Math.cos(k * .628) * 4, o.y + Math.sin(k * .628) * 4, o.z, -vz); this.burn = Math.max(this.burn, .5); navigator.vibrate?.(30); this.hud.bang(this.screen(o.x, o.y + 4, o.z), '', 'ring'); this.plan(true); return; }
    this.hits++; const was = rocketReady(s); skyHit(s, this.info.cls, o.kind === 'ufo'); if (!was && rocketReady(s) && this.first) { this.readyT = 0; sfx.ready(); }
    if (o.kind === 'bird') { sfx.flutter(); fx.scatter(o.x, o.y, o.z, vz, 46, FEATHER, .42, 2.2, 2.6); for (const p of o.parts) p.v = V(rnd(-9, 9) + p.dx * 4, rnd(7, 16), -vz * rnd(.75, .95)); }
    if (o.kind === 'balloon') { sfx.pops(); fx.scatter(o.x, o.y, o.z, vz, 60, PAPER, .34, 3, 2.2); fx.ring(o.x, o.y, o.z, -vz, PAPER.slice(0, 3)); o.dead = true; }
    if (o.kind === 'chute') { sfx.wood(); sfx.boom(); fx.crash(o.x, o.y, o.z, vz, .8, WOOD); fx.debris(o.x, o.y, o.z, vz, 26, WOOD, 2); this.coins += 3; for (let k = 0; k < 3; k++) fx.twinkle(o.x + rnd(-2, 2), o.y + rnd(0, 3), o.z, -vz); setTimeout(sfx.coin, 130); o.parts[0].v = V(rnd(-5, 5), 12, -vz * .55); const c = o.parts.pop(); c?.pool.put(c.i); }
    if (o.kind === 'drone') { sfx.zap(); sfx.tin(); fx.crash(o.x, o.y, o.z, vz, .7); fx.debris(o.x, o.y, o.z, vz, 24, TIN, 1.6); for (const p of o.parts) { p.v = V(rnd(-8, 8) + p.dx * 3, rnd(4, 14), -vz * rnd(.55, .9)); p.spin = rnd(6, 14); } }
    if (o.kind === 'ufo') { sfx.ufo(); sfx.big(); fx.crash(o.x, o.y, o.z, vz, 1.8); fx.ring(o.x, o.y, o.z, -vz, NEON); fx.debris(o.x, o.y, o.z, vz, 50, TIN, 2); this.coins += 5; for (let k = 0; k < 8; k++) fx.twinkle(o.x + rnd(-4, 4), o.y + rnd(-2, 3), o.z, -vz); o.parts[0].v = V(rnd(-10, 10), 16, -vz * .6); o.parts[0].spin = 9; this.shake = 1; navigator.vibrate?.([80, 40, 120]); }
    this.shake = Math.max(this.shake, .42); this.slow = .13; this.slowRate = .35; navigator.vibrate?.(45); this.hud.bang(this.screen(o.x, o.y + 2.5, o.z), `+${hitPay(this.save.bumper)}`, o.kind === 'ufo' ? 'ufo' : '');
  }

  // ── 땅의 더미: 지나가는 둘레에만 놓고, 떨어질 때가 되면 물리를 켠다 ──
  rowsAt(d) { // d: 이 장소에서 온 거리. 차가 옆으로 멀리 갔으면 더미도 그 앞으로 옮긴다
    const a = Math.max(0, Math.floor((d - 45) / ROW)), b = Math.floor((d + 250) / ROW); for (const [k] of this.rows) if (k < a || k > b) this.dropRow(k);
    for (let k = a; k <= b; k++) if (!this.rows.has(k)) this.rowOf(k);
    if (this.phase === 'fly') for (const [k, r] of this.rows) if (Math.abs(r.x0 - this.x) > (k === 'big' ? 7 : 24) && this.rowZ(k) < this.z - 45) { this.dropRow(k); if (k !== 'big') this.rowOf(k); else this.whistled = false; break; }
  }
  rowZ(k) { return k === 'big' ? this.bigZ : -(62 + k * ROW); }
  rowOf(k) { const list = this.cfg.piles || ['boxes', 'drums', 'pins', 'bales', 'car', 'tower', 'crates', 'bales', 'boxes', 'car', 'drums'], h = hash(k); this.addRow(k, list[(k * 7 + Math.floor(h * 3)) % list.length], this.x + (h - .5) * 17, this.rowZ(k)); }
  addRow(key, kind, x, z) {
    const row = [], born = this.world.time.value; row.x0 = this.x; this.rows.set(key, row); if (this.wet && !['ducks', 'balls'].includes(kind)) { const i = this.things.raft.take(); if (i !== undefined) row.push({ pool: this.things.raft, i, x, y: -.16, z, q: new THREE.Quaternion(), born, still: true }); }
    if (kind === 'car') { const c = this.parkFree.pop(); if (!c) return; const h = c.size.y / 2, yaw = rnd(0, 6.28); c.root.position.set(x, 0, z); c.root.rotation.set(0, yaw, 0); c.under.visible = true; this.scene.add(c.root); row.push({ car: c, x, y: h, z, half: c.size.clone().multiplyScalar(.5), q: new THREE.Quaternion().setFromEuler(e1.set(0, yaw, 0)), born }); return; }
    for (const [k, dx, dy, dz, yaw] of PILES[kind]()) {
      const pool = this.things[k], i = pool.take(k === 'drum' ? pick(DRUM) : undefined); if (i === undefined) continue; const f = SOLID[k], h = f.ball || (f.half ? f.half[1] : f.lie ? f.lie[0] : f.round[1]);
      const p = { k, f, pool, i, x: x + dx, y: dy + h, z: z + dz, q: new THREE.Quaternion().setFromEuler(e1.set(0, yaw, 0)), born }; pool.set(i, p.x, p.y, p.z, p.q, .01); row.push(p);
    }
  }
  dropRow(key) { for (const p of this.rows.get(key)) { if (p.body) this.phys.removeRigidBody(p.body); if (p.car) { this.scene.remove(p.car.root); this.parkFree.push(p.car); } else p.pool.put(p.i); } this.rows.delete(key); }
  wake(p) { // 물리 켜기
    const b = p.body = this.phys.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y + .01, p.z).setRotation(p.q).setAngularDamping(.5).setLinearDamping(.15)), f = p.f;
    const c = p.car ? RAPIER.ColliderDesc.cuboid(p.half.x * .92, p.half.y * .86, p.half.z * .95).setDensity(.3) : f.ball ? RAPIER.ColliderDesc.ball(f.ball).setDensity(.03) : f.half ? RAPIER.ColliderDesc.cuboid(...f.half).setDensity(.1) : f.lie ? RAPIER.ColliderDesc.cylinder(f.lie[1], f.lie[0]).setRotation(q1.setFromEuler(e1.set(0, 0, Math.PI / 2))).setDensity(.1) : RAPIER.ColliderDesc.cylinder(f.round[1], f.round[0]).setDensity(.12);
    this.phys.createCollider(c.setFriction(.55).setRestitution(f?.ball ? .8 : .25), b); b.sleep();
  }
  objects(dt) {
    const now = this.world.time.value, grow = b => clamp((now - b) * 4, .01, 1), { x, y, z } = this;
    for (const o of this.sky) {
      if (o.z > z + 26 || (o.hit && now - o.at > 2.4)) o.dead = true;
      if (o.to) { const q = 1 - Math.exp(-dt * 3); o.y += (o.to.y - o.y) * q; o.z += (o.to.z - o.z) * q; }
      const g = grow(o.born), bob = Math.sin(now * 2 + o.x) * .25;
      if (o.kind === 'cloud') { const q = o.hit ? now - o.at : 0, s = g * (o.hit ? 1 + Math.sin(q * 16) * .16 * Math.exp(-q * 4) : 1); this.cloud(o, s); for (const p of o.parts) p.pool.set(p.i, o.x + p.dx, o.y + p.dy * s + (p.pool === this.things.sign ? Math.sin(now * 5) * .5 : 0), o.z + p.dz, undefined, s); }
      else for (const p of o.parts) { if (p.v) { p.v.y -= 6 * dt; p.dx += p.v.x * dt; p.dy += p.v.y * dt; p.dz += p.v.z * dt; } if (o.kind === 'coin') q1.setFromAxisAngle(v2.set(0, 1, 0), now * 3.6 + o.z * .12); else if (p.v && o.kind === 'chute') q1.setFromEuler(e1.set(now * 2, now, 0)); else if (o.kind === 'balloon') q1.setFromEuler(e1.set(0, 0, -p.dx * .16)); else if (o.kind === 'ring') q1.setFromEuler(e1.set(o.pitch, 0, now * 1.4)); else if (p.spin) q1.setFromEuler(e1.set(now * p.spin, now * 3, now * p.spin * .6)); else if (o.kind === 'ufo') q1.setFromEuler(e1.set(.22, now * 1.6, Math.sin(now * 2) * .12, 'XZY')); else if (o.kind === 'drone') q1.setFromEuler(e1.set(.18, 0, Math.sin(now * 2.2 + p.dx) * .16)); else q1.identity(); p.pool.set(p.i, o.x + p.dx, o.y + p.dy + (o.kind === 'coin' ? 0 : bob), o.z + p.dz, q1, (p.s || 1) * g); }
      if (o.dead) this.drop1(o);
    }
    this.sky = this.sky.filter(o => !o.dead);
    const live = this.phase === 'crash' || this.phase === 'done'; if (live && dt > 0) { const n = dt > 1 / 50 ? 2 : 1; this.phys.timestep = dt / n; for (let i = 0; i < n; i++) this.phys.step(); }
    const shade = live || this.y < 45 && this.phase === 'fly'; if (shade !== this.shade) { this.shade = shade; for (const p of Object.values(this.things)) if (p.mesh.receiveShadow) p.mesh.castShadow = shade; } // 멀리 있는 더미의 그림자는 그리지 않는다
    const near = this.phase === 'fly' && this.s.vy < 0 && this.s.y < 30 + this.s.vd * .4;
    for (const row of this.rows.values()) for (const p of row) {
      if (!p.body && !p.still && (live ? Math.abs(p.z - z) < 60 : near && p.z > this.landZ - 70 && p.z < this.landZ + 30)) this.wake(p);
      if (p.body) {
        const t = p.body.translation(), r = p.body.rotation(); if (p.body.isSleeping() && p.hit) continue; q1.set(r.x, r.y, r.z, r.w);
        if (!p.hit && (Math.hypot(t.x - p.x, t.z - p.z) > .4 || t.y < p.y - (this.wet ? .9 : .4))) { p.hit = true; this.pile++; const f = p.f || { bits: 'tin', snd: 'boom' }; this.fx.debris(t.x, t.y, t.z, this.v * .5, p.car ? 14 : 4, BITS[f.bits], p.car ? 1 : 1.3); this.sound(f.snd, p.car ? .2 : .08); if (p.car) { this.fx.crash(t.x, 1, t.z, this.v * .4, .8); this.shake = Math.max(this.shake, .6); p.car.under.visible = false; } }
        if (p.car) { v1.set(0, -p.half.y, 0).applyQuaternion(q1); p.car.root.quaternion.copy(q1); p.car.root.position.set(t.x + v1.x, t.y + v1.y, t.z + v1.z); } else p.pool.set(p.i, t.x, t.y, t.z, q1);
      } else if (now - p.born < .4 || p.young) { p.young = now - p.born < .4; const g = p.young ? grow(p.born) : 1; if (p.car) p.car.root.scale.setScalar(g); else p.pool.set(p.i, p.x, p.y * g, p.z, p.q, g); }
    }
    for (const w of this.wheels) { const t = w.body.translation(), r = w.body.rotation(); w.mesh.position.set(t.x, t.y, t.z); w.mesh.quaternion.set(r.x, r.y, r.z, r.w).multiply(w.turn); }
  }

  // ── 매 순간 ──
  update(real) {
    if (!this.active) return; const k = this.slow > 0 ? this.slowRate : 1; this.slow = Math.max(0, this.slow - real); const dt = real * k;
    if (this.go) { this.t += dt; if (this.phase === 'ready') this.phase = 'road'; this[this.phase === 'done' ? 'rest' : this.phase](dt); }
    this.objects(dt); this.cam(real); this.fx.update(dt); this.world.update(this.camera, v2.set(this.x, this.y, this.z), dt);
    if (this.phase === 'road' || this.phase === 'ready') engineSpeed(this.go ? this.v : 6, this.boost > 0);
    const want = this.phase === 'road' ? this.v / 150 + (this.boost > 0 ? .4 : 0) : this.phase === 'fly' ? .1 + this.s.vd / 260 + (this.burn > 0 ? .7 : 0) : 0; this.speedFx += (want - this.speedFx) * Math.min(1, real * 5); this.point(); this.hud.tick(this);
  }
  steer(dt, wide, quick) { const old = this.x; this.x += (this.targetX * wide - this.x) * (1 - Math.exp(-dt / quick)); this.vx = dt > 0 ? (this.x - old) / dt : 0; this.roll += (clamp(-this.vx * .022, -.5, .5) - this.roll) * Math.min(1, dt * 8); this.yaw += (clamp(-this.vx * .03, -.3, .3) - this.yaw) * Math.min(1, dt * 10); }
  glide(dt) { // 하늘: 손가락이 가운데에서 벗어난 만큼 계속 옆으로 간다. 땅의 끝(side)에 오면 하늘 쪽을 밀어서 끝이 없다
    const t = this.held ? this.targetX : 0, a = Math.abs(t), { s } = this; let goal = a < .1 ? 0 : Math.sign(t) * (a - .1) / .9 * SIDE * (this.whistled ? .4 : 1), c = null;
    for (const o of this.sky) if (o.kind === 'cloud' && !o.hit && !o.dead && o.z < this.z && (!c || Math.abs(o.x - this.x) < Math.abs(c.x - this.x))) c = o; this.cloudAhead = c;
    if (c) { const left = (this.z - c.z) / s.vd, dx = c.x - this.x; if (left < 1 && Math.abs(dx) < c.r + 4 * this.help) goal = goal * .4 + clamp(dx * 4, -16, 16); } // 거의 맞으면 구름이 끌어 준다
    this.vx += (goal - this.vx) * (1 - Math.exp(-dt * 7)); const x = this.x + this.vx * dt, side = this.cfg.side, over = x - clamp(x, -side, side); this.x = x - over; if (over) for (const o of this.sky) o.x -= over;
    this.roll += (clamp(-this.vx * .02, -.55, .55) - this.roll) * Math.min(1, dt * 8); this.yaw += (clamp(-this.vx * .012, -.3, .3) - this.yaw) * Math.min(1, dt * 8);
  }
  pose(lift = 0) { const { car } = this; car.root.position.set(this.x, this.y + lift, this.z); car.root.rotation.set(this.pitch, this.yaw, this.roll, 'YXZ'); }
  road(dt) {
    const { top, car } = this, goal = top * (1 + .02 * this.padHits); this.boost = Math.max(0, this.boost - dt); this.v = Math.min(goal, this.v + top / 3.2 * dt * (this.boost > 0 ? 2.2 : 1)); const ds = this.v * dt; this.z -= ds * Math.cos(roadPitch(this.z)); this.steer(dt, 4.2, .13);
    this.y = roadY(this.z) + .06; this.pitch = roadPitch(this.z) + (this.boost > .9 ? (this.boost - .9) * .3 : 0); this.pose(Math.sin(this.t * 31) * .006); car.body.rotation.z = clamp(this.vx * .01, -.08, .08) - this.roll; for (const w of car.wheels) w.rotation.x -= ds / .34;
    for (const p of this.pads) if (!p.used && Math.abs(p.position.z - this.z) < 3.4 + ds && Math.abs(p.position.x - this.x) < 2) { p.used = true; this.padHits++; this.boost = 1.2; sfx.boost(); this.fx.ring(this.x, this.y + .8, this.z, -this.v); this.shake = Math.max(this.shake, .25); this.hud.boost(); }
    const tail = this.z + car.size.z / 2; if (this.boost > 0) { for (const s of [-.5, .5]) this.fx.flame(this.x + s, this.y + .4, tail, 0, 0, -this.v); this.fx.star(this.x, this.y + .2, tail, 0, -this.v); } this.fx.trail.update(dt, this.boost > 0, this.x, this.y + .3, tail - .2, car.size.x * .95);
    if (this.v > top * .25 && this.t < 1.6 || Math.abs(this.vx) > 6) this.fx.dust(this.x + pick([-.8, .8]), this.y, this.z + 1.5, this.v, 1, this.cfg.roadDust ? undefined : TIRE);
    if (this.z <= 0) { this.phase = 'fly'; this.s = takeoff(this.v, this.save.wing); this.side = pick([-1, 1]); this.slow = 1.1; this.slowRate = .3; car.under.visible = false; engineSpeed(this.v * 1.25, true); setTimeout(engineOff, 900); sfx.go(); this.fx.debris(this.x, 40, 0, this.v * .6, 12); this.hud.fly(); say('fly'); if (this.armed) this.ignite(true); else this.plan(); }
  }
  fly(dt) {
    const { s, car } = this, sky = flightStep(s, dt); this.v = Math.hypot(s.vd, s.vy); this.glide(dt); this.z = this.base - s.d; this.y = Math.max(0, s.y); const want = Math.atan2(s.vy, s.vd) * (s.vy < 0 ? .8 : 1); this.pitch += (want - this.pitch) * Math.min(1, dt * 3.2); this.pose(); car.body.rotation.z = 0; for (const w of car.wheels) w.rotation.x -= dt * 16;
    if (!this.first && s.t > 1.2) this.ignite(true); if (rocketReady(s) && this.first) { this.readyT += dt; if (this.readyT > 3 && s.vy < -3) this.ignite(); }
    this.burn = Math.max(0, this.burn - dt); const tail = this.z + car.size.z / 2 * Math.cos(this.pitch), ty = this.y + .5 - Math.sin(this.pitch) * car.size.z / 2; if (this.burn > 0) { for (const a of [-.5, .5]) this.fx.flame(this.x + a, ty, tail, 0, s.vy, -s.vd); this.fx.star(this.x, ty, tail, s.vy, -s.vd); } this.fx.trail.update(dt, this.burn > 0, this.x, ty - .2, tail - .2, car.size.x * 1.1);
    for (const o of this.sky) if (!o.hit && !o.dead && this.z - 2.2 - s.vd * dt < o.z && this.z + 2.2 > o.z && Math.abs(o.x - this.x) < o.r + .6 && Math.abs(o.y - this.y - .7) < o.r + 1.4) { this.touch(o); if (o.kind === 'cloud') break; }
    if (s.vy < -6 && s.y > 30 && this.first && !this.cloudAhead && this.retry < (level(s) ? 1 : 3)) { this.retry++; this.plan(); } // 구름을 놓쳤으면 한 번 더 기회
    this.rowsAt(s.d - this.base); wind(this.v); const left = s.vy < 0 ? (s.vy + Math.sqrt(s.vy * s.vy + 2 * FLY.g * s.y)) / FLY.g : 99; this.landZ = this.z - s.vd * left; this.travel(dt, left);
    if (left < 1.5 && !this.whistled && !this.sky.some(o => o.kind === 'cloud' && !o.hit)) { this.whistled = true; sfx.fall(1.5); const z = this.bigZ = this.landZ - 12; for (const [k] of this.rows) if (k === 'big' || Math.abs(this.rowZ(k) - z) < 9) this.dropRow(k); this.addRow('big', 'big', this.x + this.vx * .5, z); }
    if (left > 2) { if (this.whistled && this.rows.has('big')) this.dropRow('big'); this.whistled = false; }
    const h = clamp(s.y / 70, 0, 1); this.drop.visible = h < 1; this.drop.position.set(this.x, .2, this.z); this.drop.scale.setScalar(lerp(3.2, 13, h)); this.drop.material.opacity = (1 - h) ** 1.5 * .85;
    for (const m of this.marks) { if (m.flag.position.z < this.z - 260) m.flag.position.x = this.x + m.x; if (!m.passed && s.d > m.d) { m.passed = true; sfx.pass(); this.hud.passed(m.icon); } }
    this.numbers.position.x = Math.round(this.x / 92) * 92 * (this.cfg.city ? 0 : 1);
    if (!sky) this.land();
  }
  // ── 멀리 가면 다음 장소로: 미리 준비해 두었다가 하얀 구름 속에서 바꾼다 ──
  travel(dt, left) {
    const { s } = this, end = placeEnd(this.place);
    if (!this.asked && s.d > end - Math.max(450, s.vd * 9)) { this.asked = true; const run = this.marks; this.world.prepare(ORDER[(ORDER.indexOf(this.world.map.id) + 1) % ORDER.length]).then(m => this.marks === run && this.active ? this.next = m : m.drop()).catch(() => {}); } // 인터넷이 끊겼으면 여기서 계속 난다
    if (this.next && !this.passing && s.d > end && left > 3) { this.passing = .001; this.hud.veil(); sfx.warp(); }
    if (!this.passing && s.d - this.base > 3300 && left > 1) { this.next?.drop(); this.next = { commit() {}, drop() {} }; this.passing = .001; this.hud.veil(); } // 다음 장소를 못 받았으면 같은 곳을 다시 난다
    if (!this.passing) return; this.passing += dt; if (this.passing < .42) return;
    const was = this.world.map.id; this.next.commit(); const to = Math.round((s.d - 300) / 100) * 100, dz = to - this.base; Object.assign(this, { passing: 0, next: null, asked: false, base: to, place: this.place + 1 }); this.z += dz; for (const o of this.sky) { o.z += dz; if (o.to) o.to.z += dz; }
    for (const [k] of this.rows) this.dropRow(k); this.clouds.material = this.world.map.cloudMat; this.kinds = []; this.fx.clear(); this.settle(); if (was !== this.world.map.id) { this.hud.place(this.cfg); say('place_' + this.world.map.id); }
  }
  land() { // 쾅!!!
    const { s, car, fx } = this, power = clamp(.7 + this.save.bumper * .1 + this.v / 110, .8, 1.8) * (this.info.cls === 'n' ? 1.2 : 1), h = car.size.clone().multiplyScalar(.5), { wet } = this; this.phase = 'crash'; this.far = s.d; this.drop.visible = false; this.half = h;
    windOff(); (wet ? sfx.splash : sfx.big)(); setTimeout(() => say('crash'), 500); if (wet) sfx.boom(); navigator.vibrate?.([140, 60, 220]); this.slow = 1.25; this.slowRate = .22; this.shake = 1.15; this.hud.bang([innerWidth / 2, innerHeight * .36], '', wet ? 'splash' : this.cfg.surface === 'mud' ? 'mud' : 'big'); if (this.cfg.surface === 'mud') { sfx.splash(); this.hud.mud(); } wet ? fx.splash(this.x, 0, this.z, s.vd, power) : fx.land(this.x, this.z, s.vd, power);
    q1.setFromEuler(e1.set(this.pitch, this.yaw, this.roll, 'YXZ')); const b = this.body = this.phys.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(this.x, h.y + .25, this.z).setRotation(q1).setLinearDamping(1.02).setAngularDamping(.55).setCcdEnabled(true)); this.phys.createCollider(RAPIER.ColliderDesc.cuboid(h.x * .94, h.y * .84, h.z * .94).setDensity(1).setFriction(.32).setRestitution(.32), b);
    b.setLinvel({ x: this.vx * .6, y: clamp(-s.vy * .34, 5, 13), z: -s.vd }, true); b.setAngvel({ x: -rnd(3.5, 6.5), y: rnd(-1.6, 1.6), z: rnd(-2.4, 2.4) }, true);
    this.scene.updateMatrixWorld(); for (const w of car.wheels) { // 바퀴가 튕겨 나간다
      const p = w.getWorldPosition(V()), turn = w.getWorldQuaternion(new THREE.Quaternion()), r = Math.max(.25, new THREE.Box3().setFromObject(w).getSize(v1).y / 2), side = Math.sign(p.x - this.x) || 1; this.scene.attach(w);
      const wb = this.phys.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x + side * .5, Math.max(r, p.y) + .3, p.z).setRotation(q1.setFromEuler(e1.set(0, 0, 0))).setLinearDamping(.25).setAngularDamping(.2).setCcdEnabled(true)); this.phys.createCollider(RAPIER.ColliderDesc.cylinder(.13, r).setRotation({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 }).setDensity(.3).setFriction(.7).setRestitution(.62), wb);
      wb.setLinvel({ x: side * rnd(3, 10), y: rnd(7, 15), z: -s.vd * rnd(.55, 1) }, true); wb.setAngvel({ x: -rnd(8, 22), y: rnd(-3, 3), z: rnd(-3, 3) }, true); this.wheels.push({ mesh: w, body: wb, turn });
    }
    for (const row of this.rows.values()) for (const p of row) { const dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz); if (d > 16 || p.still) continue; if (!p.body) this.wake(p); const w = power * Math.exp(-d / 9); p.body.setLinvel({ x: dx / (d + 1) * w * 10 + rnd(-1, 1), y: w * rnd(5, 12), z: -w * rnd(6, 20) }, true); p.body.setAngvel({ x: -w * rnd(1, 7), y: rnd(-4, 4) * w, z: rnd(-5, 5) * w }, true); }
  }
  crash(dt) {
    const { body: b, car, fx } = this, t = b.translation(), r = b.rotation(), v = b.linvel(), { wet } = this; this.crashT += dt; q1.set(r.x, r.y, r.z, r.w); car.root.quaternion.copy(q1); v1.set(0, -this.half.y, 0).applyQuaternion(q1); car.root.position.set(t.x + v1.x, t.y + v1.y, t.z + v1.z); this.x = t.x; this.y = Math.max(0, t.y - this.half.y); this.z = t.z; this.v = Math.hypot(v.x, v.z); this.far = Math.max(this.far, this.base - t.z); this.rowsAt(this.far - this.base);
    b.setLinvel({ x: v.x + (this.held ? this.targetX : 0) * 13 * dt, y: v.y, z: Math.min(v.z, 0) }, true); if (Math.abs(t.x) > this.cfg.side + 8) b.setLinvel({ x: -Math.sign(t.x) * 3, y: v.y, z: v.z }, true); // 뒤로는 밀리지 않는다
    if (v.y - (this.vyOld ?? 0) > 3.5 && this.crashT > .15) { if (wet) { sfx.splash(); fx.splash(t.x, 0, t.z, this.v, .55); } else { this.sound('boom', .25); fx.land(t.x, t.z, this.v, .45); } this.shake = Math.max(this.shake, .55); navigator.vibrate?.(50); } this.vyOld = v.y;
    if (t.y < this.half.y + .7 && this.v > 4) { fx.dust(t.x + rnd(-1, 1), 0, t.z + 1, this.v * .6, 2.2); if (!wet) for (let i = 0; i < 2; i++) fx.spark.add(t.x + rnd(-.8, .8), .2, t.z + 1, rnd(-3, 3), rnd(1, 5), -this.v * .5, .22, .4, TIN[2].clone().setRGB(3, 1.8, .5), 1, 0, 12); }
    if (this.v < 3 && this.crashT > .8 && Math.abs(v2.set(0, 0, 1).applyQuaternion(q1.set(r.x, r.y, r.z, r.w)).y) > .75) b.setAngvel({ x: -2.6, y: 0, z: 1 }, true); // 코로 서서 멈추지 않게
    for (const m of this.marks) if (!m.passed && this.far > m.d) { m.passed = true; sfx.pass(); this.hud.passed(m.icon); }
    this.still = this.v < .9 && Math.abs(v.y) < .9 ? this.still + dt : 0; if (this.still > .3 || this.crashT > 5.2) { this.phase = 'done'; this.endT = 0; this.mine.position.set(this.x + (this.x > 0 ? -3.4 : 3.4), 0, this.base - this.far); this.mine.visible = true; sfx.flag(); this.hud.stopped(); }
  }
  rest(dt) {
    const was = this.endT; this.endT += dt; this.crashPose(); this.mine.scale.setScalar(1 + Math.exp(-this.endT * 7) * Math.sin(this.endT * 30) * .3); this.mine.position.y = Math.max(0, 1 - this.endT * 6) * 8; if (was < 1.5 && this.endT >= 1.5) this.hud.done();
  }
  crashPose() { const t = this.body.translation(), r = this.body.rotation(); q1.set(r.x, r.y, r.z, r.w); this.car.root.quaternion.copy(q1); v1.set(0, -this.half.y, 0).applyQuaternion(q1); this.car.root.position.set(t.x + v1.x, t.y + v1.y + (this.wet ? Math.sin(this.endT * 2.4) * .1 : 0), t.z + v1.z); }

  // 다음 구름이 화면 밖에 있으면 어느 쪽인지
  point() { const c = this.phase === 'fly' && this.first && this.cloudAhead; let side = 0; if (c && !c.hit && Math.abs(c.x - this.x) > c.r) { const [x] = this.screen(c.x, c.y, c.z); side = x < 26 ? -1 : x > innerWidth - 26 ? 1 : 0; } if (side !== (this.guide?.side ?? 0)) this.guide = side ? { side } : null; }

  // ── 카메라: 차에서 떨어진 자리(off)와 보는 곳(aim)을 부드럽게 바꾼다 ──
  cam(dt, snap) {
    const c = this.camera, { off, aim } = this; let fov = 62, k = 5; const want = v1, look = v2;
    if (this.phase === 'ready') { want.set(3.4, 1.7, 7.4); look.set(-1.4, 1.3, -8); k = 3; }
    else if (this.phase === 'road') { const a = roadPitch(this.z - 4), cz = this.z + 8.2; want.set(-this.x * .16, roadY(cz) + 3.15 - this.y, 8.2); look.set(-this.x * .1, Math.sin(a) * 13 + .8, -Math.cos(a) * 13); fov = 62 + this.v / 78 * 11 + (this.boost > 0 ? 8 : 0); k = 4.5; }
    else if (this.phase === 'fly') { const s = this.s, a = Math.atan2(s.vy, s.vd) * .62, intro = this.slow > 0 && s.t < 1 ? 1 : 0, back = 10.5; want.set(-this.vx * .09 + intro * this.side * 4.4, -Math.sin(a) * back + 3.9 + intro * 1.2, Math.cos(a) * back - intro * 1.2); look.set(this.vx * .1 * (1 - intro), Math.sin(a) * 12 * (1 - intro * .8) + .6, -Math.cos(a) * 12 * (1 - intro * .85)); fov = 66 + s.vd / 80 * 9 + (this.burn > 0 ? 12 : 0); k = intro ? 4 : 2.6; }
    else if (this.phase === 'crash') { const side = this.x > 0 ? -1 : 1; want.set(side * 6.5, 4.6 + (this.slow > 0 ? -1.2 : 0), 11.5); look.set(0, .4, -5); fov = 62; k = 3; }
    else { const a = .55 + this.endT * .28; want.set(Math.sin(a) * 10.5 * (this.x > 0 ? -1 : 1), 3.7, Math.cos(a) * 10.5); look.set(0, 1.5, 0); fov = 56; k = 2.2; }
    const q = snap ? 1 : 1 - Math.exp(-dt * k); off.lerp(want, q); aim.lerp(look, q); c.fov += (fov - c.fov) * (snap ? 1 : 1 - Math.exp(-dt * 5)); c.updateProjectionMatrix();
    this.shake = Math.max(0, this.shake - dt * 1.6); const s = this.shake * this.shake * .5; c.position.set(this.x + off.x + rnd(-s, s), Math.max(this.y + off.y + rnd(-s, s), 1), this.z + off.z); c.lookAt(this.x + aim.x + rnd(-s, s) * .5, this.y + aim.y + rnd(-s, s) * .5, this.z + aim.z);
  }
}
