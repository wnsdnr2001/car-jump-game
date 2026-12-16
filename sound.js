// 효과음은 모두 그 자리에서 만들어 낸다(Web Audio). 엔진 녹음은 sound/, 목소리는 voice/
let ac = null, out = null, engine = null, on = true;
const clips = {}, ready = {}; // ready: 다 받아서 바로 쓸 수 있는 소리

export function audio() { // 첫 터치 안에서 불러야 소리가 난다
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.connect(ac.destination);
    out = ac.createGain(); out.gain.value = on ? 1 : 0; out.connect(comp);
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
export function setSound(v) { on = v; if (out) out.gain.setTargetAtTime(v ? 1 : 0, ac.currentTime, 0.02); }
export const sleep = () => ac?.suspend(), wake = () => ac?.resume();

function tone(f1, f2, dur, { type = 'sine', vol = 0.2, at = 0 } = {}) {
  const a = audio(), t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
let noiseBuf = null;
function noise(dur, vol, { type = 'lowpass', f1 = 3000, f2 = 200, q = 0.7, at = 0 } = {}) {
  const a = audio(), t = a.currentTime + at, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  s.buffer = noiseBuf; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f1, t); f.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.02);
}
const notes = (list, step, o) => list.forEach((f, i) => tone(f, f, step * 2.2, { ...o, at: (o.at || 0) + i * step }));

