// node test.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as R from './rules.js';
import { MAPS } from './maps.js';

// 1. 값은 싼 것부터 오르고 첫 차는 공짜, 달리기 게임과 같은 29대
R.LIST.forEach((c, i) => i ? assert.ok(c.price > R.LIST[i - 1].price, c.file) : assert.deepEqual([c.file, c.price], [R.FIRST, 0]));
assert.equal(R.LIST.length, 29);
const credits = readFileSync('credits.html', 'utf8');
for (const c of R.LIST) { for (const f of [`models/${c.file}.glb`, `models/${c.file}.lo.glb`, `voice/car_${c.file}.mp3`]) assert.ok(existsSync(f), f); for (const k of ['loop', 'rev']) assert.ok(existsSync(`sound/${R.engineOf(c)}_${k}.wav`), c.file); }
assert.ok((credits.match(/sketchfab|CC BY/gi) || []).length >= 29, '출처');

// 2. 날기. 사람처럼: 구름 자리(cloudSpot)를 p(단계마다 잡을 확률)로 잡고, 0.95초마다 hit 확률로 쾅, 내려갈 때 로켓
let seed = 1; const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
function fly({ cls, engine = 0, wing = 0, p = [1, 1, 1], hit = 1, max = 1e9, rocket = true }) {
  const s = R.takeoff(R.topSpeed(cls, engine), wing); R.firstRocket(s); let spot = R.cloudSpot(s), next = 1, again = 0; s.hits = 0;
  while (R.flightStep(s, 1 / 60) && s.t < 400) {
    if (s.t > next) { next = s.t + .95; if (rand() < hit) { const v = s.vd; s.hits++; R.skyHit(s, cls); assert.ok(s.vd >= v, '쾅 해도 느려지지 않는다'); } }
    if (rocket && R.rocketReady(s) && s.vy < -5) { const v = s.vd; assert.ok(R.fireRocket(s) && s.vd >= v); spot = spot && R.cloudSpot({ ...s, clouds: Math.min(s.clouds, R.FLY.far - 1) }); }
    if (spot && s.d >= spot.d) { if (Math.abs(s.y - spot.y) < 6 && s.clouds < max && rand() < p[R.level(s)]) { R.bounce(s); spot = R.cloudSpot(s); again = 0; } else spot = again++ < 1 && s.y > 34 ? R.cloudSpot(s) : null; }
    assert.ok(s.vd <= s.v * 1.5 + 1e-6, '끝없이 빨라지지 않는다');
  }
  return s;
}
for (const cls of 'nfs') for (let e = 0; e <= 5; e++) for (const w of [0, 3, 5]) {
  const o = { cls, engine: e, wing: w, hit: 0, max: 3 }, d = fly(o).d; if (e < 5) assert.ok(fly({ ...o, engine: e + 1 }).d > d, '엔진'); if (w < 5) assert.ok(fly({ ...o, wing: w + 1 }).d > d, '날개'); assert.ok(fly({ ...o, max: 4 }).d > d, '구름');
  assert.ok(fly({ cls, engine: e, wing: w }).clouds > 20, '잘 잡으면 구름은 계속 나온다');
  const far = fly({ cls, engine: e, wing: w, rocket: false }); assert.equal(R.level(far), 2, `${cls} ${e} ${w}: 멀리 가면 로켓이 있어야 다음 구름에 닿는다`);
}
{ const s = R.takeoff(50, 0); assert.deepEqual([R.level(s), R.level({ ...s, clouds: R.FLY.easy }), R.level({ ...s, clouds: R.FLY.far })], [0, 1, 2]); } // 셋씩 → 하나씩 → 로켓
{ const s = R.takeoff(50, 0); assert.equal(R.fireRocket(s), false); for (let i = 0; i < 3; i++) R.skyHit(s, 'n'); const { vy, vd } = s; assert.ok(R.fireRocket(s) && s.vy > vy && s.vd >= vd); for (let i = 0; i < 3; i++) R.skyHit(s, 'n'); assert.equal(R.fireRocket(s), false); R.bounce(s); assert.ok(R.fireRocket(s)); } // 구름과 구름 사이에 로켓 한 번
{ const s = R.takeoff(50, 0), { vd, vy } = s; R.ringBoost(s); assert.ok(s.vd > vd && s.vy > vy); R.skyHit(s, 'n', true); assert.ok(R.rocketReady(s)); } // 별 고리는 빨라지고, 비행접시는 로켓을 꽉 채운다
{ const a = R.takeoff(60, 2), p = R.path(a); assert.equal(a.d, 0); assert.ok(p.at(-1).y <= 0); while (R.flightStep(a, 1 / 60)); assert.ok(Math.abs(p.at(-1).d - a.d) < 8); } // 예상 길 = 실제 길
for (let i = 0; i < 12; i++) assert.ok(R.placeEnd(i + 1) > R.placeEnd(i) + 1000); // 장소는 갈수록 길게

