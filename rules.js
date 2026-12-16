// 게임의 숫자와 규칙은 모두 여기에만 있다. 화면 코드 없음 (node test.mjs 로 점검)
import { MAPS } from './maps.js';

export const KMH = { n: 100, f: 140, s: 180 }; // 보통, 빠름, 슈퍼카
export const CLASS_NAME = { n: '🚗 보통', f: '🏎️ 빠름', s: '🚀 슈퍼카' };

// 전체 표. model 이 있는 차만 게임에 나온다. eng: 엔진 소리(없으면 v6). 전기차는 주인 뜻대로 W16 소리
export const CARS = [
  { file: 'hyundai', brand: 'HYUNDAI', name: '현대 코나', cls: 'n', price: 0, model: true },
  { file: 'kia', brand: 'KIA', name: '기아 EV6', cls: 'n', price: 50, eng: 'w16' },
  { file: 'volkswagen', brand: 'VOLKSWAGEN', name: '폭스바겐 ID. 버즈', cls: 'n', price: 100, eng: 'w16' },
  { file: 'toyota', brand: 'TOYOTA', name: '토요타 GR 수프라', cls: 'f', price: 150, model: true },
  { file: 'prius', brand: 'TOYOTA', name: '토요타 프리우스', cls: 'n', price: 200, model: true },
  { file: 'jeep', brand: 'JEEP', name: '지프 랭글러', cls: 'n', price: 250, model: true },
  { file: 'tucson', brand: 'HYUNDAI', name: '현대 투싼', cls: 'n', price: 300, model: true },
  { file: 'ford', brand: 'FORD', name: '포드 머스탱', cls: 'f', price: 350, model: true, eng: 'v8' },
  { file: 'turbo', brand: 'PORSCHE', name: '포르쉐 930 터보', cls: 'f', price: 400, model: true },
  { file: 'byd', brand: 'BYD', name: 'BYD 씰', cls: 'n', price: 450, eng: 'w16' },
  { file: 'sonata', brand: 'HYUNDAI', name: '현대 쏘나타', cls: 'n', price: 500, model: true },
  { file: 'volvo', brand: 'VOLVO', name: '볼보 S90', cls: 'n', price: 550, model: true },
  { file: 'camry', brand: 'TOYOTA', name: '토요타 캠리', cls: 'n', price: 600, model: true },
  { file: 'bmw', brand: 'BMW', name: 'BMW i8', cls: 'f', price: 650, model: true },
  { file: 'gt86', brand: 'TOYOTA', name: '토요타 86', cls: 'f', price: 700, model: true },
  { file: 'tesla', brand: 'TESLA', name: '테슬라 사이버트럭', cls: 'n', price: 750, model: true, eng: 'w16' },
  { file: 'cclass', brand: 'MERCEDES-BENZ', name: '벤츠 C클래스', cls: 'n', price: 800, model: true },
  { file: 'chevrolet', brand: 'CHEVROLET', name: '쉐보레 콜벳', cls: 'f', price: 850, model: true, eng: 'v8' },
  { file: 'amg', brand: 'MERCEDES-AMG', name: '벤츠 AMG GT', cls: 'f', price: 900, model: true, eng: 'v8' },
  { file: 'genesis', brand: 'GENESIS', name: '제네시스 G70', cls: 'n', price: 950, model: true },
  { file: 'eclass', brand: 'MERCEDES-BENZ', name: '벤츠 E클래스', cls: 'n', price: 1000, model: true },
  { file: 'lamborghini', brand: 'LAMBORGHINI', name: '람보르기니 베네노', cls: 's', price: 1050, model: true, eng: 'v12' },
  { file: 'roadster', brand: 'TESLA', name: '테슬라 로드스터', cls: 's', price: 1100, model: true, eng: 'w16' },
  { file: 'lincoln', brand: 'LINCOLN', name: '링컨 내비게이터', cls: 'n', price: 1150 },
  { file: 'gle', brand: 'MERCEDES-BENZ', name: '벤츠 GLE 쿠페', cls: 'n', price: 1200, model: true },
  { file: 'audi', brand: 'AUDI', name: '아우디 R8', cls: 'f', price: 1250, model: true, eng: 'v10' },
  { file: 'lexusls', brand: 'LEXUS', name: '렉서스 LS', cls: 'n', price: 1300, model: true },
  { file: 'mercedes', brand: 'MERCEDES-BENZ', name: '벤츠 G클래스', cls: 'n', price: 1350, model: true, eng: 'v8' },
  { file: 'aventador', brand: 'LAMBORGHINI', name: '람보르기니 아벤타도르', cls: 's', price: 1400, model: true, eng: 'v12' },
  { file: 'porsche', brand: 'PORSCHE', name: '포르쉐 911', cls: 'f', price: 1450, model: true },
  { file: 'lfa', brand: 'LEXUS', name: '렉서스 LFA', cls: 'f', price: 1500, model: true, eng: 'v10' },
  { file: 'ferrari', brand: 'FERRARI', name: '페라리 SF90', cls: 's', price: 1550, eng: 'v8' },
  { file: 'bentley', brand: 'BENTLEY', name: '벤틀리 컨티넨탈 GT', cls: 'f', price: 1600, eng: 'v12' },
  { file: 'rollsroyce', brand: 'ROLLS-ROYCE', name: '롤스로이스 고스트', cls: 'n', price: 1650, model: true, eng: 'v12' },
  { file: 'sclass', brand: 'MERCEDES-BENZ', name: '벤츠 S클래스', cls: 'n', price: 1680, model: true, eng: 'v8' },
  { file: 'mclaren', brand: 'McLAREN', name: '맥라렌 720S', cls: 's', price: 1700, eng: 'v8' },
  { file: 'bugatti', brand: 'BUGATTI', name: '부가티 시론', cls: 's', price: 1800, eng: 'v12' },
];
export const engineOf = c => c.eng || 'v6';
export const FIRST = 'hyundai', FIRST_MAP = 'meadow'; // 처음부터 있는 차와 맵
// 차체와 휠에 칠할 수 있는 색(모든 차 공통): 검정, 흰색, 노랑, 회색, 빨강, 남색, 파랑, 초록, 주황
export const COLORS = [0x15181c, 0xf5f6f8, 0xffc800, 0x8a9199, 0xd00f1e, 0x14245c, 0x1668c7, 0x1f8f4a, 0xff7a00];
export const LIST = CARS.filter(c => c.model).map(c => c.file === FIRST ? { ...c, price: 0 } : c).sort((a, b) => a.price - b.price);
export const carOf = file => LIST.find(c => c.file === file);

