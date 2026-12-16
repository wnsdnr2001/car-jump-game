// 맵 하나를 펼친다. 땅·나무·구름의 빛은 tools/bake 에서 미리 구워 둔 그림이라 폰이 할 일이 적다
// 좌표: 길 끝 z=0, 차는 -z 로 난다. 땅 무늬와 격자는 가운데가 촘촘한 (s,t) 공간 — terrain.py 와 같은 식
import * as THREE from 'three';
import { MAPS } from './maps.js';
import { buildCity } from './city.js';
import { buildBase } from './base.js';

export const canvasTex = (w, h, draw, { repeat } = {}) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } return t;
};
// 안개: 낮을수록 짙고 높이 날면 옅어진다. 모든 재료가 함께 쓴다
const K = THREE.ShaderChunk;
K.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogW;\n#endif';
K.fog_vertex = '#ifdef USE_FOG\n vFogW = transpose(mat3(viewMatrix)) * (mvPosition.xyz - viewMatrix[3].xyz);\n#endif';
K.fog_pars_fragment = `#ifdef USE_FOG
 uniform vec3 fogColor; varying vec3 vFogW; uniform float fogDensity;
 float fogAmount(){ vec3 d=vFogW-cameraPosition; float l=length(d), k=d.y/900.; float q=abs(k)<1e-3?1.:(1.-exp(-k))/k; return 1.-exp(-fogDensity*exp(-max(cameraPosition.y,0.)/900.)*l*q); }
#endif`;
K.fog_fragment = '#ifdef USE_FOG\n gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogAmount());\n#endif';

