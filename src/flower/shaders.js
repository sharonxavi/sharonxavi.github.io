// The engraving. Every surface is drawn as white-line engraving: a dark plate where light is made of lines.
// Line spacing is chosen per pixel, so lines split into finer ones as the camera moves in.

const NOISE = /* glsl */ `
float h21(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }`;

const HATCH = /* glsl */ `
// c: smooth coordinate, duty: share of the plate that is line, sp: line spacing in pixels
float hatch(float c, float duty, float sp){
  float w = length(vec2(dFdx(c),dFdy(c)))+1e-7;
  float lod = log2(1./(sp*w)); float f0=floor(lod), k=lod-f0; float F=exp2(f0)*2.;
  float x=c*F, xi=floor(x+.5), d=abs(x-xi), odd=abs(mod(xi,2.));
  float hw = duty/(1.+k)*mix(1.,k,odd); float wx=w*F;
  return clamp((hw-d)/wx+.5,0.,1.)*min(1.,2.*hw/wx);
}
float line(float d, float px){ float w=fwidth(d)+1e-7; return clamp((px*.5*w-abs(d))/w+.5,0.,1.); }`;

export const COMMON_UNIFORMS = /* glsl */ `
uniform float uTime, uSp, uFill, uFlood, uSignal;
uniform vec3 uL, uEdge, cLineA, cLitA, cHotA, cFillA, cLineB, cLitB, cHotB, cFillB;
// Two colour sets can share the screen. uEdge: boundary from the top, dome height, canvas size. Below it, set B prints.
float below(vec2 f, vec2 size){ float x=f.x/size.x*2.-1.; return step(uEdge.x+uEdge.y*(1.-sqrt(max(0.,1.-x*x))),size.y-f.y); }
uniform vec2 uSize;
#define PICK float bl=below(gl_FragCoord.xy,uSize); vec3 cLine=mix(cLineA,cLineB,bl), cLit=mix(cLitA,cLitB,bl), cHot=mix(cHotA,cHotB,bl), cFill=mix(cFillA,cFillB,bl);`;

/** Petals, sepals and leaves share one shader. iA: kind, open, seed, fade. iB: length, half width, hue, vein heat. iC: bend start, bend end, ruffle, eye radius. */
export const bladeVert = /* glsl */ `
attribute vec4 m0, m1, m2, m3, iA, iB, iC;
uniform float uTime, uWind;
varying vec2 vP, vQ; varying vec3 vN, vE; varying vec4 vA, vB; varying float vEye;
float sinc(float x){ return abs(x)<.02 ? 1.-x*x/6. : sin(x)/x; }
float petalW(float u){
  float a = mix(.13,1.,pow(clamp(u/.66,0.,1.),.92));
  float t = clamp((u-.66)/.34,0.,1.);
  return u<.66 ? a : sqrt(max(0.,1.-pow(t,2.5)));
}
float leafW(float u){
  float b = pow(max(0.,sin(3.14159*pow(clamp(u,0.,1.),.62))),1.15);
  float lobe = .26*exp(-pow((u-.36)/.09,2.));
  float saw = 1.-fract(u*11.); float teeth = .13*saw*smoothstep(.12,.3,u)*(1.-u*.6);
  return b*(1.+teeth)+lobe*b;
}
float sepalW(float u){ return pow(max(0.,1.-u),.75)*mix(.75,1.,smoothstep(0.,.3,u)); }
vec3 blade(vec2 q){
  float u=q.x, v=q.y, kind=iA.x, o=iA.y, sd=iA.z, L=iB.x, W=iB.y;
  float w = kind<.5 ? petalW(u) : (kind<1.5 ? leafW(u) : sepalW(u));
  float X = v*w*W;
  float p0, p1, kap, tw=0.;
  if(kind<.5){ p0=mix(.62,iC.x,o); p1=mix(-.60,iC.y,o); }
  else { p0=iC.x; p1=iC.y; }
  float d=p1-p0, h=d*u*.5, s=sinc(h);
  float r=L*u*sin(p0+h)*s, y=L*u*cos(p0+h)*s, ph=p0+d*u;
  vec3 n0=vec3(0.,sin(ph),-cos(ph));
  vec3 P;
  if(kind<.5){
    float un=smoothstep(0.,.72,o);
    float rc=max(abs(r),.055*L);
    kap=mix(1./rc,.38/L,un);
    float ang=clamp(X*kap,-2.7,2.7); float X2=ang/kap;
    float rr=r+(v*.5+.5)*.055*L*(1.-un);
    P=vec3(sin(ang)/kap,y,rr-(1.-cos(ang))/kap);
    tw=(1.-un)*(u*1.9+.2);
    float a=o*iC.z*smoothstep(.22,1.,u)*(.3+.7*v*v);
    float f=X2/W;
    P+=n0*L*a*.12*(sin(f*6.5+sd*6.28+u*3.)*.6+sin(f*12.+sd*19.-u*7.)*.32+sin(f*23.+u*17.+sd*41.)*.14);
    P+=n0*L*o*(v*v*.05+v*.075*smoothstep(.1,.6,u));
    P+=n0*L*o*u*.016*sin(uTime*.9+sd*9.+u*2.)*(1.+uWind*3.);
  } else if(kind<1.5){
    P=vec3(X,y,r)+n0*(abs(v)*w*W*.42 + L*.055*u*sin(u*7.5+sd*7.+uTime*.5) + L*.03*v*sin(u*10.+sd*3.));
    P.x+=L*.09*sin(u*3.2+sd*8.)*u;
    P+=n0*L*u*u*.03*sin(uTime*.8+sd*11.)*(1.+uWind*4.);
  } else {
    kap=1./max(abs(r)+.05*L,.05*L)*.6; float ang=clamp(X*kap,-1.6,1.6);
    P=vec3(sin(ang)/kap,y,r-(1.-cos(ang))/kap);
  }
  float c=cos(tw), si=sin(tw); P.xz=mat2(c,-si,si,c)*P.xz;
  return P;
}
void main(){
  vec2 q=position.xy; const float e=.008;
  vec3 p=blade(q), pu=blade(q+vec2(e,0.)), pv=blade(q+vec2(0.,e*2.));
  mat4 M=mat4(m0,m1,m2,m3);
  vec3 n=cross(pu-p,pv-p);
  vN=normalMatrix*mat3(M)*normalize(n+vec3(0.,1e-9,0.));
  vec4 mv=viewMatrix*M*vec4(p,1.);
  float w = iA.x<.5 ? petalW(q.x) : (iA.x<1.5 ? leafW(q.x) : sepalW(q.x));
  vP=vec2(q.y*w*iB.y/iB.x,q.x); vQ=q; vE=mv.xyz; vA=iA; vB=iB; vEye=iC.w;
  gl_Position=projectionMatrix*mv;
}`;

