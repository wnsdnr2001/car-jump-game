// 도시 맵의 건물·간판·가로등·고가도로. 건물은 상자 하나에 창문·유리·불빛을 재료(셰이더)로 그린다
// 배치와 그림자는 tools/bake/terrain.py 가 assets/<맵>/city.bin 에 적어 둔다: x y z 너비 높이 깊이 종류 씨앗 해높이
import * as THREE from 'three';

const V = `attribute vec4 a; attribute vec4 b; attribute float c; varying vec3 p, w, n; flat varying vec4 q; flat varying float sy; varying vec3 sz;
#include <fog_pars_vertex>
void main(){ p=position*b.xyz; w=a.xyz+p; n=normal; q=vec4(b.w,a.w,fract(a.w*17.31+a.x*.013),b.y); sy=c; sz=b.xyz; vec4 mvPosition=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`;
const F = `varying vec3 p, w, n; flat varying vec4 q; flat varying float sy; varying vec3 sz; uniform sampler2D sky; uniform vec3 sun,sunC,amb,gain,fogC; uniform float cut,range,lit;
#include <fog_pars_fragment>
float h1(float x){ return fract(sin(x*91.345)*47453.5453); } float h2(vec2 x){ return fract(sin(dot(x,vec2(127.1,311.7)))*43758.5453); }
float pulse(float x,float d,float f){ float a=x-f*.5,b=x+f*.5; return ((floor(b)*d+min(fract(b),d))-(floor(a)*d+min(fract(a),d)))/f; } // 멀어져도 자글거리지 않는 줄무늬
vec3 skyAt(vec3 r){ vec3 s=textureLod(sky,vec2(atan(r.z,r.x)*.15915494+.5,acos(clamp(r.y,0.,1.))*.31830989/cut),0.).rgb*range; float l=dot(s,vec3(.2126,.7152,.0722)); return max(vec3(0.),mix(vec3(l),s,gain.y))*gain.x; }
void main(){ vec3 N=normalize(n), v=normalize(w-cameraPosition); float kind=q.x, s=q.y, s2=q.z, y=p.y, sunlit=smoothstep(sy-4.,sy+7.,w.y), nl=max(dot(N,sun),0.)*sunlit;
 float ao=mix(.42,1.,smoothstep(0.,34.,w.y)); vec3 light=amb*ao+sunC*nl*.3183; vec3 c;
 if(N.y>.5){ vec2 e=min(sz.xz*.5-abs(p.xz),vec2(9.)); float edge=1.-smoothstep(.5,.75,min(e.x,e.y)); c=mix(vec3(.16,.155,.15),vec3(.34,.33,.31),edge)*(.85+.3*h1(s))*(amb*.9+sunC*max(sun.y,0.)*sunlit*.3183); }
 else {
  bool side=abs(N.x)>.5; float u=side?p.z:p.x, hw=(side?sz.z:sz.x)*.5; float bay,flo,dx,dy,refl; vec3 wall,tint=vec3(1.);
  if(kind<.5){ bay=1.5+s2*1.2; flo=3.9; dx=.93; dy=.86; refl=.42; wall=mix(vec3(.05,.055,.065),vec3(.42,.42,.42),step(.6,s)); tint=s<.3?vec3(.62,.85,1.):s<.55?vec3(.75,1.,.97):s<.8?vec3(1.,.9,.76):vec3(.9,.95,1.); }
  else if(kind<1.5){ bay=2.7+s2*1.1; flo=3.3; dx=.46+.16*s; dy=.54; refl=.1; wall=s<.22?vec3(.36,.17,.11):s<.42?vec3(.52,.42,.31):s<.62?vec3(.62,.58,.51):s<.8?vec3(.3,.28,.27):vec3(.48,.3,.2); }
  else if(kind<2.5){ bay=6.+s2*4.; flo=3.6; dx=.96; dy=.5; refl=.22; wall=s<.4?vec3(.64,.63,.6):s<.7?vec3(.28,.31,.35):vec3(.5,.43,.35); }
  else { bay=1.; flo=1.; dx=0.; dy=0.; refl=0.; wall=vec3(.3,.3,.31); }
  bay=2.*hw/max(1.,floor(2.*hw/bay+.5)); vec2 g=vec2((u+hw)/bay+(1.-dx)*-.5,y/flo-(1.-dy)*.55), f=max(fwidth(vec2(u/bay,y/flo)),vec2(.001)); float win=pulse(g.x,dx,f.x)*pulse(g.y,dy,f.y); if(kind>2.5) win=0.;
  float far=smoothstep(.3,1.1,max(f.x,f.y)), top=step(q.w-1.4,y); win*=1.-top; vec2 id=floor(g); float r0=h2(id+s*97.+(side?31.:0.)+N.x*7.+N.z*3.), fl=h2(vec2(id.y,s*31.)), on=step(1.-lit*(.35+1.3*fl),r0); on=mix(on,lit,far);
  vec3 room=mix(vec3(1.,.66,.32),vec3(.86,.93,1.),step(.78,h1(r0*7.+s)))*(.5+1.3*h1(r0*3.7)); room=mix(room,vec3(1.,.74,.45)*1.1,far); float depth=fract(g.y)/max(dy,.01); room*=mix(mix(.55,1.15,depth),.9,far);
  vec2 jit=(vec2(h2(id+3.),h2(id+9.))-.5)*.045*(1.-far); vec3 m=normalize(N+(side?vec3(0.,jit.x,jit.y):vec3(jit.y,jit.x,0.))), r=reflect(v,m); float az=atan(r.z,r.x)*13., line=(.04+.3*h1(floor(az))*h1(floor(az*.37)+5.))*smoothstep(60.,-10.,w.y-40.);
  vec3 ref=skyAt(vec3(r.x,abs(r.y),r.z)); vec3 town=(amb*.2+vec3(1.,.6,.3)*.22*step(.82,h2(floor(vec2(az*9.,r.y*70.)))))*(1.-.4*h1(floor(az))); ref=mix(town,ref,smoothstep(line-.004,line+.004+.03*far,r.y)); ref+=sunC*pow(max(dot(r,sun),0.),260.)*3.*sunlit;
  float fr=refl+(1.-refl)*pow(1.-max(-dot(v,m),0.),5.); vec3 glass=mix(vec3(.012,.016,.02)+room*on*.85,ref*tint,clamp(fr*(1.-on*.55),0.,.96));
  float stain=.88+.24*h2(floor(vec2(u*.25,y*.09)+s*9.)); wall*=stain*(kind>.5&&kind<2.5?1.-.18*smoothstep(0.,1.,pulse(y/flo,.06,f.y)):1.); c=mix(wall*light*(1.+.25*top),glass,win);
  if(w.y<5.2&&kind<2.5){ float sh=floor((u+hw)/7.), k=h1(sh+s*53.), fu=fract((u+hw)/7.), fw=fwidth(u/7.); float door=smoothstep(.05,.05+fw+.005,fu)*smoothstep(.95,.95-fw-.005,fu); vec3 hue=k<.3?vec3(1.,.72,.38):k<.5?vec3(1.,.5,.42):k<.7?vec3(.55,.85,1.):k<.85?vec3(.75,1.,.6):vec3(1.,.88,.7); // 1층 가게
   float win1=door*smoothstep(.35,.5,w.y)*smoothstep(3.75,3.6,w.y), sign=door*smoothstep(3.95,4.05,w.y)*smoothstep(4.95,4.85,w.y); c=mix(wall*light*.8,hue*(.32+.5*h2(floor(vec2(u*1.3,w.y*1.1))+sh)),win1); c=mix(c,hue*1.35,sign*step(.25,h1(k*9.))); }
 }
 gl_FragColor=vec4(c,1.);
#include <fog_fragment>
}`;
const SIGN_V = `attribute vec4 a; attribute vec4 b; attribute vec4 t; varying vec2 vUv;
#include <fog_pars_vertex>
void main(){ float s=sin(b.z),c=cos(b.z); vec2 o=position.xy*b.xy; vec3 w=a.xyz+vec3(o.x*c,o.y,-o.x*s); vUv=mix(t.xy,t.zw,vec2(uv.x,1.-uv.y)); vec4 mvPosition=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`;
const SIGN_F = `uniform sampler2D map; varying vec2 vUv;
#include <fog_pars_fragment>
void main(){ vec3 c=texture2D(map,vUv).rgb; gl_FragColor=vec4(c*1.5,1.);
#include <fog_fragment>
}`;

