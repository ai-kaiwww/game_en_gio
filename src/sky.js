import * as THREE from 'three';
import { U, COMMON } from './glsl.js';

const c = (r, g, b) => new THREE.Color(r, g, b);
const dir = (azDeg, elDeg) => {
  const a = (azDeg * Math.PI) / 180, e = (elDeg * Math.PI) / 180;
  return new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
};

export const TIMES = [
  { name: 'Hoàng hôn', sun: dir(38, 13), sunCol: c(4.7, 2.15, 0.95), zen: c(0.022, 0.12, 0.2), mid: c(0.21, 0.24, 0.3), hor: c(0.86, 0.36, 0.2), fogSun: c(1.35, 0.48, 0.12), fog: [0.0026, 0.02, 0.00034], night: 0.5, env: 1.15 },
  { name: 'Bình minh', sun: dir(-62, 21), sunCol: c(5.0, 3.75, 2.45), zen: c(0.045, 0.25, 0.42), mid: c(0.2, 0.47, 0.5), hor: c(0.72, 0.68, 0.52), fogSun: c(0.75, 0.48, 0.24), fog: [0.0032, 0.022, 0.00032], night: 0.06, env: 1.0 },
  { name: 'Đêm hội đèn', sun: dir(205, 34), sunCol: c(0.95, 1.2, 1.45), zen: c(0.006, 0.016, 0.034), mid: c(0.016, 0.046, 0.074), hor: c(0.085, 0.125, 0.145), fogSun: c(0.07, 0.15, 0.15), fog: [0.0026, 0.018, 0.0004], night: 1, env: 1.5 },
];

// Mây trôi rất chậm nên không cần tính lại cho từng điểm ảnh ở từng khung: vẽ dần vào một tấm toàn cảnh, mỗi khung một dải,
// rồi hoà từ tấm trước sang tấm sau. Ảnh chỉ giữ hình khối (độ phủ, độ sáng); màu vẫn tính trực tiếp nên đổi giờ không bị trễ.
const cloudFrag = /* glsl */ `
${COMMON}
varying vec2 v; uniform float uT; uniform vec2 uSun;
float dens(vec2 p){ p=mat2(.82,.57,-.57,.82)*p+vec2(37.3,18.7); vec2 w=vec2(eFbm(p*.7+uT*.004),eFbm(p*.7+9.)); return eFbm(p+w*1.4+vec2(uT*.006,0.)); }
void main(){
  float a=(v.x-.5)*6.2831853, up=pow(v.y,1.6667), r=sqrt(max(1.-up*up,0.)); vec2 xz=vec2(cos(a),sin(a))*r;
  // mây tầng cao
  vec2 p=xz/(up+.16)*1.15;
  float d=dens(p), cov=smoothstep(.46,.78,d);
  float d2=dens(p+uSun*.16);
  float lit=clamp(.5+(d-d2)*4.5,0.,1.);
  // dãy mây tích ở chân trời
  vec2 az=normalize(xz+1e-5)*3.1+uT*.0012;
  float bank=eFbm(az+vec2(up*5.,-up*4.6))+.35*eFbm(az*3.4+vec2(up*16.,-up*14.));
  float bm=smoothstep(.0,.13,bank-.42-up*2.1);
  float bl=clamp((bank-eFbm(az+vec2(up*5.+.2,-up*4.6-.28))-.05)*2.2,0.,1.);
  gl_FragColor=vec4(cov*smoothstep(.03,.3,up),lit,bm,bl);
}`;

