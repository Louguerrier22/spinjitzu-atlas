import * as THREE from 'three';
import { LDrawLoader } from 'three/addons/loaders/LDrawLoader.js';
import { LDrawConditionalLineMaterial } from 'three/addons/materials/LDrawConditionalLineMaterial.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
const loader=new LDrawLoader(); loader.setConditionalLineMaterial(LDrawConditionalLineMaterial); loader.setPartsLibraryPath('/lib/'); loader.smoothNormals=true;
await loader.preloadMaterials('/ldconfig.txt');
const cache=new Map();
async function part(name,color){ const k=name+color; if(!cache.has(k)){ const text=`0 FILE x.ldr\n0 x\n1 ${color} 0 0 0 1 0 0 0 1 0 0 0 1 ${name}.dat\n`; cache.set(k,new Promise((ok,no)=>loader.parse(text,ok,no)).then(g=>{const drop=[];g.traverse(o=>{if(o.isLineSegments)drop.push(o)});drop.forEach(o=>o.removeFromParent());g.traverse(o=>{if(o.isMesh){for(const m of [].concat(o.material)){if(m.isMeshStandardMaterial){m.roughness=m.metalness>.3?.32:.34;m.envMapIntensity=.75;}}}});return g;})); } return (await cache.get(k)).clone(); }
const M=(x,y,z,a,b,c,d,e,f,g,h,i)=>new THREE.Matrix4().set(a,b,c,x,d,e,f,y,g,h,i,z,0,0,0,1);
const armM={R:M(-15.552,9,0,.985,-.17,0,.17,.985,0,0,0,1),L:M(15.552,9,0,.985,.17,0,-.17,.985,0,0,0,1)};
const handM={R:M(-23.69,26.774,-9.898,.985,-.12,.12,.17,.696,-.696,0,.707,.707),L:M(23.69,26.774,-9.898,.985,.12,-.12,-.17,.696,-.696,0,.707,.707)};
export const HEROES={
 kai:{torso:'973p0y',c:4,hand:14,arm:4,head:'3626cp0k',hood:'98133p03',hoodc:4,hip:320,leg:4,gear:'21459',gearc:297},
 jay:{torso:'973pnc',c:1,arm:1,hand:14,head:'3626cp0n',hood:'98133p05',hoodc:1,hip:272,leg:1,gear:'21459',gearc:179},
 cole:{torso:'973p0z',c:0,arm:0,hand:14,head:'3626cp0l',hood:'98133p04',hoodc:0,hip:0,leg:0,gear:'37341d',gearc:297},
 zane:{torso:'973pnd',c:15,arm:15,hand:14,head:'3626cpng',hood:'98133p06',hoodc:15,hip:71,leg:15,gear:'93058',gearc:179},
 lloyd:{torso:'973pn2',c:2,arm:2,hand:14,head:'3626cpnh',hood:'98133',hoodc:2,hip:10,leg:2,gear:'21459',gearc:334},
 nya:{torso:'973p0y',c:3,arm:3,hand:14,head:'3626cpna',hood:'98133',hoodc:3,hip:272,leg:3,gear:'98338',gearc:179},
 wu:{torso:'973pna',c:15,arm:15,hand:14,head:'3626cpnd',hood:'93059',hoodc:19,hip:15,leg:15,beard:'93069',beardc:15,gear:'staff',gearc:28},
};
export async function build(name){
 const h=HEROES[name]; const add=(p,o,x=0,y=0,z=0)=>{o.position.set(x,y,z);p.add(o);return o;}; const G=()=>new THREE.Group();
 const fig=G(), upper=G(), hips=G(); fig.add(upper,hips); hips.position.y=32; upper.position.y=32;
 const up=G(); up.position.y=-32; upper.add(up);
 add(up,await part(h.torso,h.c)); const head=add(up,G(),0,-24,0); add(head,await part(h.head,14)); if(h.beard) add(up,await part(h.beard,h.beardc),0,0,0); add(head,await part(h.hood,h.hoodc));
 add(hips,await part('3815b',h.hip)); const legs={}; for(const [s,p] of [['R','3816b'],['L','3817b']]){ const g=add(hips,G(),0,12,0); add(g,await part(p,h.leg)); legs[s]=g; }
 const arms={}, hands={}; for(const [s,p] of [['R','3818'],['L','3819']]){ const base=G(); base.applyMatrix4(armM[s]); up.add(base); const swing=G(); base.add(swing); add(swing,await part(p,h.arm)); const hand=G(); hand.applyMatrix4(armM[s].clone().invert().multiply(handM[s])); swing.add(hand); hand.add(await part('3820',h.hand)); arms[s]=swing; hands[s]=hand; }
 let gear; if(h.gear==='staff'){ gear=G(); const m=new THREE.Mesh(new THREE.CylinderGeometry(3.2,3.2,128,20),new THREE.MeshStandardMaterial({color:0x9a6a34,roughness:.6})); gear.add(m);} else gear=await part(h.gear,h.gearc);
 const grip=G(); hands.R.add(grip); grip.add(gear);
 fig.userData={upper,head,arms,legs,grip,gear,hips}; const root=G(); root.rotation.x=Math.PI; const inner=G(); inner.add(fig); fig.position.y=-72; root.add(inner); root.userData={...fig.userData,fig,inner}; return root;
}
export function stage(w,h){
 const r=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true}); r.setSize(w,h,false); r.setPixelRatio(1); r.toneMapping=THREE.ACESFilmicToneMapping; r.toneMappingExposure=.92; r.setClearColor(0,0);
 const s=new THREE.Scene(); s.environment=new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture; s.environmentIntensity=.55;
 const k=new THREE.DirectionalLight(0xfff0d8,2.6); k.position.set(-120,220,260); const f=new THREE.DirectionalLight(0xbcd8ff,.7); f.position.set(200,60,120); const b=new THREE.DirectionalLight(0xffffff,1.2); b.position.set(60,160,-220); s.add(k,f,b);
 return {r,s}; }
export {THREE};