export const bladeFrag = /* glsl */ `
precision highp float;
${COMMON_UNIFORMS}
uniform sampler2D uVein;
varying vec2 vP, vQ; varying vec3 vN, vE; varying vec4 vA, vB; varying float vEye;
${NOISE}${HATCH}
void main(){
  PICK
  float kind=vA.x, sd=vA.z, u=vQ.x, v=vQ.y; if(vA.w<.004) discard;
  vec3 n=normalize(vN), e=normalize(-vE); if(dot(n,e)<0.) n=-n;
  float nl=dot(n,uL), tone=clamp(.5+.5*nl,0.,1.); tone=tone*tone*1.05;
  float fr=1.-clamp(dot(n,e),0.,1.);
  float grain=vn(vP*vec2(90.,70.)+sd*31.), big=vn(vP*7.+sd*13.);
  float veinS=0., halo=0., eye=0., c, c2, main_=0.;
  if(kind<.5){
    vec4 tx=texture2D(uVein,vec2(vP.x*.92+.5,u*.98+.01)); veinS=tx.r; halo=tx.g; main_=tx.b;
    c=vP.x/(vP.y+.2)*(1.+.12*vP.y)+(big-.5)*.045+ (grain-.5)*.004;
    c2=vP.y+vP.x*vP.x*.35+(big-.5)*.05;
    float st=halo*.16+ .05*vn(vec2(c*26.,sd*9.));
    eye=1.-smoothstep(vEye-.03,vEye+.05,u-st);
    tone*=mix(1.,.62,smoothstep(.55,.0,u)*(1.-eye));
  } else {
    float ax=abs(vP.x); c=(vP.y-ax*.62)+(big-.5)*.03; c2=vP.x*2.+(big-.5)*.04;
    float mid=line(vP.x,2.4); float lat=1.-smoothstep(0.,.055,abs(fract((vP.y-ax*.62)*7.)-.5));
    veinS=max(mid,lat*.75*smoothstep(1.,.6,abs(v))); main_=mid; halo=lat*.4;
    if(kind>1.5){ c=vP.x*3.+(big-.5)*.02; veinS=0.; halo=0.; }
  }
  float sp=uSp;
  float rim=min(1.-abs(v),(1.-u)*1.6); float sep=mix(.18,1.,smoothstep(.01,.13,rim));
  float duty=mix(.02,.56,tone)*(.45+1.05*grain)*sep;
  float a=hatch(c,duty,sp);
  float cross_=hatch(c2,clamp((tone-.66)*.8,0.,.3)*(.4+1.*grain)*sep,sp*1.3);
  float edge=max(line(1.-abs(v),2.6), line(1.-u,2.2));
  float ink=max(max(a,cross_*.6),edge*.9);
  ink=max(ink,veinS*(kind<.5?.55:.8));
  float hue=clamp(vB.z,0.,1.);
  vec3 lineC=mix(cLine*.92,cLit,smoothstep(.55,1.15,tone+.2*fr));
  lineC=mix(lineC,cHot,hue);
  float heat=vB.w;
  float run=pow(.5+.5*sin(u*9.-uTime*2.2*uSignal+sd*6.28+main_*2.),10.);
  float hot=clamp(veinS*heat*(1.15-u*.75)+veinS*run*heat*.9+eye,0.,1.);
  if(kind>.5) hot=clamp(veinS*heat*(.5+.6*run),0.,1.);
  vec3 col=mix(lineC,cHot*(1.+.35*run*veinS),hot);
  vec3 body=cFill+cLine*(.02+.07*tone*sep)*uFill;
  body=mix(body,cFill+cHot*.30,eye*.85); body+=cHot*halo*heat*.16*(1.-u*.7);
  float A=mix(uFill,1.,ink);
  vec3 rgb=mix(body*uFill,col,ink);
  if(uFlood>0.001 && kind<.5){
    float edgeN=vn(vec2(c*38.,u*6.+sd*5.))*.16+halo*.22;
    float f=1.-smoothstep(uFlood*1.35-.05,uFlood*1.35,u-edgeN+.12);
    rgb=mix(rgb,vec3(.953,.180,.208),f); A=mix(A,1.,f);
  }
  gl_FragColor=vec4(rgb*vA.w,A*vA.w);
}`;