const skyFrag = /* glsl */ `
${COMMON}
varying vec3 vD; uniform sampler2D tA,tB; uniform float uMix;
void main(){
  vec3 rd=normalize(vD);
  vec3 col=skyBase(rd);
  float s=max(dot(rd,uSunDir),0.);
  float up=max(rd.y,0.);
  // sao
  if(uNight>.6){
    vec2 g=vec2(atan(rd.z,rd.x)*70.,rd.y*110.); vec2 id=floor(g); float h=eHash(id);
    vec2 o=vec2(eHash(id+3.1),eHash(id+7.7))*.6+.2;
    float st=smoothstep(.13,.0,length(fract(g)-o))*step(.94,h);
    col+=vec3(.8,1.,.95)*st*(.5+.5*sin(uTime*2.+h*400.))*smoothstep(.05,.4,rd.y)*1.6;
  }
  // mặt trời / mặt trăng
  float disc=smoothstep(.99935,.9996,s);
  float mdisc=smoothstep(.9992,.9994,s);
  col+=mix(uSunCol*7.*disc, vec3(1.5,1.7,1.5)*mdisc*(.75+.25*eNoise(rd.xy*160.)), step(.9,uNight));
  vec2 q=vec2(atan(rd.z,rd.x)/6.2831853+.5,pow(up,.6)); vec4 m=mix(texture2D(tA,q),texture2D(tB,q),uMix);
  // mây tầng cao
  vec3 cs=mix(uMid,uZen,.35)*.95+uHor*.12;
  vec3 cl=uHor*.75+uSunCol*.17+uFogSun*pow(s,4.)*.7;
  col=mix(col,mix(cs,cl,m.g),m.r*.85);
  // dãy mây tích ở chân trời
  vec3 bc=mix(mix(uMid,uHor,.45),uHor*1.05+uSunCol*.09+uFogSun*pow(s,3.)*.55,m.a);
  col=mix(col,bc,m.b*smoothstep(-.02,.03,rd.y)*.8);
  col=mix(airCol(rd),col,smoothstep(.0,.075,rd.y));
  gl_FragColor=vec4(col,1.);
}`;

