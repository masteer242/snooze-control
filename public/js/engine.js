// Renderer and post-processing: macro depth of field, bloom, filmic grade.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
export const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('snooze.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('snooze.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
export const touch = matchMedia('(pointer:coarse)').matches; document.body.classList.toggle('touch', touch);
export const cfg = { quality: touch ? 'low' : 'medium', vol: 0.8, mus: 0.6, sens: 1, bright: 1, invert: false, ...store.get('cfg', {}) };

// ---------- renderer
const canvas = document.getElementById('view'); let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch (e) { document.getElementById('load').innerHTML = '<p>This game needs WebGL 2, which this browser has switched off. Try an up-to-date Chrome, Edge, Firefox or Safari.</p>'; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05070d); scene.fog = new THREE.FogExp2(0x0a1122, 0.0016);
const cam = new THREE.PerspectiveCamera(52, 1, 0.25, 700);

// ---------- post: scene + macro depth of field -> bloom -> grade
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,1.,1.);}';
class ScenePass extends Pass {
  constructor() { super(); this.dof = 1; this.rt = null; this.needsSwap = true; this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, d: { value: null }, r: { value: new THREE.Vector2() }, f: { value: 9 }, k: { value: 1 }, nf: { value: new THREE.Vector2(cam.near, cam.far) } }, vertexShader: VS, fragmentShader: `varying vec2 u;uniform sampler2D t,d;uniform vec2 r,nf;uniform float f,k;
    float z(vec2 p){float q=texture2D(d,p).x*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-q*(nf.y-nf.x));}
    float coc(float e){return clamp((abs(e-f)-f*.42)/e*.95,0.,1.);}
    vec3 ok(vec3 c){return vec3(c.r>=0.&&c.r<64.?c.r:0.,c.g>=0.&&c.g<64.?c.g:0.,c.b>=0.&&c.b<64.?c.b:0.);}
    void main(){vec4 c=vec4(ok(texture2D(t,u).rgb),1.);if(k<.5){gl_FragColor=c;return;}float e=z(u),b=coc(e);vec3 s=c.rgb;float w=1.;float R=b*r.y*.0125;if(R>.6){for(int i=1;i<34;i++){float a=float(i)*2.39996,l=sqrt(float(i)/33.);vec2 p=u+vec2(cos(a),sin(a))*l*R/r;float ze=z(p),cb=coc(ze);float g=ze<e-.5?smoothstep(l*b-.12,l*b+.12,cb):1.;s+=min(ok(texture2D(t,p).rgb),vec3(7.))*g;w+=g;}}gl_FragColor=vec4(s/w,1.);}` }); this.q = new FullScreenQuad(this.m); }
  setSize(w, h) { this.rt?.dispose(); this.rt?.depthTexture?.dispose(); this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: view.Q.msaa }); this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.m.uniforms.r.value.set(w, h); }
  render(r, wb) { r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam); this.m.uniforms.t.value = this.rt.texture; this.m.uniforms.d.value = this.rt.depthTexture; this.m.uniforms.k.value = view.Q.dof ? 1 : 0; r.setRenderTarget(this.renderToScreen ? null : wb); this.q.render(r); }
}
class GradePass extends Pass {
  constructor() { super(); this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, a: { value: 1 }, s: { value: 0 }, T: { value: 0 }, x: { value: 1.95 }, fd: { value: 0 } }, vertexShader: VS, fragmentShader: `varying vec2 u;uniform sampler2D t;uniform float a,s,T,x,fd;
    vec3 aces(vec3 v){v*=.6;mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);v=A*v;v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.432951)+.238081);return clamp(B*v,0.,1.);}
    void main(){vec2 c=u-.5;vec3 k=vec3(0.);if(s>.01){for(int i=0;i<8;i++)k+=texture2D(t,.5+c*(1.-float(i)*.011*s*dot(c,c)*4.)).rgb;k/=8.;}else k=texture2D(t,u).rgb;
    k=aces(k*x);k=mix(k*12.92,1.055*pow(max(k,1e-5),vec3(1./2.4))-.055,step(.0031308,k));float l=dot(k,vec3(.3,.6,.1));k=mix(k,k*vec3(.93,.99,1.09),(1.-l)*.5);k*=1.-dot(c*vec2(min(a,1.6)*.7,1.),c*vec2(min(a,1.6)*.7,1.))*.5;
    k+=(fract(sin(dot(gl_FragCoord.xy+T*61.,vec2(12.9898,78.233)))*43758.5)-.5)*.016;gl_FragColor=vec4(k*(1.-fd),1.);}` }); this.q = new FullScreenQuad(this.m); }
  render(r, wb, rb) { this.m.uniforms.t.value = rb.texture; r.setRenderTarget(this.renderToScreen ? null : wb); this.q.render(r); }
}
const QS = { low: { pr: 1, msaa: 0, dof: false, bloom: 0.35, lampS: 1024, moonS: 0, scale: 0.85 }, medium: { pr: 1.25, msaa: 4, dof: true, bloom: 0.4, lampS: 1024, moonS: 1024, scale: 1 }, high: { pr: 2, msaa: 4, dof: true, bloom: 0.45, lampS: 2048, moonS: 2048, scale: 1 } };
export const view = { Q: QS[cfg.quality] || QS.medium, W: null };
const comp = new EffectComposer(renderer), sp = new ScenePass(), bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.4, 0.55, 1.1), grade = new GradePass(); comp.addPass(sp); comp.addPass(bloom); comp.addPass(grade);
function resize() { const w = innerWidth, h = innerHeight; cam.aspect = w / h; cam.updateProjectionMatrix(); const pr = Math.min(devicePixelRatio || 1, view.Q.pr) * view.Q.scale * dyn; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); comp.setPixelRatio(pr); comp.setSize(w, h); bloom.strength = view.Q.bloom; grade.m.uniforms.a.value = w / h; if (view.W) view.W.dust.uP.value = pr * h / 900; }
let dyn = 1;
function setQuality(q) { cfg.quality = q; const Q = view.Q = QS[q] || QS.medium, W = view.W; dyn = 1; if (W) { const s = (l, n) => { l.castShadow = n > 0; if (n && l.shadow.mapSize.x !== n) { l.shadow.mapSize.set(n, n); l.shadow.map?.dispose(); l.shadow.map = null; } }; s(W.lamp, Q.lampS); s(W.moon, Q.moonS); } resize(); }
addEventListener('resize', resize);
export const slower = () => { if (dyn > 0.55) { dyn -= 0.12; resize(); } };
export { renderer, scene, cam, sp, bloom, grade, comp, canvas, resize, setQuality };

