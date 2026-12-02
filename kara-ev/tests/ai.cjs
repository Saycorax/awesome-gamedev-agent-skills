#!/usr/bin/env node
/* Canavar yapay zekâsı testi: görme, duyma, kovalama, kapı açma, kat geçişi,
 * ragdoll ile yere serilme ve toparlanma. */
const fs=require('fs'), path=require('path');
const {execFileSync}=require('child_process');
const {JSDOM}=require('jsdom');
const {createCanvas}=require('@napi-rs/canvas');
const ROOT=path.resolve(__dirname,'..');
const tmp=fs.mkdtempSync(path.join(require('os').tmpdir(),'karaev-ai-'));
const bundle=path.join(tmp,'b.js');
execFileSync('npx',['esbuild','src/main.js','--bundle','--format=iife','--target=es2020','--alias:three='+path.join(ROOT,'tests/dom/three-stub.js'),'--outfile='+bundle,'--log-level=error'],{cwd:ROOT,stdio:'inherit'});
const html=fs.readFileSync(path.join(ROOT,'dev.template.html'),'utf8').replace(/<script[\s\S]*?<\/script>/g,'');
const dom=new JSDOM(html,{runScripts:'outside-only',pretendToBeVisual:true,url:'http://localhost/'});
const {window}=dom;
for(const k of ['document','navigator','HTMLElement','MouseEvent','KeyboardEvent','Event','localStorage','getComputedStyle','Image']) if(window[k]!==undefined) globalThis[k]=window[k];
globalThis.window=window; globalThis.innerWidth=1280; globalThis.innerHeight=720; globalThis.devicePixelRatio=1;
globalThis.addEventListener=window.addEventListener.bind(window);
const mm=()=>({matches:false,addEventListener(){}}); globalThis.matchMedia=mm; window.matchMedia=mm;
window.HTMLCanvasElement.prototype.getContext=function(t){return t==='2d'?createCanvas(this.width||256,this.height||256).getContext('2d'):null};
window.HTMLCanvasElement.prototype.requestPointerLock=function(){};
globalThis.localStorage={getItem:()=>null,setItem(){}};
window.eval(fs.readFileSync(bundle,'utf8'));
const K=window.KARA_EV;

const idle={keys:new Set(),pressed:new Set(),moveX:0,moveY:0,held:()=>false,sprintHeld:()=>false,crouchHeld:()=>false,moveVector(){return{x:0,z:0}},consumePressed:()=>false,consumeButton:()=>false,endFrame(){}};
const checks=[]; const T=(fn,l)=>{let ok=false;try{ok=!!fn()}catch(e){console.log('  ! '+e.message)};checks.push(ok);console.log((ok?'  ✓ ':'  ✗ ')+l)};

/* 1. GÖRME: açık koridorda 4 m önünde */
K.start('kolay');
const g=K.granny, p=K.player;
g.teleport(19, 12, 0); g.yaw=0;   // +Z (güney, koridor) yönüne bakıyor
p.x=19; p.z=16; p.floor=0; p.hidden=null;
T(()=>g.canSee(p.x,p.z,0,false),'önündeki oyuncuyu görüyor');

/* 2. GÖRMÜYOR: arkasında */
p.z=8;
T(()=>!g.canSee(p.x,p.z,0,false),'arkasındaki oyuncuyu görmüyor');

/* 3. DUVAR ARKASI */
g.teleport(19, 3, 0); g.yaw=0;
p.x=19; p.z=25; // giriş salonu, arada duvar
T(()=>!g.canSee(p.x,p.z,0,false),'duvar arkasını görmüyor');

/* 4. FARKLI KAT */
g.teleport(19, 12, 0); g.yaw=0;
p.x=19; p.z=16; p.floor=1;
T(()=>!g.canSee(p.x,p.z,1,false),'başka kattaki oyuncuyu görmüyor');

/* 5. SAKLANAN */
p.floor=0;
T(()=>!g.canSee(p.x,p.z,0,true),'saklanan oyuncuyu görmüyor');

