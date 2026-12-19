import { models } from '../core/background';

// Fixed samples keep the same points when the draw budget changes.
export const budgets = [
  { points: 8000, dpr: 1, fps: 15 },
  { points: 20000, dpr: 1.25, fps: 24 },
  { points: 40000, dpr: 1.5, fps: 30 },
];

// Leave compositing headroom for touch scrolling. Both rates divide 60 and 120 Hz.
const touchAuto = [
  { points: 6000, dpr: 0.8, fps: 20 },
  { points: 14000, dpr: 1, fps: 30 },
];

export function renderBudget(level: number, automaticTouch: boolean) {
  return automaticTouch ? (touchAuto[level] ?? budgets[level]) : budgets[level];
}

export function lorenz() {
  const count = budgets[2].points;
  const data = new Float32Array(count * 3);
  let x = 1,
    y = 1,
    z = 1;
  for (let i = -1000; i < count; i++) {
    const dx = 10 * (y - x),
      dy = x * (28 - z) - y,
      dz = x * y - (8 * z) / 3;
    x += dx * 0.004;
    y += dy * 0.004;
    z += dz * 0.004;
    if (i >= 0) {
      const offset = 3 * ((i * 7919) % count);
      data[offset] = x / 18;
      data[offset + 1] = (z - 25) / 24;
      data[offset + 2] = y / 30;
    }
  }
  return data;
}

export const vertex = `#version 300 es
layout(location=0) in vec3 orbit;
layout(location=1) in vec3 wing;
const int monarch = ${models.indexOf('Monarch')};
uniform vec2 viewport, cursor;
uniform float time, scale, size, transition;
uniform int model, previous;
uniform vec3 ink, accent, tint;
uniform int palette;
out vec4 pigment;
const float tau=6.2831853;
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}

vec3 shape(int kind,float u,float v,float t){
  float a=tau*u, b=tau*v, h=2.*v-1.;
  float aspect=viewport.x/viewport.y;
  vec3 p;
  if(kind==monarch){
    // Both wings pivot at the thorax. The hindwings and flexible tips trail each beat.
    float span=max(0.,abs(wing.x)-.046);
    float beat=t*5.2-.34*span-.31*smoothstep(-.08,.22,-wing.y);
    float angle=.42-.59*cos(beat)+.09*sin(2.*beat);
    p=vec3(wing.xy,0.);
    if(wing.z<3.5){
      p.x-=sign(wing.x)*span*(1.-cos(angle));
      p.z=span*sin(angle);
    }
    p.yz=turn(.19+.08*sin(.9*t))*p.yz;
    p.xz=turn(.15*sin(.71*t))*p.xz;
    p.xy=turn(-.09+.075*sin(.64*t))*p.xy;
    p.y+=.045*sin(t*1.35);
    return p*min(1.02,aspect*.74);
  }
  if(kind==${models.indexOf('Flow')}){
    float x=(u-.5)*2.6;
    float phase=x*4.+t*.55;
    float y=.29*sin(phase+h*1.5)+.19*cos(2.4*x-t*.37)+.33*h;
    return vec3(x*aspect,y+.075*sin(phase*2.-h*4.),h);
  }
  if(kind==${models.indexOf('Sphere')}){
    float r=sqrt(1.-h*h);
    p=vec3(r*cos(a),h,r*sin(a))*(.81+.04*sin(5.*a+t)*r*cos(h*7.));
    p.xz=turn(t*.22)*p.xz;
    p.xy=turn(.39)*p.xy;
  }else if(kind==${models.indexOf('Attractor')}){
    p=orbit;
    p.xz=turn(.36*sin(.25*t))*p.xz;
    p.xy=turn(-.16)*p.xy;
    p*=.91;
  }else if(kind==${models.indexOf('Terrain')}){
    float x=(u-.5)*3.;
    float z=floor(v*64.)/32.-1.;
    float ridge=.34*sin(4.*x+t*.34+z*2.)+.15*cos(9.*x-z*3.-t*.32);
    return vec3(x*aspect*(1.+z*.19),ridge*(1.-.6*z*z)-.66*z-.15,z);
  }else if(kind==${models.indexOf('Vortex')}){
    float r=.12+1.23*sqrt(v);
    float theta=r*5.-t*.43+floor(u*6.)*tau/6.+.45*pow(fract(u*6.),2.);
    p=vec3(r*cos(theta),r*sin(theta),.1*sin(4.*theta+t));
    p.yz=turn(.88)*p.yz;
    p.xy=turn(.32)*p.xy;
    p*=1.+.045*sin(t*.7);
  }else{
    float radius=.24+.075*cos(3.*a+t*.6);
    float r=.78+radius*cos(b);
    p=vec3(r*cos(a),r*sin(a),radius*sin(b)+.14*sin(3.*a+t*.6));
    p.yz=turn(.94+.3*sin(t*.32))*p.yz;
    p.xy=turn(-.4+t*.12)*p.xy;
  }
  return p*min(1.0,aspect)*1.04;
}
void main(){
  float i=float(gl_VertexID);
  float u=fract(i*.754877666);
  float v=fract(i*.569840296);
  vec3 p=shape(model,u,v,time);
  if(transition<1.) p=mix(shape(previous,u,v,time),p,transition);
  p.xy+=cursor*(.045+.08*p.z);
  gl_Position=vec4(p.xy*scale*vec2(viewport.y/viewport.x,1.),0.,1.);
  float tone=clamp(.57+.36*p.z+.16*sin(61.*u+time*.37),.14,1.);
  vec3 rgb=mix(accent,ink,tone);
  if(palette!=0){
    vec3 hue=tint;
    if(palette==2){
      float phase=.44*gl_Position.x+.18*gl_Position.y+.08*p.z+time*.032;
      hue=.54+.43*cos(tau*(phase+vec3(0.,.667,.333)));
    }
    rgb=mix(hue,ink,.2+.17*tone);
  }
  float butterfly=mix(previous==monarch?1.:0., model==monarch?1.:0., transition);
  if(butterfly>0.){
    bool spot=wing.z==3.||wing.z==5.;
    bool amber=wing.z==2.;
    vec3 orange=mix(vec3(.94,.29,.04),vec3(1.,.72,.17),clamp(.42+.33*wing.y+.24*u,0.,1.));
    orange*=mix(vec3(.86,.64,.49),vec3(1.),ink.r);
    vec3 charcoal=mix(vec3(.09,.06,.04),vec3(.39,.34,.31),ink.r);
    vec3 mark=spot?vec3(1.,.96,.81):charcoal;
    rgb=mix(rgb,amber?(palette==0?orange:rgb):mark,butterfly);
    tone=mix(tone,spot?1.:.64+.32*u,butterfly);
  }
  pigment=vec4(rgb,tone);
  gl_PointSize=max(1.,size*(.84+tone*1.52+butterfly*(.78+min(.9,viewport.y/1300.))));
}`;

export const fragment = `#version 300 es
precision highp float;
in vec4 pigment;
out vec4 color;
void main(){
  float edge=length(gl_PointCoord-.5);
  color=vec4(pigment.rgb,pigment.a*(1.-smoothstep(.2,.5,edge)));
}`;