const rnd = (a, b) => a + Math.random() * (b - a), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// 브라우저가 멀쩡한 그림도 가끔 못 풀거나 인터넷이 잠깐 끊긴다. 그때 첫 화면에서 멈추지 않게 세 번까지 다시 받는다
export async function retry(job, n = 3) { for (;;) try { return await job(); } catch (e) { if (!n--) throw e; await new Promise(r => setTimeout(r, 250)); } }
const get = (url, read) => retry(async () => { const r = await fetch(url); if (!r.ok) throw new Error(url); return read(r); }), buf = u => get(u, r => r.arrayBuffer()), json = u => get(u, r => r.json());
const img = u => get(u, async r => createImageBitmap(await r.blob(), { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
async function tex(url, { srgb = true, repeat, mips = true } = {}) {
  const t = new THREE.Texture(await img(url)); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (!mips) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } t.needsUpdate = true; t.onUpdate = () => { t.onUpdate = null; t.image.close(); }; return t; // 올리고 나면 원본은 버린다
}
let pmrem = null;
async function envTex(renderer, url, rest) { // 반사용 작은 하늘(RGBE)
  const a = new Uint8Array(await buf(url)), n = 512 * 256, px = a.subarray(a.length - n * 4), d = new Uint16Array(n * 4), H = THREE.DataUtils.toHalfFloat, one = H(1);
  for (let i = 0; i < n; i++) { if (i % 16384 === 0) await rest(); const s = 2 ** (px[i * 4 + 3] - 136), y = 255 - (i >> 9), j = (y * 512 + (i & 511)) * 4; for (let k = 0; k < 3; k++) d[j + k] = H(Math.min(6e4, px[i * 4 + k] * s)); d[j + 3] = one; }
  const t = new THREE.DataTexture(d, 512, 256, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  await rest(); pmrem ??= new THREE.PMREMGenerator(renderer); const e = pmrem.fromEquirectangular(t).texture; t.dispose(); await rest(); return e;
}

// ── 언덕 길 ──
export const HILL = { top: 40, angle: 32 * Math.PI / 180 }; HILL.arc = HILL.top / (1 - Math.cos(HILL.angle)); HILL.len = HILL.arc * Math.sin(HILL.angle);
export const roadY = z => { const d = Math.min(HILL.len, Math.max(0, HILL.len - z)); return HILL.arc - Math.sqrt(HILL.arc ** 2 - d * d); };
export const roadPitch = z => Math.asin(Math.min(1, Math.max(0, HILL.len - Math.max(0, z)) / HILL.arc));
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = sm(0, 1, x - i), v = sm(0, 1, y - j), l = THREE.MathUtils.lerp; return l(l(hash(i, j), hash(i + 1, j), u), l(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1; };
const hillY = (x, z, r = vnoise(x / 9, z / 9)) => roadY(z) - .3 - Math.max(0, Math.abs(x) - 8.2 - r * 1.6) * (.74 + r * .12);
// 격자 하나: 가로 nx칸, 세로 nz칸
export const gridGeo = (nx, nz, px, pz, py, uvf) => {
  const n = (nx + 1) * (nz + 1), p = new Float32Array(n * 3), uv = new Float32Array(n * 2), ix = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const k = j * (nx + 1) + i, x = px(i), z = pz(j); p.set([x, py(i, j, x, z), z], k * 3); uv.set(uvf(i, j, x, z), k * 2); if (i < nx && j < nz) ix.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
};

// ── 직접 쓴 재료들 ──
const SKY_V = 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.); gl_Position=p.xyww; }';
const SKY_F = `varying vec3 d; uniform sampler2D map; uniform vec3 sun,fogC,gain; uniform float cut,haze,range;
void main(){ vec3 n=normalize(d); vec2 uv=vec2(atan(n.z,n.x)*.15915494+.5, acos(clamp(n.y,-1.,1.))*.31830989/cut); vec3 c=textureLod(map,vec2(uv.x,min(uv.y,.995)),0.).rgb*range;
 float l=dot(c,vec3(.2126,.7152,.0722)); c=max(vec3(0.),mix(vec3(l),c,gain.y))*gain.x; c=mix(c,fogC,smoothstep(haze,-.005,n.y)*gain.z); float s=max(dot(n,sun),0.); c+=vec3(1.,.9,.7)*(pow(s,900.)*8.+pow(s,60.)*.35); gl_FragColor=vec4(c,1.); }`;
const GROUND_V = `varying vec2 vUv; varying vec3 w; varying vec3 vN;
#include <common>
#include <fog_pars_vertex>
#include <shadowmap_pars_vertex>
void main(){ vUv=uv; vN=normal; vec3 transformedNormal=normalMatrix*normal; vec4 worldPosition=modelMatrix*vec4(position,1.); w=worldPosition.xyz; vec4 mvPosition=viewMatrix*worldPosition; gl_Position=projectionMatrix*mvPosition;
#include <shadowmap_vertex>
#include <fog_vertex>
}`;
const GROUND_F = `varying vec2 vUv; varying vec3 w; varying vec3 vN; uniform sampler2D map,mask,detail,sky; uniform vec3 shade,tint,sun,gain,fogC; uniform float cut,range,wet,time,grit;
#ifdef CITY
uniform sampler2D ave;
#endif
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main(){ vec3 c=texture2D(map,vUv).rgb*2.; vec4 m=texture2D(mask,vUv); float d=distance(w,cameraPosition), f=smoothstep(260.,25.,d), g=smoothstep(2600.,300.,d);
 float a=texture2D(detail,w.xz*.22).r, b=texture2D(detail,w.xz*.031).b; vec3 n=abs(vN); vec2 q=n.z>n.x?w.xy:w.zy; float r=texture2D(detail,q*.06).g, r2=texture2D(detail,q*.011).g;
 float soft=mix(1.,a*2.,f*.75)*mix(1.,b*2.,g*.8)*mix(1.,texture2D(detail,w.xz*.0093).b*2.,g*.6), hard=mix(1.,r*2.,f)*mix(1.,r2*2.,g*.8); c*=mix(1.,mix(soft,hard,m.r),grit)*tint;
#ifdef CITY
 if(abs(w.x)<44.){ vec3 A=texture2D(ave,vec2(w.x/88.+.5,-w.z/118.)).rgb; c*=A*5.*mix(1.,.8+.4*b,g); vec2 lp=vec2(abs(w.x)-30.,mod(w.z-740.+14.75,29.5)-14.75); c+=A*vec3(1.,.62,.28)*2.6*exp(-dot(lp,lp)*.013)*smoothstep(1500.,200.,d); }
#endif
 float sh=getShadowMask(); c*=mix(shade,vec3(1.),sh);
 if(wet>0.){ float pd=smoothstep(.42,.58,m.b+(a-.5)*.5*(1.-f*.4)+(b-.5)*.5), gl=max(pd,m.g*.0+m.b*.35)*wet; vec3 v=normalize(w-cameraPosition); vec2 rp=sin(w.xz*vec2(1.7,2.3)+time*vec2(1.3,1.1))*.006+(vec2(a,b)-.5)*.5*(1.-pd); vec3 r=reflect(v,normalize(vec3(rp.x,1.,rp.y))); r.y=abs(r.y)+.01;
  vec3 s=textureLod(sky,vec2(atan(r.z,r.x)*.15915494+.5,acos(clamp(r.y,0.,1.))*.31830989/cut),0.).rgb*range; float l=dot(s,vec3(.2126,.7152,.0722)); s=max(vec3(0.),mix(vec3(l),s,gain.y))*gain.x; float fr=.05+.95*pow(1.-max(-v.y,0.),4.); c=mix(c*mix(1.,.5,pd),s*mix(.55,1.,sh),clamp(fr*gl*1.15+.1*pd,0.,.9)); c+=vec3(1.,.9,.75)*pow(max(dot(r,sun),0.),180.)*2.5*gl*sh; }
 gl_FragColor=vec4(c,1.);
#include <fog_fragment>
}`;
const WATER_V = `varying vec3 w;
#include <fog_pars_vertex>
void main(){ w=position; vec4 mvPosition=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`;
const WATER_F = `varying vec3 w; uniform sampler2D sky,nrm; uniform float time,big,cut,range,clear; uniform vec3 sun,deep,fogC,gain;
#include <fog_pars_fragment>
void main(){ float d=distance(w,cameraPosition); vec2 p=w.xz; vec3 a=texture2D(nrm,p*.041+vec2(time*.011,time*.019)).xyz-.5, b=texture2D(nrm,p*.113+vec2(-time*.024,time*.013)).xyz-.5, c=texture2D(nrm,p*.0061+vec2(time*.004,-time*.003)).xyz-.5;
 float k=mix(.5,.06,smoothstep(40.,1800.,d)); vec2 q=(a.xy+b.xy*.7)*k+c.xy*.16; vec3 n=normalize(vec3(-q.x,1.,-q.y)), v=normalize(w-cameraPosition), r=reflect(v,n); r.y=abs(r.y)+.01;
 vec3 s=textureLod(sky,vec2(atan(r.z,r.x)*.15915494+.5,acos(clamp(r.y,0.,1.))*.31830989/cut),0.).rgb*range; float l=dot(s,vec3(.2126,.7152,.0722)); s=max(vec3(0.),mix(vec3(l),s,gain.y))*gain.x; s=mix(s,fogC,smoothstep(.2,0.,r.y)*.6);
 float f=.03+.97*pow(1.-max(dot(-v,n),0.),5.); float foam=smoothstep(.42,.72,a.z+b.z+c.z)*big*smoothstep(900.,60.,d)*.7; vec3 col=mix(deep*(1.+c.z*1.2),s,clamp(f,0.,.92))+vec3(1.,.9,.72)*pow(max(dot(r,sun),0.),420.)*9.+foam*.7; gl_FragColor=vec4(col,mix(clear,.97,max(f,foam)));
#include <fog_fragment>
}`;
const TREE_V = `attribute vec4 a; attribute vec4 b; attribute float c; uniform float time; varying vec2 vUv; varying vec3 tone;
#include <fog_pars_vertex>
void main(){ vec3 base=a.xyz; vec3 toCam=cameraPosition-base; float el=toCam.y/length(toCam); float row=step(.36+fract(a.w*7.3)*.12,el); vec3 f=normalize(vec3(toCam.x,0.,toCam.z)); vec3 r=normalize(vec3(f.z,0.,-f.x)); vec3 u=normalize(mix(vec3(0.,1.,0.),cross(normalize(toCam),r),row));
 float sway=sin(time*1.3+a.x*.3+a.z*.2)*.012*uv.y; vec3 p=base+vec3(0.,c,0.)+r*(position.x+sway)*b.z+u*position.y*b.w; vUv=vec2(mix(b.x,b.y,uv.x),(row+1.-uv.y)*.5); float v=fract(a.w*13.7); tone=mix(vec3(.82,.9,.85),vec3(1.2,1.12,.92),v); vec4 mvPosition=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`;
const TREE_F = `uniform sampler2D map; uniform vec3 tint; varying vec2 vUv; varying vec3 tone;
#include <fog_pars_fragment>
void main(){ vec4 t=texture2D(map,vUv); vec2 g=fwidth(vUv)*vec2(2048.,1024.); float lod=max(0.,log2(max(g.x,g.y))); float al=t.a*(1.+lod*.28); al=clamp((al-.5)/max(fwidth(al),.0001)+.5,0.,1.); if(al<.05) discard; gl_FragColor=vec4(t.rgb*tone*tint*(.62+.38*smoothstep(0.,.5,fract(1.-vUv.y*2.))),al);
#include <fog_fragment>
}`;
const GRASS_V = `attribute vec4 a; uniform vec3 c; uniform float time; uniform sampler2D ground; varying vec2 vUv; varying float v; varying vec3 g;
vec2 guv(vec2 p){ float x=p.x/HX, s=x/.36; for(int i=0;i<4;i++) s-=(.36*s+.64*s*s*s-x)/(.36+1.92*s*s); return vec2(s*.5+.5,(ZN-p.y)/4600.); }
#include <fog_pars_vertex>
float ry(float z){ float d=clamp(HL-z,0.,HL); return z<0.?0.:HA-sqrt(HA*HA-d*d); }
void main(){ vec2 q=c.xz+mod(a.xy-c.xz+46.,92.)-46.; float e=abs(q.x)-6.7; float y=q.y<0.?0.:ry(q.y)-.28-max(0.,abs(q.x)-8.2)*.74; y=max(y,-.05); float on=step(0.,e+step(q.y,-1.)*FAR)*(1.-smoothstep(34.,46.,distance(q,c.xz))); float an=a.z*6.283; vec2 r=vec2(cos(an),sin(an)*.55); float s=a.w*on*(.62+.5*step(.9,fract(a.z*37.))); g=textureLod(ground,guv(q),1.).rgb*2.; float w=sin(time*2.1+q.x*.5+q.y*.35)*.13*position.y;
 vec3 p=vec3(q.x,y-.04,q.y)+vec3(r.x,0.,r.y)*position.x*s*1.7+vec3(w,position.y*s*.6,0.); vUv=vec2((uv.x+step(.5,fract(a.z*9.)))*.5,1.-uv.y); v=uv.y; vec4 mvPosition=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`;
const GRASS_F = `uniform sampler2D map; uniform vec3 tint; varying vec2 vUv; varying float v; varying vec3 g;
#include <fog_pars_fragment>
void main(){ vec4 t=texture2D(map,vUv); float al=clamp((t.a-.4)/max(fwidth(t.a),.0001)+.5,0.,1.)*smoothstep(0.,.12,v+t.g*.1); if(al<.05) discard; float l=dot(t.rgb,vec3(.3,.6,.1)); gl_FragColor=vec4(mix(g*(.55+l*2.6),t.rgb,.25)*tint*mix(.8,1.35,v),al);
#include <fog_fragment>
}`;
const SNOW_V = `attribute vec4 a; uniform vec3 c; uniform float time,px; varying float al;
void main(){ vec3 v=vec3(sin(time*.7+a.w*40.)*1.2-1.5,-3.2-a.w*2.,sin(time*.5+a.w*70.)*1.2); vec3 p=c+mod(a.xyz+v*time-c+26.,52.)-26.; vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(22.,px*(.05+.07*a.w)/-m.z); al=smoothstep(1.5,5.,-m.z)*smoothstep(27.,16.,-m.z); }`;
const SNOW_F = 'varying float al; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.5),al*.85*smoothstep(1.,.35,d)); }';
const CLOUD_V = `attribute vec4 a; attribute float k; uniform vec3 right,up; varying vec2 vUv; varying float near;
#include <fog_pars_vertex>
void main(){ vec3 p=a.xyz+right*position.x*a.w+up*position.y*a.w*.666; vUv=vec2((mod(k,2.)+clamp(uv.x,.004,.996))*.5,(floor(k/2.)+1.-clamp(uv.y,.006,.994))*.333008); vec4 mvPosition=viewMatrix*vec4(p,1.); near=smoothstep(4.,a.w*.75,-mvPosition.z); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`;
const CLOUD_F = `uniform sampler2D map; varying vec2 vUv; varying float near;
#include <fog_pars_fragment>
void main(){ vec4 t=texture2D(map,vUv); gl_FragColor=vec4(t.rgb*1.8,t.a);
#include <fog_fragment>
 float al=t.a*near; gl_FragColor=vec4(gl_FragColor.rgb*al,al); }`;

const shader = o => new THREE.ShaderMaterial({ fog: true, ...o, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...(o.lights ? THREE.UniformsUtils.clone(THREE.UniformsLib.lights) : {}), ...o.uniforms } });
const vec = a => ({ value: new THREE.Vector3(...a) });
const card = (attrs, n) => { const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv; for (const [k, [arr, s]] of Object.entries(attrs)) g.setAttribute(k, new THREE.InstancedBufferAttribute(arr, s)); g.instanceCount = n; return g; };

export function buildWorld(renderer, scene = new THREE.Scene()) {
  const sun = new THREE.DirectionalLight(0xffffff, 4.5), common = {}; sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 160 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; scene.add(sun, sun.target);
  scene.fog = new THREE.FogExp2(0xffffff, .0002);
  let map = null; const eye = new THREE.PerspectiveCamera(), time = { value: 0 }, right = { value: new THREE.Vector3(1, 0, 0) }, up = { value: new THREE.Vector3(0, 1, 0) }, env = new Map();
  const cloudMaterial = t => shader({ transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { map: { value: t }, right, up }, vertexShader: CLOUD_V, fragmentShader: CLOUD_F });
  const cloudMesh = (list, mat) => { const m = new THREE.Mesh(card({ a: [new Float32Array(list.flatMap(c => c.slice(0, 4))), 4], k: [new Float32Array(list.map(c => c[4])), 1] }, list.length), mat); m.frustumCulled = false; m.renderOrder = 3; return m; };

  const nap = () => new Promise(r => setTimeout(r, 30)); // 날면서 준비할 때 한 번에 오래 멈추지 않게 쉬어 간다
  async function load(id) { if (map?.id !== id) (await prepare(id, true)).commit(); return map; }
  // 맵 하나를 다 만들어 둔다. commit() 하면 그 맵으로 바뀌고, 안 쓸 거면 drop()
  async function prepare(id, now) {
    const cfg = MAPS[id], dir = `assets/${id}/`, c = 'assets/common/', R = { repeat: true }, D = { srgb: false, repeat: true }, shared = (k, o) => common[k] ??= tex(`${c}${k}.webp`, o);
    const [info, sky, hb, skyT, ground, mask, clouds, detail, water, road, roadN, roadR, rockD, rockN, conD, conN] = await Promise.all([
      json(dir + 'map.json'), json(dir + 'sky.json'), buf(dir + 'height.bin'), tex(dir + 'sky.webp', { mips: false }), tex(dir + 'ground.webp'), tex(dir + 'mask.webp', { srgb: false }), tex(dir + 'clouds.webp'),
      shared('detail', D), shared('water', D), shared(cfg.road + '_d', R), shared(cfg.road + '_n', D), shared(cfg.road + '_r', D), shared('rock_d', R), shared('rock_n', D), shared('concrete_d', R), shared('concrete_n', D)]);
    const earthT = cfg.earth && await tex(dir + 'earth.webp'); const [city, ave] = cfg.city ? await Promise.all([buf(dir + 'city.bin'), tex(dir + 'avenue.webp', R)]) : [];
    const [treesT, treesI, treesB, grass] = await Promise.all([cfg.trees && tex(dir + 'trees.webp'), cfg.trees && json(dir + 'trees.json'), cfg.trees && buf(dir + 'trees.bin'), cfg.grass && tex(dir + 'grass.webp')]);
    const rest = now ? () => {} : nap; if (!env.has(id)) env.set(id, await envTex(renderer, dir + 'env.hdr', rest));
    const group = new THREE.Group(), add = (geo, mat, shadow) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = !!shadow; group.add(m); return m; }, S = new THREE.Vector3(...sky.sun), fogC = { value: new THREE.Color(...cfg.fog) }, gain = vec(cfg.sky), cut = { value: sky.cut }, range = { value: sky.range };

    await rest(); // 하늘
    const dome = add(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, vertexShader: SKY_V, fragmentShader: SKY_F, uniforms: { map: { value: skyT }, sun: { value: S }, fogC, gain, cut, range, haze: { value: cfg.horizon ?? .16 } } })); dome.frustumCulled = false; dome.renderOrder = -10;

    // 땅
    const { GX, GZ, HX, ZN, ZF } = info, h = new Int16Array(hb), sx = s => HX * (.36 * s + .64 * s ** 3), tz = t => ZN - 4600 * t - (ZF + ZN - 4600) * Math.max(0, (t - .8) / .2) ** 2;
    const inv = (f, v, a, b, rise) => { for (let i = 0; i < 26; i++) { const m = (a + b) / 2; (f(m) < v) === rise ? a = m : b = m; } return (a + b) / 2; }, uvOf = (x, z) => [(inv(sx, x, -1, 1, true) + 1) / 2, inv(tz, z, 0, 1, false)];
    const groundMat = shader({ lights: true, defines: cfg.city ? { CITY: 1 } : {}, vertexShader: GROUND_V, fragmentShader: GROUND_F, uniforms: { map: { value: ground }, mask: { value: mask }, detail: { value: detail }, shade: vec(cfg.shade || [.36, .42, .56]), tint: vec(cfg.tint || [1, 1, 1]), sky: { value: skyT }, sun: { value: S }, gain, fogC, cut, range, time, wet: { value: cfg.wet || 0 }, grit: { value: cfg.grit ?? 1 }, ...(ave && { ave: { value: ave } }) } });
    const CH = 10, cz = GZ / CH; for (let q = 0; q < CH; q++) { await rest(); add(gridGeo(GX, cz, i => sx(i / GX * 2 - 1), j => tz((j + q * cz) / GZ), (i, j) => h[(j + q * cz) * (GX + 1) + i] / 16, (i, j) => [i / GX, (j + q * cz) / GZ]), groundMat, true); }
    const heightAt = (x, z) => { const [u, t] = uvOf(x, z), fx = Math.min(GX - .001, u * GX), fz = Math.min(GZ - .001, t * GZ), i = fx | 0, j = fz | 0, a = fx - i, b = fz - j, k = j * (GX + 1) + i; return ((h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + GX + 1] * (1 - a) + h[k + GX + 2] * a) * b) / 16; };
    await rest(); // 언덕과, 끊긴 자리의 바위 절벽
    if (!cfg.city) { const hz = HILL.len + 14, hx = i => { const s = i / 32 * 2 - 1; return 78 * (.35 * s + .65 * s ** 3); }; add(gridGeo(32, 48, hx, j => hz * (1 - j / 48), (i, j, x, z) => Math.max(-.6, hillY(x, z)), (i, j, x, z) => uvOf(x, z)), groundMat, true);
    const cliff = gridGeo(48, 14, i => hx(i / 1.5), () => 0, () => 0, () => [0, 0]), cp = cliff.attributes.position, cu = cliff.attributes.uv;
    for (let j = 0; j <= 14; j++) for (let i = 0; i <= 48; i++) { const k = j * 49 + i, x = cp.getX(k), y = -1 + (Math.max(-.6, hillY(x, 0)) + 1) * (1 - j / 14), o = j ? (vnoise(x / 5, y / 6) * 2.4 + vnoise(x / 1.9, y / 2.3) * .8 + 2.6 * (j / 14)) * Math.min(1, j / 2) : 0; cp.setXYZ(k, x, y, -Math.max(-1.2, o)); cu.setXY(k, x / 13, y / 13); }
    cliff.computeVertexNormals(); add(cliff, new THREE.MeshStandardMaterial({ map: rockD, normalMap: rockN, roughness: .95, side: THREE.DoubleSide, color: new THREE.Color(...(cfg.cliff || [1, 1, 1])), envMapIntensity: 1.5 }), true); }

    await rest(); // 길: 평지 → 언덕 → 끝. 두께가 있어서 끊긴 단면이 보인다
    const zs = []; for (let z = 760; z > HILL.len; z -= 20) zs.push(z); for (let i = 0; i <= 44; i++) zs.push(i < 44 ? HILL.len * (1 - i / 44) : -2.4);
    const n = zs.length - 1, ry = z => z < 0 ? HILL.top - z * Math.tan(HILL.angle) : roadY(z), len = [0]; for (let i = 1; i <= n; i++) len.push(len[i - 1] + Math.hypot(zs[i] - zs[i - 1], ry(zs[i]) - ry(zs[i - 1])));
    const strip = (x0, x1, y0, y1, u1 = .1, vs = 4) => gridGeo(1, n, i => i ? x1 : x0, j => zs[j], (i, j, x, z) => ry(z) + (i ? y1 : y0), (i, j) => [i ? u1 : 0, len[j] / vs]);
    const con = new THREE.MeshStandardMaterial({ map: conD, normalMap: conN, roughness: .9, color: 0xd8d4cc, side: THREE.DoubleSide });
    add(strip(-5.5, 5.5, .06, .06, 1, 22), new THREE.MeshStandardMaterial({ map: road, normalMap: roadN, roughnessMap: roadR, metalness: 0, color: new THREE.Color(...(cfg.roadTint || [1, 1, 1])) }), true);
    if (cfg.curb !== false) for (const a of [[-5.9, -5.5, .06, .06], [5.5, 5.9, .06, .06], [-6, -5.9, -.9, .06], [5.9, 6, .06, -.9]]) add(strip(...a), con, true);
    const slab = add(new THREE.BoxGeometry(11.8, .9, 5), con, true); slab.rotation.x = HILL.angle; slab.position.set(0, ry(0) - .45, 0);
    if (cfg.rail !== false) { // 난간: 물결 모양 철판, 기둥, 반사판
      const steel = new THREE.MeshStandardMaterial({ color: cfg.railColor ?? 0xc9ced3, metalness: cfg.railMetal ?? .85, roughness: cfg.railMetal === 0 ? .85 : .34, side: THREE.DoubleSide }), prof = [[0, .48], [.05, .52], [.05, .58], [0, .63], [0, .68], [.05, .73], [.05, .79], [0, .83]], L = prof.length;
      for (const s of [-1, 1]) { const g = gridGeo(L - 1, n, () => 0, j => zs[j], () => 0, (i, j) => [i, j]), p = g.attributes.position; for (let j = 0; j <= n; j++) prof.forEach(([a, b], i) => p.setXYZ(j * L + i, s * (6.12 - a), ry(zs[j]) + b, zs[j])); g.computeVertexNormals(); add(g, steel, true); }
      const at = []; for (let z = 756; z > 0; z -= 4) at.push(z); const o = new THREE.Object3D(), many = (g, m) => { const q = new THREE.InstancedMesh(g, m, at.length * 2); q.frustumCulled = false; group.add(q); return q; };
      const posts = many(new THREE.BoxGeometry(.1, .95, .14), steel), dots = many(new THREE.BoxGeometry(.02, .09, .09), new THREE.MeshStandardMaterial({ color: 0xff8a1e, emissive: 0xff6a00, emissiveIntensity: .7 }));
      at.forEach((z, i) => [-1, 1].forEach((s, k) => { o.position.set(s * 6.2, ry(z) + .38, z); o.updateMatrix(); posts.setMatrixAt(i * 2 + k, o.matrix); o.position.set(s * 6.06, ry(z + 2) + .655, z + 2); o.updateMatrix(); dots.setMatrixAt(i * 2 + k, o.matrix); }));
    }
    await rest(); const town = city && buildCity({ bin: city, add, group, shader, vec, canvasTex, sky, con, ry, hillLen: HILL.len, uniforms: { sky: { value: skyT }, sun: { value: S }, gain, fogC, cut, range } });
    // 물
    const zw = cfg.sea ? 40 : ZN; if (info.water > -50) add(new THREE.PlaneGeometry(HX * 2, zw + ZF).rotateX(-Math.PI / 2).translate(0, info.water, (zw - ZF) / 2), shader({ transparent: true, vertexShader: WATER_V, fragmentShader: WATER_F, uniforms: { sky: { value: skyT }, nrm: { value: water }, time, sun: { value: S }, deep: vec(cfg.water || [.012, .075, .085]), fogC, gain, cut, range, big: { value: cfg.sea ? 1 : 0 }, clear: { value: cfg.clear ?? .84 } } })).renderOrder = 1;

    await rest(); // 나무: 늘 카메라를 보는 그림. 낮게 보면 옆모습, 높이 날면 위에서 본 모습
    if (treesB) {
      const T = new Float32Array(treesB), cnt = T.length / 5, kinds = info.kinds.map(k => treesI[k.id]), mat = shader({ alphaToCoverage: true, vertexShader: TREE_V, fragmentShader: TREE_F, uniforms: { map: { value: treesT }, time, tint: vec(cfg.treeTint || [1, 1, 1]) } });
      const order = [...Array(cnt).keys()].sort((p, q) => T[q * 5 + 2] - T[p * 5 + 2]), per = Math.ceil(cnt / 8);
      for (let g = 0; g < cnt; g += per) {
        await rest(); const ids = order.slice(g, g + per), A = new Float32Array(ids.length * 4), B = new Float32Array(ids.length * 4), C = new Float32Array(ids.length), box = new THREE.Box3(), v = new THREE.Vector3();
        ids.forEach((id, i) => { const [x, y, z, k, s] = T.subarray(id * 5, id * 5 + 5), q = kinds[k]; A.set([x, y, z, (id * .6180339) % 1], i * 4); B.set([q.u[0], q.u[1], q.w * s, q.size * s], i * 4); C[i] = (q.cy - q.h * (q.w < 8 && q.h > 8 ? .16 : .03)) * s; box.expandByPoint(v.set(x, y, z)); });
        const geo = card({ a: [A, 4], b: [B, 4], c: [C, 1] }, ids.length); box.expandByScalar(30); geo.boundingBox = box; geo.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); add(geo, mat);
      }
    }
    await rest(); // 길가의 풀: 카메라를 따라다니며 되풀이되는 풀밭
    let grassU = null;
    if (grass) {
      const cnt = 9000, A = new Float32Array(cnt * 4); for (let i = 0; i < cnt; i++) A.set([rnd(-46, 46), rnd(-46, 46), Math.random(), rnd(.75, 1.5)], i * 4); grassU = { value: new THREE.Vector3() };
      const geo = card({ a: [A, 4] }, cnt); geo.setAttribute('position', geo.attributes.position.clone().applyMatrix4(new THREE.Matrix4().makeTranslation(0, .5, 0)));
      add(geo, shader({ alphaToCoverage: true, side: THREE.DoubleSide, defines: { HL: HILL.len.toFixed(4), HA: HILL.arc.toFixed(4), HX: HX.toFixed(1), ZN: ZN.toFixed(1), FAR: cfg.sea ? '-999.' : cfg.surface === 'mud' ? '-34.' : '99.' }, vertexShader: GRASS_V, fragmentShader: GRASS_F, uniforms: { map: { value: grass }, time, ground: { value: ground }, c: grassU, tint: vec(cfg.grassTint || [1, 1, 1]) } })).frustumCulled = false;
    }
    let snowU = null, earth = null;
    if (cfg.snowfall) { const cnt = cfg.snowfall, A = new Float32Array(cnt * 4).map(() => Math.random()); for (let i = 0; i < cnt; i++) for (let k = 0; k < 3; k++) A[i * 4 + k] *= 52; const g = new THREE.BufferGeometry(); g.setAttribute('a', new THREE.BufferAttribute(A, 4)); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cnt * 3), 3)); snowU = { value: new THREE.Vector3() };
      const p = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: SNOW_V, fragmentShader: SNOW_F, uniforms: { time, c: snowU, px: { value: innerHeight * renderer.getPixelRatio() } } })); p.frustumCulled = false; p.renderOrder = 4; group.add(p); } // 눈송이: 카메라 둘레에서 되풀이된다
    if (earthT) { const s = cfg.earth[2]; earth = add(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: earthT, color: new THREE.Color(1.25, 1.25, 1.25), premultipliedAlpha: true, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false, fog: false })); earth.renderOrder = -9; earth.frustumCulled = false; earth.material.onBeforeCompile = q => { q.vertexShader = q.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition=viewMatrix*vec4(cameraPosition,1.)+mat4(mat3(viewMatrix))*vec4((modelMatrix*vec4(transformed,1.)).xyz,0.); gl_Position=projectionMatrix*mvPosition;'); }; const [a, e] = cfg.earth; earth.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).multiplyScalar(100); earth.lookAt(0, 0, 0); }
    const base = cfg.base && buildBase({ add, group, heightAt, canvasTex });
    // 구름: 높은 곳에 띄엄띄엄. 먼 것부터 그린다
    const cl = []; for (let i = 0; i < cfg.clouds; i++) { const far = Math.random() < .45; cl.push([(Math.random() < .5 ? -1 : 1) * (far ? rnd(330, 1500) : rnd(50, 330)), far ? rnd(260, 620) : rnd(90, 330), 300 - i / cfg.clouds * 5600, far ? rnd(190, 420) : rnd(70, 170), Math.floor(Math.random() * 5)]); } cl.sort((a, b) => a[2] - b[2]);
    const cloudMat = cloudMaterial(clouds); group.add(cloudMesh(cl, cloudMat));
    const m = { id, cfg, info, sky, S, heightAt, grassU, snowU, cloudMat, group, own: [earthT, base?.t, skyT, ground, mask, clouds, treesT, grass, ave, town?.t].filter(Boolean), water: info.water }, wipe = m => { scene.remove(m.group); m.group.traverse(o => { o.geometry?.dispose(); for (const q of [].concat(o.material || [])) q.dispose(); if (o.isInstancedMesh) o.dispose(); }); for (const t of m.own) t.dispose(); };
    if (!now) { for (const t of m.own) { renderer.initTexture(t); await rest(); } await renderer.compileAsync(group, eye, scene); } // 그림과 재료도 미리 올려 둔다
    return {
      drop: () => wipe(m),
      commit() {
        const old = map; scene.add(group); map = m; if (old) wipe(old);
        scene.environment = env.get(id); scene.environmentIntensity = cfg.env ?? 1; scene.fog.color.copy(fogC.value); scene.fog.density = cfg.haze; sun.color.setRGB(...(sky.sunColor || [1, .93, .82])); sun.intensity = sky.sunPower || 4.5; return m;
      },
    };
  }

  const e = new THREE.Vector3(), q = 32 / 1024;
  return {
    scene, sun, load, prepare, cloudMesh, get map() { return map; }, time,
    update(camera, at, dt) { // 그림자는 차 둘레만 따라다닌다
      if (!map) return; time.value += dt; camera.updateMatrixWorld(); right.value.setFromMatrixColumn(camera.matrixWorld, 0); up.value.setFromMatrixColumn(camera.matrixWorld, 1);
      sun.target.position.set(Math.round(at.x / q) * q, at.y, Math.round(at.z / q) * q); sun.position.copy(sun.target.position).addScaledVector(map.S, 80);
      if (map.snowU) map.snowU.value.copy(camera.position);
      if (map.grassU) map.grassU.value.copy(camera.position).add(e.setFromMatrixColumn(camera.matrixWorld, 2).multiplyScalar(-26).setY(0));
    },
  };
}
