import * as THREE from 'three';
import { U, COMMON } from './glsl.js';

export class Water {
  constructor(scene, lite = false) {
    this.div = lite ? 3 : 2; this.every = lite ? 2 : 1; this.n = 0;
    this.rt = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType });
    this.cam = new THREE.PerspectiveCamera(); this.tm = new THREE.Matrix4();
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: { ...U, tR: { value: this.rt.texture }, uTM: { value: this.tm } },
      vertexShader: `uniform mat4 uTM; varying vec4 vP; varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vP=uTM*w; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `${COMMON} uniform sampler2D tR; varying vec4 vP; varying vec3 vW;
      vec2 wv(vec2 p){ float e=.12; float a=eNoise(p),b=eNoise(p+vec2(e,0)),c=eNoise(p+vec2(0,e)); return vec2(a-b,a-c)/e; }
      void main(){
        vec3 V=normalize(cameraPosition-vW); float D=distance(cameraPosition,vW);
        float fd=1./(1.+D*.012);
        vec2 n=wv(vW.xz*.16+uTime*vec2(.22,.13))*.55+wv(vW.xz*.55-uTime*vec2(.3,.42))*.3*fd+wv(vW.xz*1.7+uTime*.8)*.2*fd;
        vec3 N=normalize(vec3(n.x*.16,1.,n.y*.16));
        float fr=.03+.97*pow(1.-max(dot(N,V),0.),5.);
        vec2 uv=vP.xy/vP.w+N.xz*vec2(.16,.5)*(.25+.75*fd)*mix(1.,.45,V.y);
        vec3 R=reflect(-V,N); R.y=abs(R.y);
        vec3 refl=texture2D(tR,clamp(uv,.002,.998)).rgb;
        vec3 deep=mix(vec3(.012,.075,.07),vec3(.03,.16,.14),eNoise(vW.xz*.02))*(uMid*1.1+uHor*.5+uSunCol*.05);
        vec3 col=mix(deep,refl,clamp(fr*1.1+.14,0.,1.));
        col+=uSunCol*pow(max(dot(R,uSunDir),0.),260.)*3.*(1.-uNight*.86);
        col+=vec3(1.,.66,.26)*waveGlow(vW)*.16;
        gl_FragColor=vec4(applyAir(col,vW,cameraPosition),1.);
      }`,
    }));
    this.mesh.layers.set(1); scene.add(this.mesh);
  }
  resize(w, h) { this.rt.setSize(Math.max(64, Math.floor(w / this.div)), Math.max(64, Math.floor(h / this.div))); }
  render(renderer, scene, camera) { // phản chiếu phẳng qua y=0
    if (this.n++ % this.every) return; const c = this.cam, p = camera.getWorldPosition(new THREE.Vector3()), d = camera.getWorldDirection(new THREE.Vector3()), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    if (p.y < 0.1) return;
    c.position.set(p.x, -p.y, p.z); c.up.set(up.x, -up.y, up.z); c.lookAt(p.x + d.x, -p.y - d.y, p.z + d.z); c.layers.set(0);
    c.updateMatrixWorld(); c.projectionMatrix.copy(camera.projectionMatrix); if (this.every > 1) { c.projectionMatrix.elements[0] *= 0.9; c.projectionMatrix.elements[5] *= 0.9; }
    this.tm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // mặt cắt nghiêng (oblique near plane)
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.02).applyMatrix4(c.matrixWorldInverse), cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = c.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q));
    e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(null);
  }
}