/** Stems. aC centre, aN direction, aS (along 0..1, angle, radius, seed), aG growth window. */
export const stemVert = /* glsl */ `
attribute vec3 aC, aN; attribute vec4 aS; attribute vec2 aG;
uniform float uGrow, uTime, uThick;
varying vec3 vN, vE; varying vec4 vS; varying float vG;
void main(){
  float g=clamp((uGrow-aG.x)/max(aG.y-aG.x,1e-4),0.,1.);
  vG=g-aS.x; float r=aS.z*uThick*smoothstep(-.001,.07,vG);
  vec3 p=aC+aN*r; p.x+=.006*sin(uTime*.7+aC.y*4.)*aS.x;
  vN=normalMatrix*aN; vec4 mv=modelViewMatrix*vec4(p,1.); vE=mv.xyz; vS=aS; gl_Position=projectionMatrix*mv;
}`;
export const stemFrag = /* glsl */ `
precision highp float;
${COMMON_UNIFORMS}
varying vec3 vN, vE; varying vec4 vS; varying float vG;
${NOISE}${HATCH}
void main(){
  if(vG<0.) discard; PICK
  vec3 n=normalize(vN), e=normalize(-vE); float f=clamp(dot(n,e),0.,1.);
  float tone=pow(.5+.5*dot(n,uL),1.6), g=vn(vec2(vS.x*220.,vS.y*4.)+vS.w);
  float a=hatch(vS.y*.5+(g-.5)*.05+vS.x*.6,mix(.12,.6,tone)*(.7+.6*g),uSp);
  float run=pow(.5+.5*sin(vS.x*26.-uTime*3.*uSignal+vS.w*6.),14.);
  float core=smoothstep(.62,1.,f+ (g-.5)*.22);
  vec3 col=mix(cLine,cHot,clamp(core*.95+.25,0.,1.))*(1.+run*.5);
  float edge=smoothstep(.34,.1,f);
  float ink=max(max(a,core*.85),edge*.9); col=mix(col,cLine,edge*.8);
  gl_FragColor=vec4(mix((cFill+cHot*.12)*uFill,col,ink),mix(uFill,1.,ink));
}`;

/** Anthers, stigma, seeds and pollen: small hatched solids. */
export const dotVert = /* glsl */ `
attribute vec4 m0, m1, m2, m3; attribute vec2 iD; varying vec3 vN, vE, vO; varying vec2 vD;
void main(){ mat4 M=mat4(m0,m1,m2,m3); vO=position; vN=normalMatrix*mat3(M)*normal; vec4 mv=viewMatrix*M*vec4(position,1.); vE=mv.xyz; vD=iD; gl_Position=projectionMatrix*mv; }`;
export const dotFrag = /* glsl */ `
precision highp float;
${COMMON_UNIFORMS}
varying vec3 vN, vE, vO; varying vec2 vD;
${NOISE}${HATCH}
void main(){
  PICK vec3 n=normalize(vN), e=normalize(-vE); float f=clamp(dot(n,e),0.,1.); float tone=.5+.5*dot(n,uL);
  float a=hatch(vO.y*1.3+vO.x*.4,mix(.15,.75,tone*tone),uSp*.8);
  vec3 col=mix(cLit,cHot,vD.x); float ink=max(a,smoothstep(.42,.2,f));
  gl_FragColor=vec4(mix(cFill+col*.18,col*(1.+vD.y*.5),ink),1.);
}`;

