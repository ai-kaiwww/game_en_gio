import * as THREE from 'three';
import { U, COMMON } from './glsl.js';

const VS = `varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
export class Post {
  constructor(renderer, lite = false) { // lite: bản nhẹ cho điện thoại
    this.lite = lite;
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.q = new THREE.Mesh(g); this.q.frustumCulled = false; this.scene.add(this.q);
    const hf = { type: THREE.HalfFloatType, depthBuffer: false }; this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: lite ? 2 : 4 }); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.ao = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.ao2 = this.ao.clone(); this.ray = new THREE.WebGLRenderTarget(4, 4, hf); this.ray2 = this.ray.clone(); this.mips = Array.from({ length: 6 }, () => new THREE.WebGLRenderTarget(4, 4, hf)); this.ups = Array.from({ length: 5 }, () => new THREE.WebGLRenderTarget(4, 4, hf)); this.ldr = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    const M = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;\n' + fs, uniforms: u, depthTest: false, depthWrite: false }), t = () => ({ value: null }), v2 = () => ({ value: new THREE.Vector2() });
    const DEP = `uniform sampler2D tD; uniform vec2 uNF; float lin(float d){ return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); } float ld(vec2 p){ return lin(texture2D(tD,p).r); }\n`;
    this.mAO = M(DEP + `uniform vec2 uPx; uniform vec2 uTan;
      vec3 P(vec2 p){ return vec3((p*2.-1.)*uTan,1.)*ld(p); }
      float h(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      void main(){ float d=ld(v); if(d>420.){ gl_FragColor=vec4(1.); return; } vec3 p=P(v);
        vec3 r1=P(v+vec2(uPx.x,0.))-p,l1=p-P(v-vec2(uPx.x,0.)),u1=P(v+vec2(0.,uPx.y))-p,d1=p-P(v-vec2(0.,uPx.y));
        vec3 dx=abs(r1.z)<abs(l1.z)?r1:l1, dy=abs(u1.z)<abs(d1.z)?u1:d1; vec3 n=normalize(cross(dy,dx)); if(n.z>0.) n=-n;
        float R=mix(.7,5.,smoothstep(6.,70.,d)), rs=clamp(R/(d*uTan.y*2.),uPx.y*3.,.16), a=h(gl_FragCoord.xy)*6.2831, o=0.;
        for(int i=0;i<11;i++){ float f=(float(i)+.6)/11.; float an=a+float(i)*2.39996; vec2 q=v+vec2(cos(an)*uTan.y/uTan.x,sin(an))*rs*sqrt(f)*f*1.2; vec3 s=P(q)-p; float L=length(s); o+=max(dot(s/max(L,.001),n)-.12,0.)*smoothstep(R*1.6,R*.2,L); }
        gl_FragColor=vec4(vec3(clamp(1.-o/11.*2.6,0.,1.)),1.); }`, { tD: t(), uNF: v2(), uPx: v2(), uTan: v2() });
    this.mBlur = M(DEP + `uniform sampler2D t; uniform vec2 uPx; void main(){ float c=ld(v),s=0.,w=0.; for(int x=-2;x<2;x++) for(int y=-2;y<2;y++){ vec2 q=v+(vec2(x,y)+.5)*uPx; float k=exp(-abs(ld(q)-c)*3./(1.+c*.06)); s+=texture2D(t,q).r*k; w+=k; } gl_FragColor=vec4(vec3(s/max(w,.001)),1.); }`, { t: t(), tD: t(), uNF: v2(), uPx: v2() });
    this.mDown = M(`uniform sampler2D t; uniform vec2 uPx; uniform float uTh; vec3 g(vec2 o){ vec3 c=min(texture2D(t,v+o*uPx).rgb,vec3(24.)); if(uTh>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(uTh*.6,uTh*2.2,l)/(1.+l*.06); } return c; }
      void main(){ vec3 a=g(vec2(-1,-1))+g(vec2(1,-1))+g(vec2(-1,1))+g(vec2(1,1)); if(uTh>0.){ gl_FragColor=vec4(a*.25,1.); return; } vec3 b=g(vec2(-2,0))+g(vec2(2,0))+g(vec2(0,-2))+g(vec2(0,2)); gl_FragColor=vec4(a*.15+b*.075+g(vec2(0))*.1,1.); }`, { t: t(), uPx: v2(), uTh: { value: 0 } });
    this.mUp = M(`uniform sampler2D t,t2; uniform vec2 uPx; void main(){ vec2 h=uPx*.5,k=vec2(h.x,-h.y); vec3 c=texture2D(t,v+h).rgb+texture2D(t,v-h).rgb+texture2D(t,v+k).rgb+texture2D(t,v-k).rgb; gl_FragColor=vec4(c*.25*.86+texture2D(t2,v).rgb,1.); }`, { t: t(), t2: t(), uPx: v2() });
    this.mMask = M(`uniform sampler2D t,tD; void main(){ float s=step(.99999,texture2D(tD,v).r); gl_FragColor=vec4(min(texture2D(t,v).rgb,vec3(6.))*s,1.); }`, { t: t(), tD: t() });
    this.mRay = M(`uniform sampler2D t; uniform vec2 uS; uniform float uL; void main(){ vec2 d=(uS-v)*uL/20.; vec2 p=v+d*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); vec3 c=vec3(0.); float w=1.; for(int i=0;i<20;i++){ c+=texture2D(t,clamp(p,0.,1.)).rgb*w; p+=d; w*=.94; } gl_FragColor=vec4(c/13.,1.); }`, { t: t(), uS: v2(), uL: { value: 0.8 } });
    this.mOut = M(DEP + COMMON + `uniform sampler2D t,tB,tA,tR; uniform vec2 uPx; uniform float uSpeed,uRay,uFlash,uInk;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){
        vec2 c=v-.5; float r2=dot(c,c); vec3 col;
        float D=ld(v);
        if(uSpeed>.02){ vec2 dv=c*uSpeed*.055*smoothstep(.02,.34,r2)*smoothstep(9.,26.,D)*smoothstep(4800.,2500.,D); col=vec3(0.); float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); for(int i=0;i<7;i++) col+=texture2D(t,v-dv*(float(i)+j)/7.).rgb; col/=7.; } else col=texture2D(t,v).rgb;
        float ao=texture2D(tA,v).r; col*=mix(vec3(1.),ao*vec3(.96,1.,1.05)*.92+.08,exp(-D*.0045));
        // nét mực theo gãy khúc độ sâu
        float w=1.15; float a=ld(v+vec2(uPx.x*w,0.)),b=ld(v-vec2(uPx.x*w,0.)),e=ld(v+vec2(0.,uPx.y*w)),f=ld(v-vec2(0.,uPx.y*w));
        float ed=max(abs(a+b-2.*D),abs(e+f-2.*D))/D; float ink=smoothstep(.012,.05,ed)*exp(-D*.0065)*uInk; col*=mix(vec3(1.),vec3(.16,.13,.15),ink);
        col+=texture2D(tR,v).rgb*uRay; vec3 bl=texture2D(tB,v).rgb; col=mix(col,bl*.3,.07)+bl*.05*(1.+uNight*.6);
        col+=vec3(1.,.72,.35)*uFlash*.07;
        col*=mix(1.,.62,smoothstep(.12,.62,r2));
        col=aces(col*.95);
        float l=dot(col,vec3(.2126,.7152,.0722)); col=mix(vec3(l),col,1.13); // phân tông: tối ngả ngọc, sáng ngả hổ phách
        col+=mix(vec3(-.008,.012,.016),vec3(.018,.006,-.014),smoothstep(.1,.75,l))*(1.-abs(l*2.-1.)*.4);
        col=clamp(col,0.,1.); col=mix(col,col*col*(3.-2.*col),.22);
        col=pow(col,vec3(1./2.2)); float gr=eHash(gl_FragCoord.xy+fract(uTime)*61.); col+=(gr-.5)*.022; gl_FragColor=vec4(col,1.); }`, { ...U, t: t(), tB: t(), tA: t(), tR: t(), tD: t(), uNF: v2(), uPx: v2(), uSpeed: { value: 0 }, uRay: { value: 0 }, uFlash: { value: 0 }, uInk: { value: 0.75 } });
  }
  resize(w, h) { this.aoOne = false; this.w = w; this.h = h; this.main.setSize(w, h); const a = w >> 1, b = h >> 1; this.ao.setSize(a, b); this.ao2.setSize(a, b); this.ray.setSize(w >> 2, h >> 2); this.ray2.setSize(w >> 2, h >> 2); let x = a, y = b; this.mips.forEach((m, i) => { m.setSize(Math.max(2, x), Math.max(2, y)); if (this.ups[i]) this.ups[i].setSize(Math.max(2, x), Math.max(2, y)); x >>= 1; y >>= 1; }); }
  warm() { for (const m of [this.mMask, this.mRay]) this.pass(m, this.ray2); }
  pass(m, rt) { this.q.material = m; this.r.setRenderTarget(rt); this.r.render(this.scene, this.cam); }
  render(scene, camera, o) {
    const R = this.r; R.setRenderTarget(this.main); R.clear(); R.render(scene, camera); const D = this.main.depthTexture, C = this.main.texture, nf = [camera.near, camera.far], ty = Math.tan((camera.fov * Math.PI) / 360);
    let u; if (!this.lite) { u = this.mAO.uniforms; u.tD.value = D; u.uNF.value.fromArray(nf); u.uPx.value.set(2 / this.w, 2 / this.h); u.uTan.value.set(ty * camera.aspect, ty); this.pass(this.mAO, this.ao);
    u = this.mBlur.uniforms; u.t.value = this.ao.texture; u.tD.value = D; u.uNF.value.fromArray(nf); u.uPx.value.set(2 / this.w, 2 / this.h); this.pass(this.mBlur, this.ao2); } else if (!this.aoOne) { this.aoOne = true; R.setRenderTarget(this.ao2); R.setClearColor(0xffffff, 1); R.clear(); R.setClearColor(0x000000, 1); }
    u = this.mDown.uniforms; let src = C, sw = this.w, sh = this.h; this.mips.forEach((m, i) => { u.t.value = src; u.uPx.value.set(1 / sw, 1 / sh); u.uTh.value = i === 0 ? 0.95 : 0; this.pass(this.mDown, m); src = m.texture; sw = m.width; sh = m.height; });
    u = this.mUp.uniforms; let up = this.mips[5]; for (let i = 4; i >= 0; i--) { u.t.value = up.texture; u.t2.value = this.mips[i].texture; u.uPx.value.set(1 / up.width, 1 / up.height); this.pass(this.mUp, this.ups[i]); up = this.ups[i]; }
    const s = U.uSunDir.value.clone().multiplyScalar(1000).add(camera.position).project(camera), fd = camera.getWorldDirection(new THREE.Vector3()).dot(U.uSunDir.value), k = Math.max(0, Math.min(1, (fd - 0.15) / 0.5));
    if (k > 0) { this.mMask.uniforms.t.value = C; this.mMask.uniforms.tD.value = D; this.pass(this.mMask, this.ray); u = this.mRay.uniforms; u.t.value = this.ray.texture; u.uS.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5); u.uL.value = 0.75; this.pass(this.mRay, this.ray2); u.t.value = this.ray2.texture; u.uL.value = 0.12; this.pass(this.mRay, this.ray); }
    u = this.mOut.uniforms; u.t.value = C; u.tB.value = up.texture; u.tA.value = this.ao2.texture; u.tR.value = this.ray.texture; u.tD.value = D; u.uNF.value.fromArray(nf); u.uPx.value.set(1 / this.w, 1 / this.h); u.uRay.value = k * (0.075 - U.uNight.value * 0.025); u.uSpeed.value = o.speed; u.uFlash.value = o.flash; this.pass(this.mOut, null);
  }
}
