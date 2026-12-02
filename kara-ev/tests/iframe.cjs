#!/usr/bin/env node
/* Canlı önizleme senaryosu: oyun bir iframe içinde açılır, pointer lock
 * reddedilir. Oyunun yine de başladığını ve sürükle-bak ile döndüğünü doğrular. */
const fs=require('fs'),path=require('path');
const {execFileSync}=require('child_process');
const {JSDOM}=require('jsdom');
const {createCanvas}=require('@napi-rs/canvas');
const ROOT=path.resolve(__dirname,'..');
const tmp=fs.mkdtempSync(path.join(require('os').tmpdir(),'karaev-ifr-'));
const bundle=path.join(tmp,'b.js');
execFileSync('npx',['esbuild','src/main.js','--bundle','--format=iife','--target=es2020','--alias:three='+path.join(ROOT,'tests/dom/three-stub.js'),'--outfile='+bundle,'--log-level=error'],{cwd:ROOT,stdio:'inherit'});

const single=fs.readFileSync(path.join(ROOT,'KARA-EV.html'),'utf8');
const m=single.match(/<script id="karaev-game">([\s\S]*?)<\/script>/);
const htmlNoJs=single.replace(/<script id="karaev-game">[\s\S]*?<\/script>/,'');
let js=m[1];

const dom=new JSDOM(htmlNoJs,{runScripts:'outside-only',pretendToBeVisual:true,url:'http://localhost/'});
const {window}=dom;
for(const k of ['document','navigator','HTMLElement','MouseEvent','KeyboardEvent','Event','localStorage','getComputedStyle','Image']) if(window[k]!==undefined) globalThis[k]=window[k];
globalThis.window=window; globalThis.innerWidth=1280; globalThis.innerHeight=720; globalThis.devicePixelRatio=1;
globalThis.addEventListener=window.addEventListener.bind(window);
const mm=()=>({matches:false,addEventListener(){}}); globalThis.matchMedia=mm; window.matchMedia=mm;
window.HTMLCanvasElement.prototype.getContext=function(t){return t==='2d'?createCanvas(this.width||256,this.height||256).getContext('2d'):null};

// IFRAME GERÇEĞİ: pointer lock reddedilir
window.HTMLCanvasElement.prototype.requestPointerLock=function(){
  // tarayıcı reddi → sadece hata olayı, söz yok
  setTimeout(()=>window.document.dispatchEvent(new window.Event('pointerlockerror')),0);
};
globalThis.localStorage={getItem:()=>null,setItem(){}};
const { WebGLRenderer: StubRenderer } = require('./dom/three-stub.js');
const RE = /new ([A-Za-z_$]+)\(\{canvas:/;
if (!RE.test(js)) { console.error('renderer kurulumu bulunamadı'); process.exit(1); }
js = js.replace(RE, 'new window.__StubRenderer({canvas:');
window.__StubRenderer = StubRenderer;
window.eval(js);
const K=window.KARA_EV;
const checks=[];const T=(fn,l)=>{let ok=false;try{ok=!!fn()}catch(e){console.log('  ! '+e.message)}checks.push(ok);console.log((ok?'  ✓ ':'  ✗ ')+l)};

T(()=>!!K,'oyun iframe senaryosunda yüklendi');
// OYNA butonuna gerçek tıklama
const play=window.document.getElementById('playBtn');
T(()=>!!play,'OYNA butonu var');
play.dispatchEvent(new window.MouseEvent('click',{bubbles:true}));
T(()=>K.game && K.game.phase==='playing','OYNA tıklaması oyunu başlattı');
T(()=>!window.document.getElementById('hud').classList.contains('hidden'),'HUD göründü');
T(()=>window.document.getElementById('menu').classList.contains('hidden'),'menü kapandı');
// 1 saniye ilerlet
const idle={keys:new Set(),pressed:new Set(),moveX:0,moveY:0,held:()=>false,sprintHeld:()=>false,crouchHeld:()=>false,moveVector(){return{x:0,z:0}},consumePressed:()=>false,consumeButton:()=>false,endFrame(){}};
for(let i=0;i<20;i++)K.simulate(0.05,idle);
T(()=>K.game.phase==='playing','oyun döngüsü çalışıyor');
// sürükle-bak yedeği
const yaw0=K.input.yaw;
K.input.enabled=true;
K.input.locked=false;
K.input.dragging=true;
K.input.lastMouse={x:100,y:100};
K.input.yaw=yaw0;
K.input.enabled=true;
K.input.dragLook=true;
window.document.dispatchEvent(new window.MouseEvent('mousemove',{clientX:160,clientY:100}));
window.document.dispatchEvent(new window.MouseEvent('mousemove',{clientX:220,clientY:100}));
T(()=>Math.abs(K.input.yaw-yaw0)>0.01,'fare kilidi yokken sürükle-bak çalışıyor ('+ (K.input.yaw-yaw0).toFixed(3) +')');
console.log(`\n${checks.filter(Boolean).length}/${checks.length} kontrol geçti`);
process.exit(checks.every(Boolean)?0:1);