export const sfx = {
  tap: () => tone(520, 700, 0.08, { vol: 0.15 }),
  tick: () => tone(440, 440, 0.18, { type: 'triangle', vol: 0.3 }),
  go: () => { tone(880, 880, 0.5, { type: 'triangle', vol: 0.3 }); noise(0.9, 0.25, { f1: 500, f2: 2400 }); },
  coin: () => { tone(988, 988, 0.07, { type: 'square', vol: 0.06 }); tone(1319, 1319, 0.22, { type: 'square', vol: 0.06, at: 0.06 }); },
  boom: () => { // 묵직한 쾅: 낮은 울림 + 부서지는 소리 + 쇳소리
    tone(130, 34, 0.6, { vol: 0.95 }); noise(0.5, 0.9, { f1: 5200, f2: 160 });
    for (const f of [311, 467, 743, 1187]) tone(f, f * 0.93, 0.28, { type: 'square', vol: 0.045 });
    for (let i = 0; i < 5; i++) noise(0.07, 0.18, { type: 'bandpass', f1: 2600, f2: 1800, q: 3, at: 0.14 + Math.random() * 0.5 });
  },
  wood: () => { for (let i = 0; i < 4; i++) noise(0.09, 0.5, { type: 'bandpass', f1: 500 + Math.random() * 700, f2: 300, q: 4, at: i * 0.035 + Math.random() * 0.03 }); tone(150, 70, 0.14, { vol: 0.35 }); },
  tin: () => { for (const f of [392, 620, 931]) tone(f, f * 0.96, 0.4, { type: 'triangle', vol: 0.12 }); noise(0.12, 0.35, { f1: 2500, f2: 500 }); },
  pop: () => { tone(300, 160, 0.1, { type: 'triangle', vol: 0.3 }); },
  big: () => { sfx.boom(); tone(80, 26, 1.3, { vol: 0.9 }); noise(1.5, 0.75, { f1: 3800, f2: 110 }); for (let i = 0; i < 16; i++) noise(0.1, 0.4, { type: 'bandpass', f1: 400 + Math.random() * 900, f2: 280, q: 4, at: 0.1 + Math.random() * 1.6 }); },
  boost: () => { // 부와아앙: 낮게 깔렸다가 치솟는 엔진 + 바람 + 반짝
    tone(70, 420, 1.3, { type: 'sawtooth', vol: 0.3 }); tone(105, 640, 1.3, { type: 'square', vol: 0.1 }); tone(220, 1500, 0.7, { type: 'sawtooth', vol: 0.13, at: 0.1 });
    noise(1.6, 0.6, { type: 'bandpass', f1: 300, f2: 4200, q: 0.8 }); tone(60, 30, 0.5, { vol: 0.8 });
    notes([784, 1047, 1319, 1568, 2093], 0.06, { type: 'triangle', vol: 0.12, at: 0.15 });
  },
  transform: () => { notes([523, 659, 784, 1047, 1319, 1568], 0.055, { type: 'triangle', vol: 0.2 }); noise(0.5, 0.14, { type: 'highpass', f1: 3000, f2: 7000 }); },
  buy: () => { notes([523, 659, 784, 1047], 0.1, { type: 'triangle', vol: 0.28 }); noise(0.4, 0.12, { type: 'highpass', f1: 5000, f2: 8000, at: 0.3 }); },
  cloud: () => { tone(150, 620, .28, { vol: .5 }); tone(300, 900, .22, { type: 'triangle', vol: .14, at: .04 }); noise(.5, .3, { f1: 900, f2: 200 }); }, // 통!
  flutter: () => { for (let i = 0; i < 9; i++) noise(.05, .34, { type: 'bandpass', f1: 1900 - i * 90, f2: 900, q: 1.2, at: i * .045 }); for (const f of [1900, 2300]) tone(f, f * .7, .12, { type: 'triangle', vol: .07, at: Math.random() * .1 }); }, // 푸드득
  pops: () => { for (let i = 0; i < 7; i++) { const at = i * .05 + Math.random() * .03; tone(420, 90, .07, { type: 'triangle', vol: .5, at }); noise(.05, .5, { f1: 5000, f2: 900, at }); } }, // 펑펑펑
  ready: () => notes([880, 1175, 1568], .07, { type: 'triangle', vol: .22 }),
  rocket: () => { noise(2.1, .95, { f1: 700, f2: 160 }); noise(1.4, .5, { type: 'bandpass', f1: 500, f2: 3600, q: .7 }); tone(58, 30, 1.6, { vol: .8 }); tone(110, 380, .9, { type: 'sawtooth', vol: .14 }); },
  fall: sec => tone(1750, 420, sec, { vol: .16 }), // 슈우우웅
  flag: () => { noise(.12, .6, { f1: 2400, f2: 300 }); tone(210, 120, .16, { vol: .5 }); },
  pass: () => notes([784, 988, 1319], .08, { type: 'triangle', vol: .24 }),
  splash: () => { noise(1.3, .95, { f1: 5200, f2: 260 }); noise(.5, .6, { type: 'bandpass', f1: 900, f2: 260, q: .8, at: .05 }); tone(140, 46, .5, { vol: .6 }); for (let i = 0; i < 9; i++) tone(500 + Math.random() * 700, 1100 + Math.random() * 500, .07, { vol: .05, at: .3 + Math.random() * .8 }); },
  duck: () => { tone(720, 1250, .09, { type: 'sawtooth', vol: .16 }); tone(1250, 620, .2, { type: 'sawtooth', vol: .16, at: .09 }); tone(1400, 900, .24, { type: 'triangle', vol: .2, at: .05 }); }, // 꽥
  boing: () => { tone(180, 420, .12, { vol: .5 }); tone(420, 200, .22, { vol: .3, at: .12 }); },
  zap: () => { for (let i = 0; i < 5; i++) tone(1600 + Math.random() * 1400, 200, .06, { type: 'sawtooth', vol: .12, at: i * .04 }); noise(.25, .5, { type: 'highpass', f1: 2500, f2: 5000 }); }, // 드론: 지지직
  ufo: () => { tone(300, 1500, .5, { type: 'triangle', vol: .3 }); tone(1500, 90, 1.1, { type: 'sawtooth', vol: .16, at: .3 }); notes([1047, 1319, 1568, 2093, 2637], .05, { type: 'square', vol: .07, at: .1 }); },
  ring: () => { notes([1047, 1319, 1568, 2093], .045, { type: 'triangle', vol: .26 }); noise(.7, .4, { type: 'bandpass', f1: 600, f2: 4200, q: .8 }); }, // 슝
  warp: () => { noise(1.5, .6, { type: 'bandpass', f1: 350, f2: 2600, q: .6 }); notes([523, 659, 784, 1047, 1319, 1568, 2093], .09, { type: 'sine', vol: .16, at: .25 }); }, // 새로운 곳으로
  clap: () => { for (let i = 0; i < 26; i++) noise(.05, .3, { type: 'bandpass', f1: 1500 + Math.random() * 900, f2: 1100, q: 1.5, at: Math.random() * 1.8 }); }, // 짝짝짝
  no: () => tone(240, 170, 0.16, { type: 'triangle', vol: 0.2 }),
  count: () => tone(1200, 1200, 0.03, { type: 'square', vol: 0.03 }),
  win: () => notes([523, 659, 784, 1047, 784, 1047, 1319], 0.12, { type: 'triangle', vol: 0.28 }),
};

