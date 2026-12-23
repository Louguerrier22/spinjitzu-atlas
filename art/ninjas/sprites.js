import {HEROES,build,stage,THREE} from '/fig.js';
const TAU=Math.PI*2, sm=t=>t*t*(3-2*t), mix=(a,b,t)=>a+(b-a)*t;
const A={
 idle:[8,(u,p)=>{const s=Math.sin(p*TAU);u.arms.R.rotation.x=-.75+s*.07;u.arms.L.rotation.x=-.15-s*.07;u.upper.rotation.x=.02+s*.015;u.head.rotation.y=s*.12;}],
 run:[10,(u,p)=>{const s=Math.sin(p*TAU);u.legs.R.rotation.x=s*.95;u.legs.L.rotation.x=-s*.95;u.arms.R.rotation.x=-.5+s*.55;u.arms.L.rotation.x=-.2-s*.95;u.upper.rotation.x=.28;u.fig.position.y=-72-Math.abs(Math.cos(p*TAU))*0-Math.abs(s)*5;}],
 slash:[14,(u,p)=>{const c=p<.26?sm(p/.26):1-sm((p-.26)/.74);u.arms.R.rotation.x=mix(-2.75,-.75,c);u.arms.L.rotation.x=mix(.25,-.7,c);u.upper.rotation.x=mix(-.12,.3,c);u.upper.rotation.y=mix(-.35,.35,c);u.legs.R.rotation.x=mix(-.3,-.62,c);u.legs.L.rotation.x=mix(.3,.42,c);}],
 smash:[14,(u,p)=>{const up=p<.6?sm(p/.6):1-Math.min(1,(p-.6)/.1);u.arms.R.rotation.x=mix(-.65,-2.95,up);u.arms.L.rotation.x=mix(-.7,-2.6,up);u.upper.rotation.x=mix(.42,-.2,up);u.legs.R.rotation.x=-.45;u.legs.L.rotation.x=.35;}],
 toss:[14,(u,p)=>{const c=p<.18?sm(p/.18):1-Math.min(1,(p-.18)/.4);u.arms.R.rotation.x=mix(-.4,-1.75,c);u.arms.L.rotation.x=mix(-.2,.6,c);u.upper.rotation.y=mix(-.3,.45,c);u.upper.rotation.x=c*.2;u.legs.R.rotation.x=-.4;u.legs.L.rotation.x=.32;u.gear.visible=p<.14||p>.62;}],
 strike:[1,u=>{u.arms.R.rotation.x=-2.9;u.arms.L.rotation.x=.5;u.legs.R.rotation.x=-.42;u.legs.L.rotation.x=.34;u.upper.rotation.x=-.06;}],
 leap:[1,u=>{u.arms.R.rotation.x=-2;u.arms.L.rotation.x=-1.4;u.legs.R.rotation.x=-1.15;u.legs.L.rotation.x=-.5;u.upper.rotation.x=.3;}],
 crouch:[1,u=>{u.arms.R.rotation.x=-.2;u.arms.L.rotation.x=.4;u.legs.R.rotation.x=-.7;u.legs.L.rotation.x=.6;u.upper.rotation.x=.5;u.fig.position.y=-62;}],
 spin:[10,(u,p)=>{u.inner.rotation.y=.8+p*TAU;u.arms.R.rotation.x=-1.6;u.arms.L.rotation.x=-1.6;u.legs.R.rotation.x=-.25;u.legs.L.rotation.x=.25;}],
 twirl:[14,(u,p)=>{u.arms.R.rotation.x=-1.5;u.arms.L.rotation.x=-.3;u.grip.rotation.x=p*TAU;}],
};
const USES={kai:['slash','leap','strike','run','idle'],jay:['slash','leap','strike','run','idle'],cole:['smash','idle'],zane:['toss','idle'],nya:['run','leap','strike','idle'],lloyd:['run','crouch','spin','strike','leap','idle'],wu:['idle','twirl']};
export async function bake(px=1){
 const N=330,foot=235,cx=165; const {r,s}=stage(N*px*2,N*px*2); const cam=new THREE.OrthographicCamera(-cx,N-cx,foot,foot-N,1,2000); cam.position.set(0,0,900); cam.rotation.x=0;
 const tilt=new THREE.Group(); tilt.rotation.x=.13; s.add(tilt);
 const cell=document.createElement('canvas'); cell.width=cell.height=N*px; const g=cell.getContext('2d',{willReadFrequently:true}); g.imageSmoothingQuality='high';
 const frames=[];
 for(const h of Object.keys(USES)){ const f=await build(h); tilt.add(f); const u=f.userData; if(h==='cole'){u.gear.scale.setScalar(1);} for(const a of USES[h]){ const [n,fn]=A[a]; for(let i=0;i<n;i++){ for(const o of [u.upper,u.head,u.arms.R,u.arms.L,u.legs.R,u.legs.L,u.grip]) o.rotation.set(0,0,0); u.fig.position.y=-72; u.gear.visible=true; u.inner.rotation.y=.8; fn(u,i/n); r.render(s,cam); g.clearRect(0,0,N*px,N*px); g.drawImage(r.domElement,0,0,N*px,N*px); const d=g.getImageData(0,0,N*px,N*px).data; let x0=1e9,y0=1e9,x1=0,y1=0; for(let y=0;y<N*px;y++)for(let x=0;x<N*px;x++)if(d[(y*N*px+x)*4+3]>6){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;} const w=x1-x0+1,hh=y1-y0+1,c=document.createElement('canvas'); c.width=w;c.height=hh;c.getContext('2d').drawImage(cell,-x0,-y0); frames.push({h,a,i,c,w,hh,ox:x0-cx*px,oy:y0-foot*px}); } } tilt.remove(f); }
 const W=1536; const sorted=[...frames].sort((a,b)=>b.hh-a.hh); let x=0,y=0,row=0; for(const f of sorted){ if(x+f.w+2>W){x=0;y+=row+2;row=0;} f.x=x;f.y=y;x+=f.w+2;row=Math.max(row,f.hh);} const sheet=document.createElement('canvas');sheet.width=W;sheet.height=y+row; const sg=sheet.getContext('2d'); for(const f of sorted) sg.drawImage(f.c,f.x,f.y);
 const map={}; for(const f of frames)((map[f.h]??={})[f.a]??=[]).push([f.x,f.y,f.w,f.hh,f.ox,f.oy]);
 return {png:sheet.toDataURL('image/png'),map,size:[W,sheet.height],count:frames.length};
}
