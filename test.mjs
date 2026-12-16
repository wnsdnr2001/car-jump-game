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

// 2. 날기. 사람처럼: 내려올 때 구름을 밟거나 로켓을 쓴다
function fly({ cls, engine = 0, wing = 0, clouds = 0, hits = 0, first = false }, hitWhen = () => true) {
  const s = R.takeoff(R.topSpeed(cls, engine), wing); if (first) R.firstRocket(s); let h = 0;
  while (R.flightStep(s, 1 / 60)) {
    if (h < hits && s.t > (h + 1) * .9 && hitWhen(s)) { const v = s.vd; h++; R.skyHit(s, cls); assert.ok(s.vd >= v, '쾅 해도 느려지지 않는다'); }
    if (s.vy < -8 && s.y < s.top * .6) { if (s.clouds < clouds && R.bounce(s)) continue; R.fireRocket(s); }
    assert.ok(s.t < 60);
  }
  return s;
}
for (const cls of 'nfs') for (let e = 0; e <= 5; e++) for (const w of [0, 3, 5]) {
  const base = { cls, engine: e, wing: w, clouds: 1, hits: 3 }, d = fly(base).d, more = (k, v) => assert.ok(fly({ ...base, [k]: v }).d >= d - 1e-6, `${cls} ${e} ${w} ${k}`);
  if (e < 5) more('engine', e + 1); if (w < 5) more('wing', w + 1); more('clouds', 2); more('clouds', 3); more('hits', 6); more('first', true);
  assert.ok(fly({ cls, engine: e, wing: w, clouds: 9, hits: 20, first: true }).t <= 40, '한 번 나는 시간');
}
{ const s = R.takeoff(50, 0); for (let i = 0; i < 9; i++) R.bounce(s); assert.equal(s.clouds, R.FLY.clouds); } // 구름은 3번까지
{ const s = R.takeoff(50, 0); assert.equal(R.fireRocket(s), false); for (let i = 0; i < 3; i++) R.skyHit(s, 'n'); const vy = s.vy, vd = s.vd; assert.ok(R.fireRocket(s) && s.vy > vy && s.vd > vd); } // 올라가는 중에 눌러도 손해가 없다
{ const a = R.takeoff(60, 2), p = R.path(a); assert.equal(a.d, 0); assert.ok(p.at(-1).y <= 0); while (R.flightStep(a, 1 / 60)); assert.ok(Math.abs(p.at(-1).d - a.d) < 8); } // 예상 길 = 실제 길

// 3. 돈: 늘면 줄지 않고, 첫 판에 살 것이 있고, 5판 넘게 기다리지 않는다
const some = { dist: 900, coins: 4, hits: 3, pile: 5 }; assert.equal(R.payout({}), 0);
for (const k of Object.keys(some)) assert.ok(R.payout({ ...some, [k]: some[k] + 10 }) > R.payout(some), k);
for (const [name, kid] of Object.entries({ '보통': { clouds: 2, hits: 5, coins: 6, first: true }, '가만히': { clouds: 1, hits: 2, coins: 2 }, '아빠': { clouds: 3, hits: 8, coins: 12, first: true } })) {
  const s = R.newSave(); let run = 0, last = 0, gap = 0, first = 0;
  const left = () => [...R.LIST.filter(c => !s.owned.includes(c.file)).slice(0, 1).map(c => ({ p: c.price, go: () => R.buyCar(s, c.file) })), ...Object.keys(R.UPGRADES).filter(k => s[k] < 5).map(k => ({ p: R.upgradePrice(k, s[k]), go: () => R.buyUpgrade(s, k) }))].sort((a, b) => a.p - b.p);
  while (left().length && run < 500) {
    run++; const cls = ['s', 'f', 'n'].find(k => s.owned.some(f => R.carOf(f).cls === k)), f = fly({ cls, engine: s.engine, wing: s.wing, ...kid });
    s.money += R.payout({ dist: f.d + f.v * .9, hits: kid.hits, coins: kid.coins, pile: 15 + 3 * s.bumper }, s.bumper);
    for (let o; (o = left()[0]) && o.p <= s.money;) { assert.ok(o.go()); gap = Math.max(gap, run - last); last = run; first ||= run; }
  }
  console.log(`${name}: ${run}판에 모두, 가장 길게 ${gap}판 기다림`); assert.equal(first, 1, name); assert.ok(gap <= 5, name); assert.ok(run >= 35 && run <= 120, name);
}

// 4. 저장
assert.deepEqual(R.cleanSave('{깨짐'), R.newSave()); assert.deepEqual(R.cleanSave('null'), R.newSave()); assert.deepEqual(R.cleanSave(null), R.newSave());
const bad = R.cleanSave(JSON.stringify({ money: -5, owned: ['없는차', 'lfa'], selected: '없는차', engine: 99, wing: 2.5, map: '없는맵', tops: { meadow: [5, 'x', 300, 9, 1e99, 40], 없는맵: [1] }, paint: { lfa: 99, hyundai: 2 } }));
assert.deepEqual([bad.money, bad.owned, bad.selected, bad.engine, bad.wing, bad.map, bad.tops, bad.paint], [0, ['hyundai', 'lfa'], 'hyundai', 0, 0, 'meadow', { meadow: [300, 40, 9] }, { hyundai: 2 }]);
{ const s = R.newSave(); assert.equal(R.addRecord(s, 'meadow', 120), 1); assert.equal(R.addRecord(s, 'meadow', 90), 2); assert.equal(R.addRecord(s, 'meadow', 200), 1); assert.equal(R.addRecord(s, 'meadow', 50), 0); assert.deepEqual(s.tops.meadow, [200, 120, 90]); assert.deepEqual(R.cleanSave(JSON.stringify(s)), s); }

// 5. 파일: 설치 목록과 맵 그림이 모두 있고, 다른 게임의 저장 칸·캐시를 건드리지 않는다
const sw = readFileSync('sw.js', 'utf8'), main = readFileSync('main.js', 'utf8'), files = eval(sw.match(/const FILES = (\[[\s\S]*?\]);/)[1]);
for (const f of files) assert.ok(f === './' || existsSync(f), f);
for (const f of ['main.js', 'run.js', 'world.js', 'maps.js', 'city.js', 'post.js', 'rules.js', 'fx.js', 'cars.js', 'sound.js']) assert.ok(files.includes(f), f);
for (const [id, m] of Object.entries(MAPS)) for (const f of ['map.json', 'sky.json', 'height.bin', 'sky.webp', 'env.hdr', 'ground.webp', 'mask.webp', 'clouds.webp', ...(m.trees ? ['trees.webp', 'trees.json', 'trees.bin'] : []), ...(m.grass ? ['grass.webp'] : []), ...(m.city ? ['city.bin', 'avenue.webp'] : [])]) assert.ok(existsSync(`assets/${id}/${f}`), `${id}/${f}`);
for (const [id, m] of Object.entries(MAPS)) for (const f of [`${m.road}_d`, `${m.road}_n`, `${m.road}_r`]) assert.ok(existsSync(`assets/common/${f}.webp`), `${id}/${f}`);
for (const [id, m] of Object.entries(MAPS)) for (const k of m.piles || []) assert.ok(k === 'car' || new RegExp(`\\b${k}: \\(`).test(readFileSync('things.js', 'utf8')), `${id}: ${k}`); // car 는 세워 둔 자동차
assert.ok(sw.includes("const CACHE = 'car-jump-game'") && main.includes("'car-jump-game:save'") && !/car-(run|race|board)-game/.test(main + sw.replace(/\/\/.*/g, '')));
console.log('통과');