// 3. 돈: 늘면 줄지 않고, 첫 판에 살 것이 있고, 5판 넘게 기다리지 않는다
const some = { dist: 900, coins: 4, hits: 3, pile: 5 }; assert.equal(R.payout({}), 0);
for (const k of Object.keys(some)) assert.ok(R.payout({ ...some, [k]: some[k] + 10 }) > R.payout(some), k);
for (const [name, kid] of Object.entries({ '보통': { p: [.85, .6, .4], hit: .5 }, '가만히': { p: [.75, .15, .05], hit: .25 }, '아빠': { p: [.97, .88, .75], hit: .75 } })) {
  const s = R.newSave(); let run = 0, last = 0, gap = 0, first = 0;
  const left = () => [...R.LIST.filter(c => !s.owned.includes(c.file)).slice(0, 1).map(c => ({ p: c.price, go: () => R.buyCar(s, c.file) })), ...Object.keys(R.UPGRADES).filter(k => s[k] < 5).map(k => ({ p: R.upgradePrice(k, s[k]), go: () => R.buyUpgrade(s, k) }))].sort((a, b) => a.p - b.p);
  while (left().length && run < 500) {
    run++; const cls = ['s', 'f', 'n'].find(k => s.owned.some(f => R.carOf(f).cls === k)), f = fly({ cls, engine: s.engine, wing: s.wing, ...kid });
    s.money += R.payout({ dist: f.d + f.v * .9, hits: f.hits, coins: Math.round(f.t / 4), pile: 15 + 3 * s.bumper }, s.bumper);
    for (let o; (o = left()[0]) && o.p <= s.money;) { assert.ok(o.go()); gap = Math.max(gap, run - last); last = run; first ||= run; }
  }
  console.log(`${name}: ${run}판에 모두, 가장 길게 ${gap}판 기다림`); assert.equal(first, 1, name); assert.ok(gap <= 5, name); assert.ok(run >= 15 && run <= 120, name);
}

// 4. 저장
assert.deepEqual(R.cleanSave('{깨짐'), R.newSave()); assert.deepEqual(R.cleanSave('null'), R.newSave()); assert.deepEqual(R.cleanSave(null), R.newSave());
const bad = R.cleanSave(JSON.stringify({ money: -5, owned: ['없는차', 'lfa'], selected: '없는차', engine: 99, wing: 2.5, map: '없는맵', tops: { meadow: [5, 'x', 300, 9, 1e99, 40], 없는맵: [1] }, paint: { lfa: 99, hyundai: 2 } }));
assert.deepEqual([bad.money, bad.owned, bad.selected, bad.engine, bad.wing, bad.map, bad.tops, bad.paint], [0, ['hyundai', 'lfa'], 'hyundai', 0, 0, 'meadow', { meadow: [300, 40, 9] }, { hyundai: 2 }]);
{ const s = R.newSave(); assert.equal(R.addRecord(s, 'meadow', 120), 1); assert.equal(R.addRecord(s, 'meadow', 90), 2); assert.equal(R.addRecord(s, 'meadow', 200), 1); assert.equal(R.addRecord(s, 'meadow', 50), 0); assert.deepEqual(s.tops.meadow, [200, 120, 90]); assert.deepEqual(R.cleanSave(JSON.stringify(s)), s); }

// 5. 파일: 설치 목록과 맵 그림이 모두 있고, 다른 게임의 저장 칸·캐시를 건드리지 않는다
const sw = readFileSync('sw.js', 'utf8'), main = readFileSync('main.js', 'utf8'), files = eval(sw.match(/const FILES = (\[[\s\S]*?\]);/)[1]);
for (const f of files) assert.ok(f === './' || existsSync(f), f);
for (const f of ['main.js', 'run.js', 'world.js', 'maps.js', 'city.js', 'base.js', 'post.js', 'rules.js', 'fx.js', 'cars.js', 'sound.js']) assert.ok(files.includes(f), f);
for (const [id, m] of Object.entries(MAPS)) for (const f of ['map.json', 'sky.json', 'height.bin', 'sky.webp', 'env.hdr', 'ground.webp', 'mask.webp', 'clouds.webp', ...(m.trees ? ['trees.webp', 'trees.json', 'trees.bin'] : []), ...(m.grass ? ['grass.webp'] : []), ...(m.city ? ['city.bin', 'avenue.webp'] : []), ...(m.earth ? ['earth.webp'] : [])]) assert.ok(existsSync(`assets/${id}/${f}`), `${id}/${f}`);
for (const [id, m] of Object.entries(MAPS)) for (const f of [`${m.road}_d`, `${m.road}_n`, `${m.road}_r`]) assert.ok(existsSync(`assets/common/${f}.webp`), `${id}/${f}`);
for (const [id, m] of Object.entries(MAPS)) for (const k of m.piles || []) assert.ok(k === 'car' || new RegExp(`\\b${k}: \\(`).test(readFileSync('things.js', 'utf8')), `${id}: ${k}`); // car 는 세워 둔 자동차
for (const m of readFileSync('run.js', 'utf8').concat(main).matchAll(/say\('(\w+)'\)/g)) assert.ok(existsSync(`voice/${m[1]}.mp3`), `목소리 ${m[1]}`); for (const id of Object.keys(MAPS)) assert.ok(existsSync(`voice/place_${id}.mp3`), id);
assert.ok(sw.includes("const CACHE = 'car-jump-game'") && main.includes("'car-jump-game:save'") && !/car-(run|race|board)-game/.test(main + sw.replace(/\/\/.*/g, '')));
console.log('통과');