export const UPGRADES = {
  engine: { name: '엔진', icon: '🔧', price: [50, 200, 400, 700, 1000] },
  wing: { name: '날개', icon: '🪽', price: [50, 150, 300, 500, 800] },
  bumper: { name: '범퍼', icon: '💥', price: [50, 150, 300, 500, 800] },
};
export const upgradePrice = (kind, level) => UPGRADES[kind].price[level]; // 다 샀으면 undefined
export const topSpeed = (cls, engine) => (KMH[cls] + 20 * engine) / 3.6; // m/s
export const hitPay = bumper => 8 + bumper;
export const payout = ({ dist = 0, hits = 0, coins = 0, pile = 0 }, bumper = 0) => Math.floor(dist / 8) + hits * hitPay(bumper) + coins * 5 + pile;

// ── 날기 ── 화면과 시험이 같은 계산을 쓴다. 무엇에 부딪혀도 앞으로 가는 속도(vd)는 줄지 않는다
// 구름은 놓칠 때까지 계속 나온다. 밟은 수에 따라: easy 전에는 셋씩, 그다음은 하나씩, far 부터는 로켓을 써야 닿는 곳에
export const FLY = { g: 9.8, angle: 32 * Math.PI / 180, top: 40, easy: 4, far: 9, charge: { n: 3, f: 2, s: 3 } }; // 빠른 차는 로켓이 빨리 찬다
export const takeoff = (v, wing = 0) => ({ d: 0, y: FLY.top, vd: v * Math.cos(FLY.angle), vy: v * Math.sin(FLY.angle), v, wing, t: 0, top: FLY.top, clouds: 0, charge: 0, rockets: 0, fuel: true }); // fuel: 구름과 구름 사이에 로켓 한 번
export const level = s => s.clouds < FLY.easy ? 0 : s.clouds < FLY.far ? 1 : 2;
export function flightStep(s, dt) { // 아직 하늘이면 true
  s.vy -= FLY.g * (s.vy < 0 ? 1 - .06 * s.wing : 1) * dt; s.d += s.vd * dt; s.y += s.vy * dt; s.t += dt; s.top = Math.max(s.top, s.y); return s.y > 0;
}
export const firstRocket = s => { s.vd *= 1.2; s.vy *= s.vy > 0 ? 1.1 : 1; }; // 길 끝에서 쓰는 로켓
export function skyHit(s, cls, full) { s.charge = full ? 1 : Math.min(1, s.charge + 1 / FLY.charge[cls]); if (s.charge > .99) s.charge = 1; }
const lift = s => { s.vy = Math.max(s.vy + 6, 10 + s.v * .06); s.top = s.y; }, faster = (s, k) => { s.vd = Math.max(s.vd, Math.min(s.v * 1.5, s.vd + s.v * k)); };
export const rocketReady = s => s.charge === 1 && s.fuel;
export function fireRocket(s) { if (!rocketReady(s)) return false; s.rockets++; s.charge = 0; s.fuel = false; lift(s); faster(s, .05); return true; }
export function bounce(s) { s.clouds++; s.fuel = true; s.vy = Math.max(s.vy, 14 + s.v * .06); s.top = s.y; if (level(s)) faster(s, .015); }
export function ringBoost(s) { faster(s, .03); s.vy += 2.5; } // 별 고리
export function path(s, dt = 1 / 20) { const q = { ...s }, out = [{ ...q }]; while (flightStep(q, dt) && out.length < 1500) out.push({ ...q }); out.push({ ...q }); return out; } // 앞으로 날아갈 길
// 다음 구름 자리: 내려오는 길목. far 부터는 로켓을 한 번 쓴 길 위라서 그냥 가면 못 미친다. 놓을 곳이 없으면 null
export function cloudSpot(s, dt = 1 / 20) {
  const q = { ...s }; let top = s.y, fired = level(s) < 2 || !s.fuel;
  for (let i = 0; i < 1500; i++) {
    if (!flightStep(q, dt)) return null; top = Math.max(top, q.y);
    if (!fired) { if (q.vy < -5 && q.t > s.t + 1) { fired = true; lift(q); faster(q, .05); top = q.y; } continue; }
    if (q.vy < -6 && q.t > s.t + 1.3 && q.y < top * .68) return q.y > 13 ? { d: q.d, y: q.y, t: q.t - s.t, rocket: level(s) === 2 && s.fuel } : null;
  }
  return null;
}
// 장소가 바뀌는 거리(m)
const PLACES = [1000, 2600, 4800, 7300, 10000];
export const placeEnd = i => PLACES[i] ?? 10000 + 2700 * (i - 4);