// 간판 그림: 넓은 것 4장, 세로 8장. 모두 지어낸 말이다
const signs = (x, w, h) => {
  const bg = (X, Y, W, H, a, b) => { const g = x.createLinearGradient(X, Y, X + W, Y + H); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(X, Y, W, H); x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 8; x.strokeRect(X + 10, Y + 10, W - 20, H - 20); };
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
  [['쾅!!', '💥', '#ff2d2d', '#ff9d00'], ['부릉부릉', '🚗', '#1247ff', '#19d3ff'], ['슈우웅', '🚀', '#5a14ff', '#ff3fb4'], ['훨훨', '☁️', '#0a9d7b', '#7be04b']].forEach(([t, e, a, b], i) => { const X = i % 2 * 512, Y = (i >> 1) * 256; bg(X, Y, 512, 256, a, b); x.font = '110px sans-serif'; x.fillText(e, X + 92, Y + 134); x.fillStyle = '#fff'; x.font = `900 ${t.length > 3 ? 78 : 108}px "Malgun Gothic",sans-serif`; x.fillText(t, X + 316, Y + 134); });
  [['피자', '🍕', '#d21f1f', '#ff8a3d'], ['장난감', '🧸', '#ff8fc8', '#d52b86'], ['세차장', '🫧', '#0b63d8', '#48c8ff'], ['꽃집', '🌷', '#14884d', '#7bd66a'], ['주스', '🍊', '#ff7a00', '#ffc531'], ['빵집', '🥐', '#9b5215', '#e7a04b'], ['우주', '🪐', '#2a116e', '#8843ff'], ['공룡', '🦖', '#0d5d52', '#25c79a']].forEach(([t, e, a, b], i) => { const X = i * 128; bg(X, 512, 128, 512, a, b); x.font = '76px sans-serif'; x.fillText(e, X + 64, 586); x.fillStyle = '#fff'; x.font = '900 84px "Malgun Gothic",sans-serif'; [...t].forEach((q, k) => x.fillText(q, X + 64, 712 + k * 102)); });
};

