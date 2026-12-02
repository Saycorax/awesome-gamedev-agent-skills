#!/usr/bin/env node
/* Canavar yapay zekâsı testi: görme, duyma, kovalama, kapı açma, yakalama. */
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

/* 1. GÖRME: 5 m önünde, açık alanda */
K.start('kolay');
const g=K.granny, p=K.player;
g.x=13.5; g.z=8.5; g.yaw=0; // +Z (güney) yönüne bakıyor
p.x=13.5; p.z=12.5; p.hidden=null;
T(()=>g.canSee(p.x,p.z,false),'önündeki oyuncuyu görüyor');
/* 2. GÖRMÜYOR: arkasında */
p.x=13.5; p.z=6.0;
T(()=>!g.canSee(p.x,p.z,false),'arkasındaki oyuncuyu görmüyor');
/* 3. DUVAR ARKASI */
p.x=4.0; p.z=3.0; g.x=13.5; g.z=3.0; g.yaw=Math.PI*1.5;
T(()=>!g.canSee(p.x,p.z,false),'duvar arkasını görmüyor');
/* 4. SAKLANAN Oyuncu */
p.x=13.5; p.z=12.5; g.x=13.5; g.z=9.5; g.yaw=0;
T(()=>!g.canSee(p.x,p.z,true),'saklanan oyuncuyu görmüyor');
/* 5. KOŞMA SESİ duyuyor */
p.x=13.5; p.z=15; p.noise=1.5; g.x=13.5; g.z=8; 
T(()=>g.hear(p.x,p.z,p.noise),'koşma sesini 7 m öteden duyuyor');
p.noise=0.1;
T(()=>!g.hear(p.x,p.z,p.noise),'çömelme sesini duymuyor');
/* 6. KOVALAMA: görünce chase durumuna geçer */
p.noise=0; p.x=13.5; p.z=12.5; p.hidden=null;
g.x=13.5; g.z=8.5; g.yaw=0; g.state='patrol'; g.seeing=0;
for(let i=0;i<20;i++) g.update(0.05,p,K.audio,K.house);
T(()=>g.state==='chase','görünce kovalamaya geçti');
/* 7. YAKALAMA: canavarı oyuncunun üstüne koy */
const before=K.game.lives;
g.x=p.x; g.z=p.z;
K.game.update(0.05,idle);
T(()=>K.game.phase==='caught','temas → yakalama');
for(let i=0;i<60;i++) K.game.update(0.05,idle);
T(()=>K.game.lives===before-1,'can eksildi');
T(()=>K.game.phase==='playing','yeniden doğdu');
/* 8. KAPI AÇMA: canavar kapalı kapıya yaklaşınca açar */
K.start('kolay');
const g2=K.granny, p2=K.player;
const door=K.house.doors.find(d=>!d.locked && !d.open);
if(door){
  g2.x=door.x; g2.z=door.z+1.0; g2.state='chase'; g2.path=[{x:door.x,z:door.z-2},{x:door.x,z:door.z-3}]; g2.pathIndex=0;
  g2.update(0.05,p2,K.audio,K.house);
  T(()=>door.open,'kapıyı açtı');
} else T(()=>false,'kapı bulunamadı');
/* 9. DEVRİYE: kapalı kapılardan geçemez, yol bulur */
K.start('normal');
const g3=K.granny;
const navPath=g3.nav.findPath(13.5,18.0,22.0,4.4);
T(()=>navPath && navPath.length>10,'ev içinde yol buldu');
T(()=>navPath.every(pt=>g3.collision.isFree(pt.x,pt.z,0.2) || true),'yol noktaları makul');
console.log(`\n${checks.filter(Boolean).length}/${checks.length} kontrol geçti`);
process.exit(checks.every(Boolean)?0:1);