export const newSave = () => ({ money: 0, owned: [FIRST], selected: FIRST, map: FIRST_MAP, engine: 0, wing: 0, bumper: 0, tops: {}, runs: 0, sound: true, paint: {}, wheel: {} }); // paint·wheel: 차 파일 → COLORS 번호, tops: 맵마다 기록 셋
// 저장 값이 깨져 있어도 안전한 값으로 시작한다
export function cleanSave(text) {
  let s = null;
  try { s = JSON.parse(text); } catch { /* 깨진 글자 */ }
  const d = newSave();
  if (!s || typeof s !== 'object') return d;
  const obj = v => Object.entries(v && typeof v === 'object' ? v : {}), int = (v, max) => Number.isInteger(v) && v >= 0 && v <= max ? v : 0;
  if (Array.isArray(s.owned)) d.owned = [...new Set([FIRST, ...s.owned.filter(f => CARS.some(c => c.file === f))])];
  if (d.owned.includes(s.selected) && carOf(s.selected)) d.selected = s.selected;
  if (Object.hasOwn(MAPS, s.map)) d.map = s.map;
  for (const k of Object.keys(UPGRADES)) d[k] = int(s[k], 5);
  for (const k of ['paint', 'wheel']) for (const [f, i] of obj(s[k])) if (carOf(f) && Number.isInteger(i) && i >= 0 && i < COLORS.length) d[k][f] = i;
  for (const [m, a] of obj(s.tops)) if (Object.hasOwn(MAPS, m) && Array.isArray(a)) d.tops[m] = a.filter(v => int(v, 1e5)).sort((x, y) => y - x).slice(0, 3);
  d.money = int(s.money, 1e9); d.runs = int(s.runs, 1e6); d.sound = s.sound !== false;
  return d;
}
export function addRecord(s, map, dist) { // 몇 등인지(1~3). 못 들면 0
  const a = s.tops[map] ||= [], at = a.filter(v => v >= dist).length; a.splice(at, 0, dist); a.length = Math.min(3, a.length); return at < 3 ? at + 1 : 0;
}
// 사기: 살 수 있으면 저장 값을 바꾸고 true
export function buyCar(s, file) {
  const c = carOf(file);
  if (!c || s.owned.includes(file) || s.money < c.price) return false;
  s.money -= c.price; s.owned.push(file); s.selected = file;
  return true;
}
export function buyUpgrade(s, kind) {
  const p = upgradePrice(kind, s[kind]);
  if (p === undefined || s.money < p) return false;
  s.money -= p; s[kind]++;
  return true;
}