// ── 엔진 소리 ──
// 엔진이 두 바퀴 도는 동안(한 사이클) 실린더 수만큼 "펑" 하는 배기 소리를 미리 만들어 두고,
// 그것을 rpm 에 맞춰 빠르게/느리게 되풀이한다. V8 은 좌우 뱅크 소리 크기가 달라 "두둥두둥" 하고,
// V10 은 높고 빨리 돌며(LFA), V12 는 고르고 부드럽다.
// 진짜 녹음(sound/엔진_loop.wav)을 받으면 그것을 되풀이하고 rpm 에 맞춰 높낮이만 바꾼다. 위 계산 소리는 녹음을 받기 전까지만 쓴다.
const R0 = 3000; // 미리 만든 소리의 rpm
export const ENG = {
  v6: { n: 6, idle: 850, red: 6800, tau: 1.5, ring: 900, ringAmt: .55, bank: .22, jit: .1, drive: 2.4, body: [160, 5], tone: 2600, pops: .45 },
  v8: { n: 8, idle: 750, red: 7000, tau: 2.6, ring: 480, ringAmt: .45, bank: .4, jit: .12, drive: 2, body: [100, 8], tone: 1800, pops: 1, order: 'LRRLRLLR' },
  v10: { n: 10, idle: 1000, red: 9000, tau: .9, ring: 1050, ringAmt: .75, bank: .12, jit: .04, drive: 1.7, body: [240, 4], tone: 5200, pops: .7, quick: true },
  v12: { n: 12, idle: 900, red: 8500, tau: 1.1, ring: 1000, ringAmt: .6, bank: .05, jit: .03, drive: 1.3, body: [190, 3], tone: 4400, pops: .2 },
  w16: { n: 16, idle: 900, red: 7000, tau: 1.1, ring: 800, ringAmt: .5, bank: .06, jit: .03, drive: 1.5, body: [150, 5], tone: 3800, pops: .3 },
};
// 녹음은 달리는 중 가운데쯤 rpm(빨간 선의 76%)에서 원래 높이로 들린다
for (const [k, p] of Object.entries(ENG)) Object.assign(p, { sample: k, base: p.red * .76 });
const bufs = new WeakMap(); // 소리판(AudioContext)마다 따로 만든다
function cycleBuf(a, type) {
  const m = bufs.get(a) || bufs.set(a, {}).get(a); if (m[type]) return m[type];
  const p = ENG[type], sr = a.sampleRate, cyc = Math.round(sr * 120 / R0), loops = 16, len = cyc * loops;
  const b = a.createBuffer(1, len, sr), d = b.getChannelData(0), gap = cyc / p.n, tail = Math.round(sr * p.tau * 9 / 1000);
  for (let c = 0; c < loops; c++) for (let k = 0; k < p.n; k++) {
    const left = p.order ? p.order[k] === 'L' : k % 2 === 0, amp = (left ? 1 : 1 - p.bank) * (1 + (Math.random() * 2 - 1) * p.jit);
    const ring = p.ring * (left ? 1 : 1.13) * (1 + (Math.random() - .5) * .04), at = Math.round(c * cyc + k * gap + (Math.random() - .5) * p.jit * gap * .3);
    for (let i = 0; i < tail; i++) {
      const t = i / sr, ms = t * 1000, env = Math.exp(-ms / p.tau) - Math.exp(-ms / (p.tau * .18));
      d[(at + i) % len] += amp * (env * (1 + .25 * (Math.random() * 2 - 1)) + p.ringAmt * Math.sin(2 * Math.PI * ring * t) * Math.exp(-ms / (p.tau * 1.8)));
    }
  }
  let mean = 0, peak = 0; for (const v of d) mean += v / len; for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(d[i] -= mean));
  for (let i = 0; i < len; i++) d[i] /= peak;
  return m[type] = b;
}
function whiteBuf(a) {
  const m = bufs.get(a) || bufs.set(a, {}).get(a); if (m.noise) return m.noise;
  const b = a.createBuffer(1, a.sampleRate, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return m.noise = b;
}
// 엔진 한 대의 소리 길: 배기 펄스 → 찌그러뜨림 → 차체 울림 → 밝기(lowpass) → 크기, 그리고 흡기 바람 소리
export function buildEngine(a, dest, type) {
  const p = ENG[type] || ENG.v6, g = a.createGain(), lp = a.createBiquadFilter(), e = { type, p, a, g, lp, rpm: p.idle, v: 0, t: a.currentTime, thr: .4, nodes: [] };
  g.gain.value = 0; lp.type = 'lowpass'; lp.Q.value = .8; lp.connect(g).connect(dest);
  const smp = p.sample && ready[p.sample + '_loop'];
  if (smp) {
    const src = a.createBufferSource(); src.buffer = smp; src.loop = true; src.playbackRate.value = p.idle / p.base;
    src.connect(lp); src.start(); e.src = src; e.real = true; e.nodes.push(src); return e;
  }
  const src = a.createBufferSource(), sh = a.createWaveShaper(), hp = a.createBiquadFilter(), body = a.createBiquadFilter(), curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(p.drive * x) / Math.tanh(p.drive); }
  src.buffer = cycleBuf(a, type); src.loop = true; src.playbackRate.value = p.idle / R0; sh.curve = curve;
  hp.type = 'highpass'; hp.frequency.value = 35; body.type = 'peaking'; body.frequency.value = p.body[0]; body.gain.value = p.body[1]; body.Q.value = 1.2;
  src.connect(sh).connect(hp).connect(body).connect(lp); src.start(); e.src = src; e.nodes.push(src);
  const ns = a.createBufferSource(), nf = a.createBiquadFilter(), ng = a.createGain(); // 흡기 바람
  ns.buffer = whiteBuf(a); ns.loop = true; nf.type = 'bandpass'; nf.Q.value = .9; ng.gain.value = .02;
  ns.connect(nf).connect(ng).connect(lp); ns.start(); e.nf = nf; e.ng = ng; e.nodes.push(ns);
  return e;
}
// 속도(m/s) → rpm. 기어마다 올라갔다가, 기어를 바꾸면 뚝 떨어진다
export function rpmAt(p, v) {
  let lo = 0, w = 13, g = 0; while (v > lo + w && g < 6) { lo += w; w *= 1.32; g++; }
  const f = Math.min(1, (v - lo) / w);
  return g ? p.red * (.6 + .32 * f) : p.idle + (p.red * .92 - p.idle) * f;
}
// 소리 낼 값 맞추기. rpm, thr(밟는 정도 0~1), at(언제), tc(따라가는 빠르기)
export function setEngine(e, { rpm, thr, boost = false, at = e.a.currentTime, tc = .05 }) {
  const { p, a } = e;
  if (e.real) { // 녹음은 너무 낮추면 뭉개지므로 0.45배까지만. 발을 떼면 먹먹해진다
    e.src.playbackRate.setTargetAtTime(Math.max(.45, rpm / p.base), at, tc * .55);
    e.lp.frequency.setTargetAtTime(1500 + 9000 * thr, at, tc);
    e.g.gain.setTargetAtTime((.15 + .18 * thr) * (boost ? 1.3 : 1), at, tc * 1.6);
    return;
  }
  e.src.playbackRate.setTargetAtTime(rpm / R0, at, p.quick ? tc * .55 : tc);
  e.lp.frequency.setTargetAtTime(p.tone * (.3 + .7 * thr) * (.55 + .45 * rpm / p.red), at, tc);
  e.nf.frequency.setTargetAtTime(700 + rpm * .4, at, tc);
  e.ng.gain.setTargetAtTime(.01 + .03 * thr * rpm / p.red, at, tc);
  e.g.gain.setTargetAtTime((.08 + .065 * thr) * (boost ? 1.35 : 1), at, tc * 1.6);
}
// 기어 바꿀 때·발을 뗄 때 "팡 팡" 터지는 소리
export function pops(e, at = e.a.currentTime) {
  const { a, p } = e; if (!p.pops) return;
  for (let i = 0, n = 2 + Math.floor(Math.random() * 3); i < n; i++) {
    const t = at + .04 + i * .07 + Math.random() * .05, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = whiteBuf(a); f.type = 'bandpass'; f.frequency.value = 700 + Math.random() * 1100; f.Q.value = 1.4;
    g.gain.setValueAtTime(.32 * p.pops, t); g.gain.exponentialRampToValueAtTime(.001, t + .045);
    s.connect(f).connect(g).connect(e.g); s.start(t, Math.random() * .5); s.stop(t + .06);
  }
}
function stopEngine(e, at = e.a.currentTime) {
  e.g.gain.cancelScheduledValues(at); e.g.gain.setTargetAtTime(0, at, .1);
  for (const n of e.nodes) n.stop(at + .8);
}
// 달리기 중 엔진
export function engineOn(type = 'v6') {
  const a = audio(); prepEngine(type);
  if (engine?.type === type) return;
  const old = engine; engine = buildEngine(a, out, type);
  if (old) { engine.rpm = old.rpm; engine.v = old.v; stopEngine(old); }
}
export function engineSpeed(v, boost) { // v: m/s
  const e = engine; if (!e) return;
  const t = ac.currentTime, dt = Math.max(.001, t - e.t), acc = (v - e.v) / dt; e.t = t; e.v = v;
  e.thr += ((acc > .5 || boost ? 1 : .3) - e.thr) * Math.min(1, dt * 5);
  const rpm = Math.min(e.p.red, rpmAt(e.p, v) * (boost ? 1.07 : 1));
  if (e.rpm - rpm > e.p.red * .18) pops(e);
  e.rpm = rpm; setEngine(e, { rpm, thr: e.thr, boost });
}
export function engineOff() { if (!engine) return; stopEngine(engine); engine = null; }
// 차고에서 "부웅-" 한 번 밟아 보기
let revving = null;
export function rev(type = 'v6', delay = 0, a = audio(), dest = out) {
  if (revving) { stopEngine(revving); revving = null; }
  const clip = ENG[type]?.sample && ready[ENG[type].sample + '_rev'];
  if (clip) { // 진짜 녹음한 "부아앙"
    const s = a.createBufferSource(), g = a.createGain(); s.buffer = clip; g.gain.value = .22; s.connect(g).connect(dest); s.start(a.currentTime + delay);
    const e = { a, g, nodes: [s] }; if (a === ac) revving = e; return e;
  }
  const e = buildEngine(a, dest, type), p = e.p, t0 = a.currentTime + delay, up = p.quick ? .13 : .22;
  if (a === ac) revving = e;
  setEngine(e, { rpm: p.idle, thr: .3, at: t0, tc: .02 });
  setEngine(e, { rpm: p.red * .82, thr: 1, at: t0 + .4, tc: up / 2.5 });
  setEngine(e, { rpm: p.idle * 1.05, thr: .2, at: t0 + .4 + up + .12, tc: p.quick ? .16 : .3 });
  pops(e, t0 + .4 + up + .1);
  e.g.gain.setTargetAtTime(0, t0 + 1.9, .12); for (const n of e.nodes) n.stop(t0 + 2.6);
  return e;
}

