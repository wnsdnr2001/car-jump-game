// 화면 전체를 잇는다: 차고 ↔ 한 판 ↔ 결과, 저장, 화질 자동 조절
import * as THREE from 'three';
import { LIST, CARS, COLORS, CLASS_NAME, UPGRADES, carOf, upgradePrice, payout, hitPay, addRecord, cleanSave, newSave, buyCar, buyUpgrade, engineOf } from './rules.js';
import { MAPS } from './maps.js';
import { buildWorld } from './world.js';
import { buildGarage } from './garage.js';
import { buildThings } from './things.js';
import { buildPost } from './post.js';
import { Fx } from './fx.js';
import { Run, initPhysics } from './run.js';
import { makeCar, preload } from './cars.js';
import * as snd from './sound.js';

const $ = id => document.getElementById(id), { sfx, say } = snd, wait = ms => new Promise(r => setTimeout(r, ms));
const KEY = 'car-jump-game:save', num = n => Math.round(n).toLocaleString('ko-KR'), replay = (el, name) => { el.className = ''; void el.offsetWidth; el.className = name; };
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
let save = cleanSave(read());
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 저장이 막힌 브라우저 */ } };
snd.setSound(save.sound);

// ── 화면 ──
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const camera = new THREE.PerspectiveCamera(62, 1, .4, 9000), world = buildWorld(renderer), scene = world.scene, garage = buildGarage(scene), fx = new Fx(scene), post = buildPost(renderer);
const QUALITY = [[2, 4, true], [1.5, 4, true], [1.25, 2, true], [1, 2, false], [.8, 0, false]]; let quality = 0; // 선명도, 계단 없애기, 빛 번짐
function resize() {
  const [q, msaa, bloom] = QUALITY[quality], p = Math.min(devicePixelRatio, q); renderer.setPixelRatio(p); renderer.setSize(innerWidth, innerHeight, false); const c = renderer.domElement;
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); post.resize(c.width, c.height, { msaa, bloom }); fx.resize(c.height, 66);
}
addEventListener('resize', resize); resize();
const show = id => { for (const s of ['garage', 'drive', 'result']) $(s).hidden = s !== id; };

