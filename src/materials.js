import * as THREE from 'three';
import { U, COMMON } from './glsl.js';

const VERT_HEAD = `attribute vec4 aInfo; attribute vec2 aUv; varying vec4 vI; varying vec2 vU; varying vec3 vWP; varying vec3 vWN;\n`;
const FRAG_HEAD = `varying vec4 vI; varying vec2 vU; varying vec3 vWP; varying vec3 vWN;\n${COMMON}
float gRough,gMetal,gAO; vec3 gEmis,gBump;
float sdBox2(vec2 p, vec2 b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }

void facade(inout vec3 col, float seed, float W, float H){
  vec3 N=normalize(vWN), T=normalize(cross(N,vec3(0.,1.,0.)));
  float style=floor(seed*3.999);
  float cw=style<1.?3.1:style<2.?4.4:style<3.?2.7:3.6;
  float ch=style<2.?3.7:3.9;
  float nx=max(1.,floor(W/cw+.5)), ny=max(1.,floor(H/ch+.5));
  vec2 cs=vec2(W/nx,H/ny), g=vU/cs, id=floor(g), f=fract(g), p=(f-.5)*cs;
  vec2 fw=fwidth(vU); float aa=max(max(fw.x,fw.y)*.8,.002);
  float detail=1.-smoothstep(.35,1.5,aa);
  vec2 sid=id+floor(seed*911.)+floor(N.xz*7.)*31.;
  float h1=eHash(sid), h2=eHash(sid+17.3), h3=eHash(sid+41.7);
  vec2 hw=cs*(style<1.?vec2(.27,.33):style<2.?vec2(.42,.34):style<3.?vec2(.3,.36):vec2(.36,.3));
  float d;
  if(style>1.5&&style<2.5){ // cửa vòm
    float r=hw.x; vec2 q=p; q.y-=hw.y-r; d=q.y>0.?length(q)-r:sdBox2(p+vec2(0.,r*.5),vec2(hw.x,hw.y-r*.5));
  } else d=sdBox2(p,hw);
  float win=1.-smoothstep(-aa,aa,d);
  float frame=(1.-smoothstep(-aa,aa,d-.17))*(1.-win);
  float bars=0.;
  if(style<1.) bars=max(1.-smoothstep(.04,.04+aa,abs(p.x)),1.-smoothstep(.035,.035+aa,abs(p.y-hw.y*.35)));
  else if(style<2.) bars=1.-smoothstep(.05,.05+aa,abs(mod(p.x+hw.x,hw.x*.6667)-hw.x*.3333)-hw.x*.3333+.05);
  else if(style<3.) bars=max(1.-smoothstep(.04,.04+aa,abs(p.x)),1.-smoothstep(.04,.04+aa,abs(p.y-hw.y+hw.x)));
  else { vec2 l=abs(fract(p/.62)-.5); bars=(1.-smoothstep(.0,.07+aa,min(abs(l.x-l.y),abs(l.x+l.y-.5)))) *step(hw.y*.25,p.y); }
  bars*=win;
  // phòng bên trong (interior mapping)
  vec3 V=normalize(vWP-cameraPosition);
  vec3 rd=vec3(dot(V,T),V.y,max(-dot(V,N),.02));
  vec3 room=vec3(cs*.5,3.6+h2*2.);
  vec3 tt=vec3((sign(rd.x)*room.x-p.x)/rd.x,(sign(rd.y)*room.y-p.y)/rd.y,room.z/rd.z);
  float t=min(tt.x,min(tt.y,tt.z)); vec3 hp=vec3(p,0.)+rd*t;
  float litP=mix(.1,.56,uNight), lit=mix(step(h1,litP),litP,smoothstep(.7,2.4,aa));
  vec3 tone=mix(vec3(1.,.55,.2),vec3(1.,.78,.45),h2); tone=mix(tone,vec3(.45,.95,.75),step(.93,h3));
  vec3 wall=t==tt.z?mix(vec3(.75,.55,.4),vec3(.4,.55,.5),h3):t==tt.y?vec3(.42,.3,.22):vec3(.62,.46,.34);
  if(t==tt.z){ // kệ, tranh, bóng người
    vec2 s=hp.xy/vec2(.75,.62); float sh=step(.45,eHash(floor(s)+sid)); wall*=mix(1.,.35+.5*eHash(floor(s)*3.+sid),sh*step(.35,h3));
    float px=(h2-.5)*cs.x*.6; float man=min(length((hp.xy-vec2(px,-.25))/vec2(.2,.23)),length((hp.xy-vec2(px,-1.15))/vec2(.38,.8)));
    wall*=mix(.12,1.,smoothstep(.9,1.05,man+step(h1*3.7,.9)*2.));
  }
  float lamp=1.3/(1.+dot(hp-vec3(0.,room.y*.8,room.z*.45),hp-vec3(0.,room.y*.8,room.z*.45))*.32);
  vec3 inside=wall*tone*lamp*lit*mix(.75,2.7,uNight)*(.55+h2*.8)+wall*.035*(uMid+uHor);
  // rèm
  float cur=smoothstep(.0,.05,abs(p.x)-hw.x*(1.-.75*h3*step(.4,h2)));
  vec3 cc=mix(vec3(.75,.25,.16),vec3(.75,.66,.45),step(.5,h3))*(.7+.3*sin(p.x*22.));
  inside=mix(inside,cc*(tone*lit*mix(.35,1.1,uNight)+.05*uMid),cur*.9);
  vec3 avgIn=tone*lit*mix(.22,1.05,uNight)*(.4+h2*.8);
  inside=mix(avgIn*.55+.03*uMid,inside,detail);
  // kính phản chiếu trời
  vec3 R=reflect(V,normalize(N+T*(h1-.5)*.05+vec3(0,(h2-.5)*.05,0)));
  float fr=.06+.94*pow(1.-max(-dot(V,N),0.),5.);
  vec3 refl=skyBase(vec3(R.x,abs(R.y)*.9+.03,R.z))*clamp(fr*1.25+.05,0.,.85);
  refl+=uSunCol*pow(max(dot(R,uSunDir),0.),380.)*2.2;
  float reveal=smoothstep(-.42,0.,d)*win; // hốc cửa đổ bóng
  float topSh=smoothstep(hw.y-.75,hw.y,p.y)*win;
  float covg=win*(1.-bars);
  float covF=mix(4.*hw.x*hw.y/(cs.x*cs.y),covg,detail);
  vec3 wood=mix(vec3(.16,.075,.045),vec3(.05,.17,.15),step(.5,fract(seed*7.)));
  col*=.86+.28*eNoise(vU*vec2(.35,.12)+seed*90.);
  col*=1.-.22*smoothstep(.35,.9,eNoise(vec2(vU.x*1.6,vU.y*.09)+seed*50.))*smoothstep(0.,1.,vU.y/H);
  float sill=(1.-smoothstep(.12,.12+aa,abs(p.y+hw.y+.18)))*(1.-smoothstep(hw.x+.25,hw.x+.25+aa,abs(p.x)));
  float drop=smoothstep(.9,0.,abs(-p.y-hw.y-.65)*1.2)*(1.-smoothstep(hw.x,hw.x+.3,abs(p.x)))*(1.-win);
  col=mix(col,col*.72,drop*detail*.6);
  col=mix(col,wood,max(frame,bars)*detail);
  col=mix(col,vec3(.62,.52,.4),sill*detail);
  float bandW=.16; float band=1.-smoothstep(bandW,bandW+aa,min(f.y,1.-f.y)*cs.y);
  col=mix(col,col*1.18+.02,band*detail*.6);
  if(style<1.){ // cánh cửa chớp mở hai bên
    vec2 q=vec2(abs(p.x)-hw.x-.42,p.y); float sd=sdBox2(q,vec2(.38,hw.y));
    float sh=1.-smoothstep(-aa,aa,sd);
    vec3 sc=mix(vec3(.05,.27,.22),mix(vec3(.38,.1,.06),vec3(.1,.22,.32),step(.66,fract(seed*13.))),step(.33,fract(seed*13.)));
    float sl=.72+.28*smoothstep(-.2,.6,sin(p.y*34.)*detail);
    col=mix(col,sc*sl,sh*detail);
  }
  col=mix(col,vec3(.015),covF);
  gRough=mix(.86,.12,covF*.5); gMetal=0.;
  gEmis=(inside*(1.-topSh*.35)*(1.-reveal*.45)+refl)*covF;
  gEmis+=avgIn*frame*.12*detail*uNight;
  gBump=(-T*sign(p.x)*step(abs(p.y),hw.y)*step(abs(hw.x-abs(p.x)),.2)+vec3(0.,1.,0.)*-sign(p.y)*step(abs(p.x),hw.x)*step(abs(hw.y-abs(p.y)),.2))*.55*detail*(1.-win);
  gBump+=vec3(0,1,0)*sill*.5*detail;
  gAO=mix(1.,.55,smoothstep(3.2,0.,H-vU.y))*mix(1.,.6,smoothstep(6.,0.,vU.y)*.8);
  col*=mix(1.,.62,smoothstep(2.2,0.,H-vU.y));
}

void surface(inout vec3 col){
  float m=floor(vI.x+.5), seed=vI.y/65535., W=vI.z/64., H=vI.w/64.;
  gRough=.85; gMetal=0.; gAO=1.; gEmis=vec3(0.); gBump=vec3(0.);
  vec3 N=normalize(vWN); vec2 fw=fwidth(vU); float aa=max(fw.x,fw.y);
  if(m==1.) facade(col,seed,W,H);
  else if(m==2.){ // ngói âm dương
    float det=1.-smoothstep(.12,.5,aa);
    float row=vU.y/.62, cx=vU.x/.46; float ri=floor(row); vec2 tid=vec2(floor(cx),ri);
    float x=fract(cx)-.5, y=fract(row);
    float hh=eHash(tid+seed*77.);
    float prof=cos(x*3.14159*1.7);
    vec3 T=normalize(cross(N,vec3(0.,1.,.001)));
    col*=.72+.5*eNoise(vU*.22+seed*31.);
    col*=mix(1.,(.78+.44*hh)*(.42+.75*clamp(prof,0.,1.))*(1.-.5*smoothstep(.16,.0,y)),det);
    col=mix(col,vec3(.16,.2,.08),.5*smoothstep(.55,.85,eNoise(vU*.5+seed*9.))*(1.-det*.4));
    gBump=T*sin(x*3.14159*1.7)*.75*det+vec3(0.,1.,0.)*(y-.5)*.12*det;
    gRough=.5; gAO=.75+.25*clamp(prof,0.,1.);
  } else if(m==3.){ // đá kè
    float det=1.-smoothstep(.15,.7,aa);
    vec2 q=vU/vec2(1.5,.72); q.x+=.5*mod(floor(q.y),2.); vec2 f=abs(fract(q)-.5);
    float jo=smoothstep(.44,.49,max(f.x+.0,f.y-.0+.01));
    col*=.75+.45*eNoise(vWP.xz*.3+vWP.y*.4)+.18*(eHash(floor(q))-.5)*det;
    col*=1.-.45*jo*det;
    if(N.y<.5){ float wet=smoothstep(2.6,.2,vWP.y); col=mix(col,vec3(.07,.11,.06),wet*.8); gRough=mix(.85,.3,wet); gAO=mix(1.,.6,wet); }
    else { gAO=.92; col=mix(col,vec3(.17,.2,.1),.45*smoothstep(.55,.8,eNoise(vWP.xz*.16))); }
  } else if(m==5.){ // đèn lồng
    float rib=.75+.25*cos(vU.x*6.2831*7.);
    float pw=mix(.35,4.2,uNight)*(.8+.2*sin(uTime*1.7+seed*60.));
    float cap=smoothstep(.0,.08,vU.y)*smoothstep(1.,.92,vU.y);
    gEmis=col*rib*pw*(.55+.45*sin(vU.y*3.14159))*cap+vec3(1.,.8,.5)*uNight*.5*cap*pow(max(sin(vU.y*3.14159),0.),4.);
    col=mix(vec3(.55,.38,.12),col,cap); gRough=.6;
  } else if(m==6.){ // phướn vải: hoa văn sóng nước
    vec2 q=vec2(vU.x/W-.5,vU.y);
    float edge=smoothstep(.36,.4,abs(q.x));
    vec2 c=vec2(q.x*W,mod(vU.y,W*1.05)-W*.525); float r=length(c)/W;
    float ring=smoothstep(.03,.0,abs(r-.3)-.025)+smoothstep(.03,.0,abs(r-.17)-.02)*step(c.y,0.);
    col=mix(col,vec3(.95,.72,.3),clamp(max(ring,edge),0.,1.)*(1.-smoothstep(.2,1.,aa)));
    gEmis=col*mix(.02,.55,uNight); gRough=.9; gAO=1.;
  } else if(m==7.){ // núi đá vôi
    float n=eFbm(vWP.xz*.02+vWP.y*.011), n2=eFbm(vec2(vWP.x+vWP.z,vWP.y*.35)*.05);
    vec3 rock=mix(vec3(.2,.21,.2),vec3(.42,.4,.35),n2), moss=mix(vec3(.05,.13,.06),vec3(.13,.2,.07),n);
    col=mix(rock,moss,smoothstep(.12,.5,N.y+n*.75-.3)); gBump=(vec3(n2,n,1.-n2)-.5)*.9; gAO=.7+.3*n2;
  } else if(m==8.){ col*=.7+.35*eNoise(vec2(vU.x*.6,vU.y*7.)); gAO=.6; gEmis=col*vec3(1.,.55,.22)*uNight*.5; }
  else { col*=.85+.3*eNoise(vWP.xz*.8+vWP.y*.7); gRough=.62; }
  gEmis+=vec3(1.,.66,.26)*waveGlow(vWP)*(m==1.?.32*(.35+col.r):m==5.?1.2:.12);
}
`;