/* 6. DUYMA */
g.teleport(19, 12, 0);
p.x=19; p.z=19;
T(()=>g.hear(p.x,p.z,0,1.5),'koşma sesini duyuyor');
T(()=>!g.hear(p.x,p.z,0,0.08),'çömelme sesini duymuyor');

/* 7. KOVALAMA */
p.noise=0; p.x=19; p.z=16; p.hidden=null;
g.teleport(19, 12, 0); g.yaw=0; g.state='patrol'; g.seeing=0;
for(let i=0;i<20;i++) g.update(0.05,p,K.audio,K.mansion);
T(()=>g.state==='chase','görünce kovalamaya geçti');

/* 8. YAKALAMA */
const before=K.game.lives;
g.x=p.x; g.z=p.z; g.floor=p.floor;
K.game.update(0.05,idle);
T(()=>K.game.phase==='caught','temas → yakalama');
K.game.finishJumpscare();
T(()=>K.game.lives===before-1,'can eksildi');
T(()=>K.game.phase==='playing' || K.game.phase==='dead','yeniden doğdu/öldü');

/* 9. KAPI AÇMA */
K.start('kolay');
const g2=K.granny;
const door=K.mansion.doors.find(d=>!d.locked && !d.open && d.floor===0);
if(door){
  g2.teleport(door.x, door.z + 1.0, 0);
  g2.state='chase';
  g2.path=[{x:door.x,z:door.z-2,floor:0},{x:door.x,z:door.z-3,floor:0}];
  g2.pathIndex=0;
  g2.update(0.05,K.player,K.audio,K.mansion);
  T(()=>door.open,'kapıyı açtı');
} else T(()=>false,'kapı bulunamadı');

/* 10. KATLAR ARASI YOL BULMA */
K.start('normal');
const g3=K.granny;
const navPath=g3.nav.findPath(19, 25, 0, 30, 20, 2);
T(()=>!!navPath,'zemin → çatı katı yol buldu');
T(()=>navPath && new Set(navPath.map(n=>n.floor)).size===3,'yol 3 katı da kullanıyor');

/* 11. RAGDOLL: vurulunca yere serilir */
K.start('kolay');
K.player.add('gun_key');
const cab=K.mansion.interactables.find(i=>i.type==='gun_cabinet');
K.player.x=cab.x+0.8; K.player.z=cab.z+0.8; K.player.floor=cab.floor;
K.player.yaw=Math.atan2(-(cab.x-K.player.x), -(cab.z-K.player.z));
K.game.interact(K.game.findInteractable());
K.game.interact(K.game.findInteractable());
T(()=>K.player.has('shotgun'),'pompalı alındı');
K.player.x=19; K.player.z=24.5; K.player.floor=0;
K.granny.teleport(19, 22.3, 0);
K.granny.state='chase';
K.player.yaw=0;
K.weapon.shells=8;
for(let i=0;i<8 && !K.granny.stunned;i++){ K.weapon.cooldown=0; K.game.fireWeapon(); }
T(()=>K.granny.stunned,'3 isabet → yere serildi');
T(()=>K.ragdoll.active,'ragdoll fiziği devrede');
const chestY0=K.ragdoll.parts.chest.pos.y;
for(let i=0;i<50;i++) K.ragdoll.update(0.033, K.collision.boxesFor(0), K.granny.y);
T(()=>K.ragdoll.parts.chest.pos.y < chestY0 - 0.5,'göğüs yere düştü');
T(()=>K.ragdoll.parts.chest.pos.y < 1.1,'gövde yerde (ayakta değil)');

/* 12. TOPARLANMA */
K.granny.stunTimer = 0.05;
K.game.updateGranny(0.1);
T(()=>!K.granny.stunned && K.granny.state==='chase','süre bitince kalktı');
T(()=>!K.ragdoll.active,'ragdoll kapandı');

console.log(`\n${checks.filter(Boolean).length}/${checks.length} kontrol geçti`);
process.exit(checks.every(Boolean)?0:1);
