// 마지막 손질: 빛 번짐, 속도감(가장자리 흐림), 영화 같은 색
import * as THREE from 'three';

const VERT = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
const BRIGHT = 'uniform sampler2D t; uniform vec2 p; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,(i==1||i==2)?1.:-1.)*p; c+=min(texture2D(t,u+o).rgb,vec3(12.)); } c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.95,1.9,l),1.); }';
const BLUR = 'uniform sampler2D t; uniform vec2 p; void main(){ gl_FragColor=vec4(texture2D(t,u).rgb*.2270+(texture2D(t,u+p*1.3846).rgb+texture2D(t,u-p*1.3846).rgb)*.3162+(texture2D(t,u+p*3.2308).rgb+texture2D(t,u-p*3.2308).rgb)*.0703,1.); }';
const FINAL = `uniform sampler2D t,b1,b2,b3; uniform float bloom,speed,expo,sat,seed,vig; uniform vec2 c;
vec3 aces(vec3 x){ const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777), b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(b*x,0.,1.); }
void main(){ vec2 d=u-c; float r=dot(d,d); vec3 x=texture2D(t,u).rgb; if(speed>.01){ float k=speed*smoothstep(.02,.42,r); for(int i=1;i<6;i++) x+=texture2D(t,u-d*k*float(i)*.028).rgb; x/=6.; }
 if(bloom>0.) x+=(texture2D(b1,u).rgb*.5+texture2D(b2,u).rgb*.35+texture2D(b3,u).rgb*.3)*bloom; x*=expo*(1.-vig*smoothstep(.1,.62,dot(u-.5,u-.5)*1.6)); x=aces(x/.6); float l=dot(x,vec3(.2126,.7152,.0722)); x=max(vec3(0.),mix(vec3(l),x,sat)); x=mix(x,smoothstep(0.,1.,x),.18);
 x=mix(x*12.92,1.055*pow(x,vec3(1./2.4))-.055,step(.0031308,x)); x+=(fract(sin(dot(gl_FragCoord.xy+seed,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor=vec4(x,1.); }`;

export function buildPost(renderer) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
  const mat = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'varying vec2 u;\n' + fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false }), t = () => ({ value: null }), p = () => ({ value: new THREE.Vector2() });
  const bright = mat(BRIGHT, { t: t(), p: p() }), blur = mat(BLUR, { t: t(), p: p() });
  const final = mat(FINAL, { t: t(), b1: t(), b2: t(), b3: t(), bloom: { value: 1 }, speed: { value: 0 }, expo: { value: .8 }, sat: { value: 1.12 }, seed: { value: 0 }, vig: { value: .35 }, c: { value: new THREE.Vector2(.5, .5) } }), f = final.uniforms;
  let main = null, levels = [], w = 0, h = 0, glow = true;
  const rt = (a, b, o) => new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
  const draw = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(scene, cam); };
  const soften = (from, to, x, y) => { blur.uniforms.t.value = from.texture; blur.uniforms.p.value.set(x, y); draw(blur, to); };
  return {
    u: f,
    resize(W, H, { msaa = 4, bloom = true } = {}) { w = W; h = H; glow = bloom; main?.dispose(); levels.flat().forEach(r => r.dispose()); main = rt(w, h, { depthBuffer: true, samples: msaa }); levels = [4, 10, 28].map(k => [rt(w / k, h / k), rt(w / k, h / k)]); },
    compile(s, c) { renderer.setRenderTarget(main); renderer.compile(s, c); renderer.setRenderTarget(null); }, // 미리 준비해 두면 처음 나올 때 멈칫하지 않는다
    render(s, c) {
      renderer.setRenderTarget(main); renderer.render(s, c); f.t.value = main.texture; f.bloom.value = glow ? 1 : 0; f.seed.value = Math.random() * 99;
      const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
      if (glow) {
        bright.uniforms.t.value = main.texture; bright.uniforms.p.value.set(1 / w, 1 / h); draw(bright, levels[0][0]); let src = levels[0][0];
        levels.forEach(([a, b], i) => { if (i) soften(src, a, 1 / a.width, 0); soften(a, b, 1 / a.width, 0); soften(b, a, 0, 1 / a.height); src = a; f['b' + (i + 1)].value = a.texture; });
      }
      draw(final, null); renderer.shadowMap.autoUpdate = auto;
    },
  };
}