class Clouds { // ba tấm: đang hiện, sắp hiện, đang vẽ
  constructor(renderer, lite, u) {
    this.r = renderer; this.u = u; this.w = lite ? 1536 : 3072; this.h = lite ? 384 : 768; this.n = 48; this.k = 0;
    this.rt = [0, 1, 2].map(() => { const t = new THREE.WebGLRenderTarget(this.w, this.h, { depthBuffer: false, wrapS: THREE.RepeatWrapping }); t.scissorTest = true; return t; });
    this.m = new THREE.ShaderMaterial({ uniforms: { ...U, uT: { value: 0 }, uSun: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: cloudFrag, depthTest: false, depthWrite: false });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const q = new THREE.Mesh(g, this.m); q.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(q); this.c = new THREE.Camera(); this.fill();
  }
  aim() { this.m.uniforms.uT.value = U.uTime.value; this.m.uniforms.uSun.value.set(U.uSunDir.value.x, U.uSunDir.value.z); }
  strip(t, a, b) { const x = Math.floor((this.w * a) / this.n); t.scissor.set(x, 0, Math.floor((this.w * b) / this.n) - x, this.h); this.r.setRenderTarget(t); this.r.render(this.s, this.c); this.r.setRenderTarget(null); }
  show() { this.u.tA.value = this.rt[0].texture; this.u.tB.value = this.rt[1].texture; this.u.uMix.value = this.k / this.n; }
  fill() { this.aim(); this.k = 0; for (const t of [this.rt[0], this.rt[1]]) this.strip(t, 0, this.n); this.show(); }
  tick() { if (this.k === 0) this.aim(); this.strip(this.rt[2], this.k, this.k + 1); if (++this.k === this.n) { this.rt.push(this.rt.shift()); this.k = 0; } this.show(); }
}

export class Sky {
  constructor(renderer, scene, lite = false) {
    this.renderer = renderer; this.nhip = lite ? 20 : 12;
    this.scene = scene;
    const cu = { tA: { value: null }, tB: { value: null }, uMix: { value: 0 } }, mat = new THREE.ShaderMaterial({
      uniforms: { ...U, ...cu }, side: THREE.BackSide, depthWrite: false, depthTest: true,
      vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
      fragmentShader: skyFrag,
    });
    this.dome = new THREE.Mesh(new THREE.IcosahedronGeometry(10, 4), mat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = 10; // vẽ sau cùng để tiết kiệm fill-rate
    scene.add(this.dome);

    this.envScene = new THREE.Scene();
    this.envScene.add(new THREE.Mesh(this.dome.geometry, mat));
    this.pmrem = new THREE.PMREMGenerator(renderer);

    this.light = new THREE.DirectionalLight(0xffffff, 1);
    this.light.castShadow = true;
    const S = this.light.shadow;
    S.mapSize.set(lite ? 2048 : 4096, lite ? 2048 : 4096);
    S.autoUpdate = false;
    Object.assign(S.camera, { left: -790, right: 790, top: 790, bottom: -790, near: 10, far: 2600 });
    S.bias = -0.0006; S.normalBias = 0.55; S.radius = 1.6;
    scene.add(this.light, this.light.target);

    this.index = 0; this.from = null; this.t = 1;
    this.cur = this.clone(TIMES[0]);
    this.apply(false); this.clouds = new Clouds(renderer, lite, cu); this.apply(true); this.due = true;
  }
  clone(p) {
    return { ...p, sun: p.sun.clone(), sunCol: p.sunCol.clone(), zen: p.zen.clone(), mid: p.mid.clone(), hor: p.hor.clone(), fogSun: p.fogSun.clone(), fog: [...p.fog] };
  }
  set(i, instant) {
    this.index = (i + TIMES.length) % TIMES.length;
    if (instant) { this.cur = this.clone(TIMES[this.index]); this.t = 1; this.apply(false); this.clouds.fill(); this.apply(true); this.due = true; return; }
    this.from = this.clone(this.cur); this.t = 0; this.envTick = 0;
  }
  update(dt) {
    this.clouds.tick(); if (this.due) { this.due = false; this.light.shadow.needsUpdate = true; } if (this.t >= 1) return;
    this.t = Math.min(1, this.t + dt / 2.6);
    const k = this.t * this.t * (3 - 2 * this.t), a = this.from, b = TIMES[this.index], o = this.cur;
    o.sun.copy(a.sun).lerp(b.sun, k); if (o.sun.y < 0.12) o.sun.y = 0.12; o.sun.normalize();
    for (const n of ['sunCol', 'zen', 'mid', 'hor', 'fogSun']) o[n].copy(a[n]).lerp(b[n], k);
    o.fog = a.fog.map((v, i) => v + (b.fog[i] - v) * k);
    o.night = a.night + (b.night - a.night) * k; o.env = a.env + (b.env - a.env) * k;
    this.envTick = (this.envTick || 0) + 1;
    const m = this.envTick % this.nhip; this.apply(this.t >= 1 || m === 0); if (this.t >= 1) this.due = true; else if (m === this.nhip >> 1) this.light.shadow.needsUpdate = true; // ánh sáng nền và bóng đổ vẽ lại ở hai khung khác nhau
  }
  apply(bake) {
    const o = this.cur;
    U.uSunDir.value.copy(o.sun); U.uSunCol.value.copy(o.sunCol);
    U.uZen.value.copy(o.zen); U.uMid.value.copy(o.mid); U.uHor.value.copy(o.hor);
    U.uFogSun.value.copy(o.fogSun); U.uFog.value.fromArray(o.fog); U.uNight.value = o.night;
    this.light.color.copy(o.sunCol); this.light.intensity = 1;
    this.light.position.copy(o.sun).multiplyScalar(1300);
    this.scene.environmentIntensity = o.env;
    if (bake) {
      const rt = this.pmrem.fromScene(this.envScene, 0, 0.1, 100);
      this.scene.environment = rt.texture;
      if (this.envRT) this.envRT.dispose();
      this.envRT = rt;
    }
  }
}