export function buildCity({ bin, add, group, shader, vec, canvasTex, uniforms, sky, con, ry, hillLen, chunk = 10 }) {
  const D = new Float32Array(bin), n = D.length / 9, box = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), idx = [...box.index.array].filter((_, i) => Math.floor(i / 6) !== 3); box.setIndex(idx); // 바닥 면은 안 보인다
  const mat = shader({ vertexShader: V, fragmentShader: F, uniforms: { ...uniforms, sunC: vec((sky.sunColor || [1, .93, .82]).map(v => v * (sky.sunPower || 4.5))), amb: vec(sky.ambient.map(v => v * 5.2)), lit: { value: .34 } } });
  const inst = (geo, attrs, count) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, geo.attributes[k]); for (const [k, [arr, s]] of Object.entries(attrs)) g.setAttribute(k, new THREE.InstancedBufferAttribute(arr, s)); g.instanceCount = count; return g; };
  const per = Math.ceil(n / chunk), v = new THREE.Vector3(), S = [];
  for (let q = 0; q < n; q += per) { // 앞에서 뒤로 묶어 두면 안 보이는 묶음은 건너뛴다
    const m = Math.min(per, n - q), A = new Float32Array(m * 4), B = new Float32Array(m * 4), C = new Float32Array(m), bb = new THREE.Box3();
    for (let i = 0; i < m; i++) { const [x, y, z, w, h, d, k, s, sy] = D.subarray((q + i) * 9, (q + i) * 9 + 9); A.set([x, y, z, s], i * 4); B.set([w, h, d, k], i * 4); C[i] = sy; bb.expandByPoint(v.set(x - w / 2, y, z - d / 2)).expandByPoint(v.set(x + w / 2, y + h, z + d / 2)); }
    const g = inst(box, { a: [A, 4], b: [B, 4], c: [C, 1] }, m); g.boundingBox = bb; g.boundingSphere = bb.getBoundingSphere(new THREE.Sphere()); add(g, mat);
  }
  // 간판: 대로 쪽 건물에 세로 간판, 낮은 건물 옥상에 큰 광고판
  for (let i = 0; i < n; i++) {
    const [x, y, z, w, h, d, k, s] = D.subarray(i * 9, i * 9 + 9), sd = Math.sign(x), r = (s * 173.3) % 1; if (Math.abs(Math.abs(x) - w / 2 - 48) > 1.5 || y > 0 || z < -4200) continue;
    for (let j = 0; j < 2; j++) if (((r * (7 + j * 5)) % 1) < .62 && h > 16) { const H = 9 + ((r * 31 + j * .37) % 1) * 7, c = Math.floor(((s * 97 + j * .43) % 1) * 8); S.push([x - sd * (w / 2 + 1.9), 7 + H / 2 + ((r * 53) % 1) * Math.min(14, Math.max(0, h - H - 9)), z + d * (j ? -.36 : .3), 0, H * .26, H, 0, 0, c / 8, .5, (c + 1) / 8, 1]); }
    if (h < 62 && h > 14 && r < .55) { const W = Math.min(22, w * .62), c = Math.floor((s * 41) % 1 * 4); S.push([x, h + W * .25 + 1.2, z + d * .42, 0, W, W * .5, 0, 0, c % 2 * .5, (c >> 1) * .25, c % 2 * .5 + .5, (c >> 1) * .25 + .25]); }
  }
  const t = canvasTex(1024, 1024, signs); t.flipY = false; const F32 = (a, b) => new Float32Array(S.flatMap(q => q.slice(a, b))), g = inst(new THREE.PlaneGeometry(1, 1), { a: [F32(0, 4), 4], b: [F32(4, 8), 4], t: [F32(8, 12), 4] }, S.length); add(g, shader({ side: THREE.DoubleSide, vertexShader: SIGN_V, fragmentShader: SIGN_F, uniforms: { map: { value: t } } })).frustumCulled = false;
  // 가로등
  const at = []; for (let z = 740; z > -4200; z -= 29.5) { if (Math.abs((((z + 59) % 118) + 118) % 118 - 59) > 15) at.push([-33, z], [33, z]); }
  const o = new THREE.Object3D(), many = (geo, m) => { const q = new THREE.InstancedMesh(geo, m, at.length); at.forEach(([x, z], i) => { o.position.set(x, 0, z); o.rotation.y = x < 0 ? 0 : Math.PI; o.updateMatrix(); q.setMatrixAt(i, o.matrix); }); q.frustumCulled = false; group.add(q); };
  const pole = new THREE.CylinderGeometry(.09, .15, 9, 6, 1, true).translate(0, 4.5, 0), arm = new THREE.CylinderGeometry(.06, .08, 3.2, 5, 1, true).rotateZ(-Math.PI / 2 + .12).translate(1.55, 9.1, 0), join = (a, b) => { const p = [], N = [], I = [...a.index.array, ...[...b.index.array].map(i => i + a.attributes.position.count)]; for (const q of [a, b]) { p.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); } const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); r.setIndex(I); return r; };
  many(join(pole, arm), new THREE.MeshStandardMaterial({ color: 0x3a4048, metalness: .7, roughness: .45 })); many(new THREE.BoxGeometry(1.1, .12, .36).translate(3.1, 9.2, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.4, 1.7) }));
  // 끊어진 고가도로: 굵은 기둥과 받침, 부러진 철근
  for (let z = 10; z < hillLen - 22; z += 22) { const top = ry(z) - .9; if (top < 1.5) continue; const p = add(new THREE.BoxGeometry(3, top, 2.4).translate(0, top / 2, z), con, true); p.castShadow = false; add(new THREE.BoxGeometry(10.6, 1.5, 2.8).translate(0, top - .7, z), con, true); }
  const bar = new THREE.MeshStandardMaterial({ color: 0x6b3d22, metalness: .6, roughness: .7 }), y0 = ry(0);
  for (let i = 0; i < 18; i++) { const L = .7 + Math.random() * 1.5, c = new THREE.QuadraticBezierCurve3(v.set(0, 0, 0).clone(), new THREE.Vector3(0, L * .32, -L * .5), new THREE.Vector3((Math.random() - .5) * .9, L * (.3 - Math.random() * .7), -L)), m = add(new THREE.TubeGeometry(c, 5, .028, 5), bar); m.position.set(-5.4 + i * .635, y0 - .25 - (i % 2) * .4, -2.1); }
  return { t };
}