export const fsVert = /* glsl */ `varying vec2 vT; void main(){ vT=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
export const brightFrag = /* glsl */ `precision highp float; varying vec2 vT; uniform sampler2D tex; uniform vec2 px;
void main(){ vec3 s=vec3(0.); for(int x=-1;x<=1;x+=2) for(int y=-1;y<=1;y+=2) s+=texture2D(tex,vT+vec2(x,y)*px).rgb; s*=.25;
  float m=max(s.r,max(s.g,s.b)); float warm=clamp(s.r-s.b*.45,0.,1.); gl_FragColor=vec4(s*smoothstep(.18,.8,m)*(.34+1.5*warm),1.); }`;
export const blurFrag = /* glsl */ `precision highp float; varying vec2 vT; uniform sampler2D tex; uniform vec2 dir;
void main(){ vec3 s=texture2D(tex,vT).rgb*.227; s+=(texture2D(tex,vT+dir*1.385).rgb+texture2D(tex,vT-dir*1.385).rgb)*.316; s+=(texture2D(tex,vT+dir*3.231).rgb+texture2D(tex,vT-dir*3.231).rgb)*.0703; gl_FragColor=vec4(s,1.); }`;
export const compFrag = /* glsl */ `precision highp float; varying vec2 vT; uniform sampler2D tex, b1, b2; uniform vec2 uGlow; uniform vec3 uEdge; uniform float uAlpha;
void main(){ vec4 c=texture2D(tex,vT); vec3 g=texture2D(b1,vT).rgb*.55+texture2D(b2,vT).rgb*.8; float x=vT.x*2.-1.; float k=step(uEdge.x+uEdge.y*(1.-sqrt(max(0.,1.-x*x))),uEdge.z*(1.-vT.y)); gl_FragColor=vec4((c.rgb+g*mix(uGlow.x,uGlow.y,k))*uAlpha,c.a*uAlpha); }`;

/** A photograph cut in lines. tex: R tone, G form, B silhouette. uGap: line spacing in pixels. uReg: how far the red plate is out of register. */
export const engraver = {
  vertexShader: /* glsl */ `varying vec2 vT; void main(){ vT=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: /* glsl */ `precision highp float; varying vec2 vT; uniform sampler2D tex; uniform float uGap, uIn, uAsp; uniform vec2 uReg;
${COMMON_UNIFORMS}
${NOISE}
${HATCH}
// like hatch(), but the spacing is given, so noise in the photograph cannot disturb the lines
float cut(float c, float duty, float gap, float w){
  float lod=log2(1./(gap*w)), f0=floor(lod), k=lod-f0, F=exp2(f0)*2., x=c*F, xi=floor(x+.5), d=abs(x-xi), odd=abs(mod(xi,2.)), hw=duty/(1.+k)*mix(1.,k,odd), wx=w*F*1.15;
  return clamp((hw-d)/wx+.5,0.,1.)*min(1.,2.*hw/wx);
}
void main(){
  PICK vec2 q=vec2(vT.x*uAsp,vT.y); vec4 a=texture2D(tex,vT), b=texture2D(tex,vT+uReg); vec2 r2=vT+uReg; float inR=step(0.,r2.x)*step(r2.x,1.)*step(0.,r2.y)*step(r2.y,1.);
  float px=length(vec2(dFdx(q.y),dFdy(q.y))), wob=(vn(q*9.)-.5)*.012, low=smoothstep(.34,.5,vT.y);
  // towards the edge of the plate every line runs out into a point
  float side=min(vT.x,1.-vT.x)+(vn(vec2(q.y*46.,3.))-.5)*.09, run=mix(smoothstep(.015,.27,side)*smoothstep(-.02,.2,vT.y+(vn(q*7.)-.5)*.07),1.,low);
  float tone=pow(a.r,1.15)*mix(.7,1.,low), duty=(smoothstep(.04,1.03,tone)*.95+.02)*run*uIn;
  float L1=cut(q.y+q.x*.16+a.g*.2+wob,duty,uGap,px*1.013)*a.b;
  float sh=(1.-smoothstep(.1,.56,b.r))*b.b*inR*run; float L2=cut(q.y*.5-q.x*.9+b.g*.16-wob,sh*.5*uIn,uGap*1.3,px*1.03);
  vec3 l=mix(cLine,mix(cLit,vec3(.93,.93,1.),smoothstep(.6,1.,tone)),smoothstep(.16,.66,tone)), col=mix(mix(cFill,cHot,L2*.94),l,L1);
  float A=max(step(.5,a.b)*step(.02,run),step(.2,L2)); if(A<.5) discard; gl_FragColor=vec4(col,1.);
}`,
};