// 바람: 하늘에서 계속 들린다. v 는 빠르기(m/s)
let air = null;
export function wind(v) {
  const a = audio();
  if (!air) { const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = whiteBuf(a); s.loop = true; f.type = 'bandpass'; f.Q.value = .55; g.gain.value = 0; s.connect(f).connect(g).connect(out); s.start(); air = { s, f, g }; }
  air.g.gain.setTargetAtTime(Math.min(.42, v * .0045), a.currentTime, .15); air.f.frequency.setTargetAtTime(320 + v * 11, a.currentTime, .2);
}
export function windOff() { if (!air) return; const { s, g } = air; g.gain.setTargetAtTime(0, ac.currentTime, .12); s.stop(ac.currentTime + .8); air = null; }

export const loadClip = (name, path = `voice/${name}.mp3`) => clips[name] ??= fetch(path).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => audio().decodeAudioData(b)).then(b => ready[name] = b).catch(() => { delete clips[name]; return null; });
export function prepEngine(type) { const s = ENG[type]?.sample; if (s) for (const k of ['loop', 'rev']) loadClip(`${s}_${k}`, `sound/${s}_${k}.wav`); }
export async function say(name) { // 말이 끝날 때까지의 초를 돌려준다
  const buf = await loadClip(name); if (!buf) return 0;
  const s = audio().createBufferSource(), g = ac.createGain(); s.buffer = buf; g.gain.value = 1.5; s.connect(g).connect(out); s.start();
  return buf.duration;
}
