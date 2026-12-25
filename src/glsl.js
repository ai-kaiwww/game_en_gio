import * as THREE from 'three';

// Uniform dùng chung cho mọi shader: đổi một chỗ, cả thế giới đổi theo.
export const U = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunCol: { value: new THREE.Color() },
  uZen: { value: new THREE.Color() },
  uMid: { value: new THREE.Color() },
  uHor: { value: new THREE.Color() },
  uFogSun: { value: new THREE.Color() },
  uFog: { value: new THREE.Vector3(0.006, 0.02, 0.0006) }, // mật độ sát nước, độ giảm theo cao, mật độ đều
  uNight: { value: 0 },
  uWave: { value: new THREE.Vector4(0, 0, 0, -1000) }, // sóng sáng lan ra khi giao thư
};

export const COMMON = /* glsl */ `
uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSunCol;
uniform vec3 uZen; uniform vec3 uMid; uniform vec3 uHor; uniform vec3 uFogSun;
uniform vec3 uFog; uniform float uNight; uniform vec4 uWave;

float eHash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float eNoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(eHash(i),eHash(i+vec2(1,0)),f.x),mix(eHash(i+vec2(0,1)),eHash(i+vec2(1,1)),f.x),f.y); }
float eFbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*eNoise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }

vec3 skyBase(vec3 rd){
  float y=max(rd.y,0.);
  vec3 c=mix(uHor,uMid,smoothstep(0.,.24,y));
  c=mix(c,uZen,smoothstep(.12,.8,y));
  float s=max(dot(rd,uSunDir),0.);
  c+=uFogSun*(pow(s,5.)*.28+pow(s,40.)*.45);
  return c;
}
vec3 airCol(vec3 rd){ float s=max(dot(normalize(vec3(rd.x,max(rd.y,0.),rd.z)),uSunDir),0.); return mix(uHor,uMid,.55)*.8+uFogSun*(pow(s,6.)*.26+pow(s,40.)*.2); }
// Sương theo độ cao, ngả màu nắng khi nhìn về phía mặt trời.
vec3 applyAir(vec3 col, vec3 wp, vec3 cam){
  vec3 d=wp-cam; float L=length(d); vec3 rd=d/max(L,.001);
  float b=uFog.y, ry=abs(rd.y)<.001?.001:rd.y;
  float k=(1.-exp(clamp(-b*ry*L,-30.,30.)))/(b*ry);
  float f=1.-exp(-(uFog.x*exp(-b*max(cam.y,0.))*k+uFog.z*L));
  vec3 fc=airCol(rd);
  return mix(col,fc,clamp(f,0.,1.));
}
float waveGlow(vec3 wp){ float d=distance(wp,uWave.xyz)-uWave.w; return exp(-d*d/700.)*step(0.,uWave.w)*smoothstep(520.,60.,uWave.w); }
`;