// ── 차고 ──
const look = file => [COLORS[save.paint[file]], COLORS[save.wheel[file]]]; // 고른 색. 안 골랐으면 undefined = 원래 색
// 아빠와 대결: 번갈아 세 번씩. n: 지금까지 난 횟수, best: 제일 멀리 간 거리, car: 각자 고른 차
const WHO = ['👦', '👨'], TURNS = 3; let duel = null;
let at = Math.max(0, LIST.findIndex(c => c.file === save.selected)), mode = 'garage', run = null;
function refresh() {
  const c = LIST[at], own = save.owned.includes(c.file), can = !own && save.money >= c.price;
  $('money').textContent = num(save.money); $('best').textContent = num(save.tops[save.map]?.[0] || 0) + ' m';
  $('brand').textContent = c.brand; $('carname').textContent = `${c.name} · ${CLASS_NAME[c.cls]}`; $('lock').hidden = own;
  const go = $('go'); go.className = own ? 'go' : can ? 'buy' : 'poor'; go.disabled = false;
  go.innerHTML = own ? '🚀 출발!' : can ? `<span>🔓 🪙 ${num(c.price)}</span>` : `<i style="width:${save.money / c.price * 100}%"></i><span>🔒 🪙 ${num(c.price)}</span>`;
  $('dots').innerHTML = LIST.map((x, i) => `<i class="${i === at ? 'on' : ''} ${save.owned.includes(x.file) ? 'own' : save.money >= x.price ? 'can' : ''}"></i>`).join('');
  for (const [k, u] of Object.entries(UPGRADES)) {
    const p = upgradePrice(k, save[k]), b = $(k); b.classList.toggle('can', p !== undefined && save.money >= p);
    b.innerHTML = `<b>${u.icon}</b>${u.name}<span class="lv">${'●'.repeat(save[k])}${'○'.repeat(5 - save[k])}</span><span class="price">${p === undefined ? '⭐ 최고' : '🪙 ' + num(p)}</span>`;
  }
  $('sound').textContent = save.sound ? '🔊' : '🔇';
  for (const k of ['paint', 'wheel']) { $(k).style.visibility = own ? '' : 'hidden'; [...$(k).children].forEach((b, i) => b.classList.toggle('on', i > 0 && save[k][c.file] === i - 1)); }
  $('garage').classList.toggle('duel', !!duel); $('vs').innerHTML = duel ? '✕' : '👦👨<small>대결</small>'; $('score').hidden = !duel;
  if (duel) $('score').innerHTML = WHO.map((w, i) => `<div class="${i ? 'b' : ''} ${i === duel.n % 2 ? 'on' : ''}"><b>${w}</b><span>${duel.best[i] ? num(duel.best[i]) + ' m' : '-'}<i>${'●'.repeat(Math.ceil((duel.n - i) / 2))}${'○'.repeat(TURNS - Math.ceil((duel.n - i) / 2))}</i></span></div>`).join('');
  $('maps').innerHTML = Object.keys(MAPS).length > 1 ? Object.entries(MAPS).map(([id, m]) => `<button data-map="${id}" class="${id === save.map ? 'on' : ''}" aria-label="${m.name}">${m.icon}</button>`).join('') : '';
}
for (const [k, icon] of [['paint', '🚗'], ['wheel', '🛞']]) { // 색 단추: 같은 색을 다시 누르면 원래 색
  $(k).innerHTML = `<b>${icon}</b>` + COLORS.map((c, i) => `<button data-i="${i}" style="background:#${c.toString(16).padStart(6, '0')}" aria-label="색 ${i + 1}"></button>`).join('');
  $(k).addEventListener('pointerdown', e => {
    const i = e.target.dataset.i, f = LIST[at].file; if (i === undefined || !save.owned.includes(f)) return; e.preventDefault(); snd.audio();
    if (save[k][f] === +i) delete save[k][f]; else save[k][f] = +i;
    store(); sfx.pop(); garage.paint(...look(f)); garage.hop(); refresh();
  });
}
$('maps').addEventListener('pointerdown', async e => { // 맵 고르기: 뒤의 세상이 바로 바뀐다
  const id = e.target.dataset.map; if (!id || id === save.map || busy) return; e.preventDefault(); snd.audio(); sfx.tap(); busy = true; $('wipe').className = 'on';
  try { await wait(180); await world.load(id); save.map = id; store(); refresh(); } catch (err) { console.error(err); sfx.no(); } finally { busy = false; $('wipe').className = ''; }
});
async function turn(d) {
  at = (at + d + LIST.length) % LIST.length; snd.audio(); sfx.tap(); refresh(); const c = LIST[at]; snd.prepEngine(engineOf(c));
  say('car_' + c.file).then(len => { if (LIST[at] === c && mode === 'garage') snd.rev(engineOf(c), len + .1); }); // 이름을 말한 뒤 부웅
  await garage.show(c.file, ...look(c.file)).catch(() => {});
}
const press = (id, fn) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); snd.audio(); fn(); });
press('prev', () => turn(-1)); press('next', () => turn(1));
for (const k of Object.keys(UPGRADES)) press(k, () => {
  if (buyUpgrade(save, k)) { store(); sfx.buy(); garage.hop(); confetti(16); refresh(); const b = $(k); b.classList.remove('got'); void b.offsetWidth; b.classList.add('got'); } else sfx.no();
});
press('go', () => {
  const c = LIST[at];
  if (save.owned.includes(c.file)) { save.selected = c.file; store(); begin(); }
  else if (buyCar(save, c.file)) { store(); sfx.buy(); garage.hop(); confetti(40); refresh(); setTimeout(() => say('car_' + c.file), 500); }
  else { sfx.no(); const b = $('go'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }
});
press('vs', () => { if (busy) return; duel = duel ? null : { n: 0, best: [0, 0], car: [save.selected, save.selected] }; sfx[duel ? 'win' : 'tap'](); if (duel) say('turn_kid'); garage.hop(); refresh(); });
press('sound', () => { save.sound = !save.sound; snd.setSound(save.sound); store(); refresh(); });
// 🏆 를 3초 길게 누르면 처음부터 다시 (아빠용)
let hold = 0;
$('trophy').addEventListener('pointerdown', () => { hold = setTimeout(() => { $('ask').hidden = false; }, 3000); });
for (const e of ['pointerup', 'pointerleave', 'pointercancel']) $('trophy').addEventListener(e, () => clearTimeout(hold));
press('askno', () => { $('ask').hidden = true; });
press('askyes', () => { save = { ...newSave(), sound: save.sound, map: save.map }; store(); at = 0; $('ask').hidden = true; refresh(); garage.show(LIST[0].file, ...look(LIST[0].file)); });

async function toGarage() {
  if (world.map.id !== save.map) { busy = true; $('wipe').className = 'on'; await wait(180); await world.load(save.map).catch(e => { console.error(e); save.map = world.map.id; }); busy = false; $('wipe').className = ''; } // 멀리 날아 다른 곳까지 갔으면 출발한 곳으로
  if (duel) save.selected = duel.car[duel.n % 2]; mode = 'garage'; garage.visible(true); post.u.speed.value = 0; show('garage'); at = LIST.findIndex(c => c.file === save.selected); refresh(); await garage.show(save.selected, ...look(save.selected)); }

// ── 한 판 ──
const pop = (cls, html, ms) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; $('drive').append(d); setTimeout(() => d.remove(), ms); return d; };
const MUD = [0, 1, 2, 3].map(() => { // 튄 진흙: 가운데 덩어리에서 굵은 줄기와 방울이 뻗는다
  const c = document.createElement('canvas'), n = c.width = c.height = 240, x = c.getContext('2d'), r = (a, b) => a + Math.random() * (b - a), dot = (a, q, k, l = 1) => { x.beginPath(); x.ellipse(Math.cos(a) * q, Math.sin(a) * q, k * l, k, a, 0, 6.283); x.fill(); }; x.translate(n / 2, n / 2); x.lineCap = 'round';
  for (let i = 0; i < 22; i++) dot(r(0, 6.283), r(8, 34), r(14, 25), r(1, 1.4));
  for (let i = 0, a = 0; i < 12; i++) { a += r(.25, .8); const l = r(44, 92), w = r(5, 15); for (let k = 0; k < 14; k++) dot(a, 26 + (l - 26) * k / 13, w * (1 - .6 * Math.sin(k / 13 * 2.6)), 1.2); if (Math.random() < .6) dot(a + r(-.08, .08), l + r(10, 20), w * r(.25, .5), r(1.2, 2)); }
  x.globalCompositeOperation = 'source-atop'; const g = x.createRadialGradient(-18, -22, 4, 0, 0, 110); g.addColorStop(0, '#7a4c26'); g.addColorStop(.5, '#573216'); g.addColorStop(1, '#432610'); x.fillStyle = g; x.fillRect(-n, -n, 2 * n, 2 * n);
  for (let i = 0; i < 34; i++) { x.fillStyle = i % 3 ? `rgba(38,20,6,${r(.1, .28)})` : `rgba(222,180,132,${r(.08, .26)})`; dot(r(0, 6.283), r(0, 62), r(2, 8), r(1, 2.6)); } return c.toDataURL();
});
const hud = {
  tick(r) {
    const fly = r.phase !== 'ready' && r.phase !== 'road', b = r.button; $('far').hidden = !fly; $('dist').textContent = num(r.dist); $('earn').textContent = num(payout(r.result(), save.bumper)); $('hits').textContent = r.hits;
    $('speed').textContent = Math.round(r.v * 3.6); $('speedbox').hidden = fly; $('rocket').style.setProperty('--f', Math.round(b.fill * 100) + '%'); $('rocket').className = b.gone ? 'gone' : b.on ? 'on' : '';
    const g = r.guide; $('guide').hidden = !g; if (g) { $('guide').className = g.side < 0 ? 'left' : 'right'; const h = g.side < 0 ? '<i>◀</i>☁️' : '☁️<i>▶</i>'; if (g.h !== h) { $('guide').innerHTML = g.h = h; } }
    $('hand').className = !save.runs ? (r.phase === 'road' ? (b.on ? 'tap' : 'slide') : b.on ? 'tap' : '') : ''; post.u.speed.value = r.speedFx;
  },
  bang([x, y], text, kind) {
    const d = pop('bang ' + (kind || ''), `${kind === 'cloud' ? '통!' : kind === 'splash' ? '풍덩!' : kind === 'mud' ? '철퍽!!' : kind === 'ring' ? '슝!' : kind === 'ufo' ? '콰광!' : kind === 'big' ? '쾅!!!' : '쾅!'}${text ? `<small>🪙${text}</small>` : ''}`, ['big', 'splash', 'mud'].includes(kind) ? 1700 : 850);
    d.style.left = Math.max(90, Math.min(innerWidth - 90, x)) + 'px'; d.style.top = Math.max(200, Math.min(innerHeight * .6, y)) + 'px';
  },
  fly() { replay($('flash'), 'go'); pop('zoom', '날아라!', 1200); },
  place(m) { pop('place', `<b>${m.icon}</b>${m.name}!`, 2400); },
  level() { document.querySelectorAll('.zoom').forEach(d => d.remove()); pop('zoom', run.s.clouds < 6 ? '구름 하나!' : '로켓으로!', 1400); },
  veil() { replay($('veil'), 'go'); },
  boost() { document.querySelectorAll('.zoom').forEach(d => d.remove()); pop('zoom', '부와아앙!', 1200); replay($('flash'), 'go rainbow'); },
  mud() { // 화면에 진흙이 튄다
    for (let i = 0; i < 12; i++) setTimeout(() => { const s = 70 + Math.random() * 190, d = pop('splat', '', 3400); d.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 82}%;width:${s}px;height:${s}px;margin:${-s / 2}px;rotate:${Math.random() * 360}deg;background-image:url(${MUD[i % 4]})`; }, 60 + i * 28);
  },
  passed(icon) { pop('medal', icon, 1400); if (icon !== '🥈' && icon !== '🥉') confetti(30); },
  stopped() { pop('stop', `${num(run.dist)} m`, 1700); },
  done() { finish(); },
};
let busy = false;
async function begin() {
  if (busy) return; busy = true; $('go').disabled = true;
  try {
    const info = carOf(save.selected), [paint, rim] = look(info.file); for (const n of ['roll3', 'roll2', 'roll1']) snd.loadClip(n); snd.prepEngine(engineOf(info)); for (const n of ['fly', 'rocket', 'boing', 'crash', 'onecloud', 'userocket', 'record']) snd.loadClip(n); if (duel) duel.car[duel.n % 2] = info.file;
    const others = LIST.filter(c => c !== info).sort(() => Math.random() - .5).slice(0, 6); // 땅에 세워 둘 차들
    const [car, ...parked] = await Promise.all([makeCar(info.file, { paint, rim }), ...others.map(c => Promise.race([makeCar(c.file, { lo: true, recolor: true }).catch(() => null), wait(1500)]))]); // 인터넷이 느려도 출발은 늦추지 않는다
    garage.visible(false); run.start({ save, info, car, parked: parked.filter(Boolean), help: duel && duel.n % 2 ? 1 : 1.6, // 아이 차례에는 구름이 더 잘 끌어 준다
      marks: duel ? WHO.map((icon, i) => ({ d: duel.best[i], icon, flag: run.pair[i] })).filter(m => m.d) : (save.tops[save.map] || []).map((d, i) => ({ d, icon: ['🥇', '🥈', '🥉'][i], flag: run.records[i] })) });
    $('who').textContent = duel ? WHO[duel.n % 2] : '';
    mode = 'run'; show('drive'); hud.tick(run); run.update(0); post.compile(scene, camera); post.render(scene, camera); snd.engineOn(engineOf(info));
    for (const n of [3, 2, 1]) { $('count').textContent = n; replay($('count'), 'go'); sfx.tick(); say('roll' + n); await awake(800); }
    $('count').textContent = '출발!'; replay($('count'), 'go'); sfx.go(); run.go = true;
  } catch (e) { console.error(e); snd.engineOff(); run.clear(); toGarage(); } finally { busy = false; }
}
const awake = async ms => { for (let t = 0; t < ms; t += 50) { await wait(50); while (document.hidden) await wait(200); } };

async function finish() {
  const r = run.result(), total = payout(r, save.bumper), place = addRecord(save, save.map, r.dist), first = !save.tops[save.map][1];
  save.money += total; save.runs = Math.min(1e6, save.runs + 1); store(); // 화면을 닫아도 돈은 남는다
  const rows = [['🏁', num(r.dist) + ' m', payout({ dist: r.dist })], ['💥', '× ' + r.hits, r.hits * hitPay(save.bumper)], ['🪙', '× ' + r.coins, payout({ coins: r.coins })], ['📦', '× ' + r.pile, r.pile]];
  $('rows').innerHTML = rows.map(([a, b]) => `<div><b>${a}</b><span>${b}</span><em>0</em></div>`).join(''); $('total').textContent = '0'; $('record').hidden = true; $('ok').disabled = true; show('result');
  let sum = 0;
  for (let i = 0; i < rows.length; i++) {
    const el = $('rows').children[i]; el.className = 'in'; const n = rows[i][2];
    for (let k = 1; k <= 12; k++) { const v = Math.round(n * k / 12); el.querySelector('em').textContent = '+' + num(v); $('total').textContent = num(sum + v); if (n && k % 2) sfx.count(); await wait(28); }
    sum += n; await wait(90);
  }
  if (place === 1 && !first) say('record');
  $('total').textContent = num(total); sfx.win(); confetti(place === 1 ? 60 : 26); if (place) { $('record').innerHTML = `${['🥇', '🥈', '🥉'][place - 1]} ${place === 1 && !first ? '새 기록!' : place + '등!'}`; $('record').hidden = false; } $('ok').disabled = false;
}
press('ok', async () => {
  if ($('ok').disabled) return; $('ok').disabled = true; const far = run.result().dist;
  if (duel) { const i = duel.n++ % 2; duel.best[i] = Math.max(duel.best[i], far); }
  const over = duel?.n === TURNS * 2; run.clear(); if (over) winner(); await toGarage(); if (duel && !over) say(duel.n % 2 ? 'turn_dad' : 'turn_kid');
});
function winner() { // 이긴 쪽은 트로피, 진 쪽도 박수와 돈
  const [a, b] = duel.best, w = b > a ? 1 : 0, gap = Math.abs(a - b), el = $('win'); save.money += 150; store(); duel = null; say('youwin'); sfx.win(); setTimeout(sfx.clap, 900); confetti(90);
  el.innerHTML = `<div class="w">${gap ? WHO[w] : '👦👨'}🏆</div><div class="t">${gap ? '이겼다!' : '똑같다!'}</div><div class="l">${WHO[0]} ${num(a)} m<br>${WHO[1]} ${num(b)} m<br>${gap ? WHO[1 - w] + ' 👏 잘했어!' : '👏👏👏'}<br>🪙 +150</div><button class="go" id="winok">▶</button>`; el.hidden = false;
  press('winok', () => { el.hidden = true; refresh(); });
}
function confetti(n) { for (let i = 0; i < n; i++) { const c = document.createElement('div'); c.className = 'confetti'; c.style.cssText = `left:${Math.random() * 100}%;background:hsl(${Math.random() * 360} 90% 60%);animation-delay:${Math.random() * .5}s;animation-duration:${1.4 + Math.random()}s`; document.body.append(c); setTimeout(() => c.remove(), 3000); } }

// 손가락: 닿은 쪽으로 차가 간다. 🚀 는 따로
const steer = e => { if (run && mode === 'run' && e.target.id !== 'rocket') { run.held = true; run.targetX = Math.max(-1, Math.min(1, (e.clientX / innerWidth - .5) * 2.6)); } };
addEventListener('pointerdown', steer); addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || e.buttons) steer(e); });
press('rocket', () => { if (run && mode === 'run') run.press(); });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (run && e.target.id !== 'rocket') run.held = false; }); // 손을 떼면 하늘에서는 똑바로 간다
addEventListener('contextmenu', e => e.preventDefault());

// ── 매 장면 ──
let last = performance.now(), slowFor = 0, fpsN = 0, fpsT = 0; const stats = { fps: 0 };
function frame(now) {
  requestAnimationFrame(frame); const real = Math.min(.1, (now - last) / 1000); last = now; if (document.hidden) return;
  if (mode === 'garage') { garage.update(real, camera); world.update(camera, garage.at, real); } else run.update(Math.min(real, .05)); post.render(scene, camera);
  fpsN++; fpsT += real;
  if (fpsT >= 1) { // 1초마다 재서 2초 이어서 느리면 화질을 한 단계 낮춘다
    stats.fps = fpsN / fpsT; slowFor = !busy && stats.fps < 46 ? slowFor + 1 : 0; fpsN = fpsT = 0;
    if (slowFor >= 2) { slowFor = 0; if (quality < QUALITY.length - 1) { quality++; resize(); } else if (world.sun.castShadow) world.sun.castShadow = false; }
  }
}
document.addEventListener('visibilitychange', () => { last = performance.now(); document.hidden ? snd.sleep() : snd.wake(); });

await Promise.all([initPhysics(), world.load(save.map).catch(e => { if (save.map === newSave().map) throw e; save.map = newSave().map; return world.load(save.map); }), garage.show(save.selected, ...look(save.selected)).catch(() => {}), buildThings(scene, world.time).then(t => { run = new Run(world, fx, camera, hud, t); })]);
run.clear(); show('garage'); refresh(); garage.update(0, camera); world.update(camera, garage.at, 0); post.compile(scene, camera); post.render(scene, camera); $('loading').classList.add('bye'); setTimeout(() => $('loading').remove(), 600); last = performance.now(); requestAnimationFrame(frame);
for (const c of LIST) preload(c.file, true).catch(() => {}); // 땅에 세워 둘 다른 차들을 미리 받아 둔다
window.game = { get run() { return run; }, get save() { return save; }, get mode() { return mode; }, stats, renderer, world, camera, get quality() { return quality; }, total: CARS.length }; // 점검용

if ('serviceWorker' in navigator) {
  // 새 버전이 깔리면 차고에 있을 때 한 번 새로 고친다 (처음 설치 때는 안 함)
  const updating = !!navigator.serviceWorker.controller; let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', async () => { if (!updating || reloaded) return; reloaded = true; while (mode !== 'garage' || busy) await wait(500); location.reload(); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
}