function patch(mat, extra = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = VERT_HEAD + (extra.vHead || '') + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vI=aInfo; vU=aUv; ${extra.vert || ''} vWP=(modelMatrix*vec4(transformed,1.)).xyz; vWN=mat3(modelMatrix)*objectNormal;`);
    s.fragmentShader = FRAG_HEAD + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\n ${extra.frag || 'surface(diffuseColor.rgb);'}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMetal;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize(normal+mat3(viewMatrix)*gBump);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gEmis;')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gAO; reflectedLight.indirectSpecular*=gAO*.8;')
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb=applyAir(gl_FragColor.rgb,vWP,cameraPosition);');
  };
  mat.customProgramCacheKey = () => extra.key || 'city';
  return mat;
}

export const cityMaterial = () => patch(new THREE.MeshStandardMaterial({ vertexColors: true }));

export const leafMaterial = () => patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
  key: 'leaf',
  vert: `transformed.xz+=vec2(sin(uTime*1.3+position.x*.3+position.y*.5),cos(uTime*1.1+position.z*.3))*.11*aUv.y;`,
  vHead: 'uniform float uTime;\n',
  frag: `
    float sd=vI.y/65535.; vec2 q=vU-.5; float r=length(q);
    float lf=eNoise(vU*7.+sd*97.)*.75+eNoise(vU*15.+sd*31.)*.35;
    if(r>.5||lf<.36+r*.62) discard;
    gRough=.75; gMetal=0.; gBump=vec3(0.); gAO=vI.z/64.;
    diffuseColor.rgb*=.65+.8*lf;
    vec3 V=normalize(vWP-cameraPosition);
    gEmis=diffuseColor.rgb*uSunCol*.16*pow(max(dot(V,uSunDir),0.),3.)*gAO+diffuseColor.rgb*uNight*vec3(1.,.6,.25)*.12+vec3(1.,.66,.26)*waveGlow(vWP)*.12;`,
});

// Vật liệu cho nhân vật: có viền sáng để tách khỏi nền
export function heroMaterial(params, rim = 1) {
  const m = new THREE.MeshStandardMaterial(params);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'varying vec3 vWP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = `varying vec3 vWP;\n${COMMON}` + s.fragmentShader
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 v=normalize(vViewPosition); float f=pow(1.-clamp(abs(dot(normal,v)),0.,1.),3.);
          vec3 L=mat3(viewMatrix)*uSunDir; float side=clamp(dot(normal,L)*.6+.5,0.,1.);
          totalEmissiveRadiance+=(uSunCol*.2*side+uHor*.3+vec3(1.,.62,.3)*uNight*1.5)*f*${rim.toFixed(2)}*(diffuseColor.rgb*.7+.3);
          totalEmissiveRadiance+=diffuseColor.rgb*(uHor*.1+uNight*.2); }`)
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb=applyAir(gl_FragColor.rgb,vWP,cameraPosition);');
  };
  m.customProgramCacheKey = () => 'hero' + rim;
  return m;
}
