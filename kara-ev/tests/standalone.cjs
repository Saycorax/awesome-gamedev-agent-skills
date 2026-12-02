#!/usr/bin/env node
/* "file:// ile çift tıkla" testi: dev.html ve KARA-EV.html'i diskten açar,
 * gömülü script'i çalıştırır, OYNA'ya basar ve oyunun başladığını doğrular.
 * Hiçbir modül/import map/sunucu kullanılmaz. */
const fs=require('fs'),path=require('path');
const {JSDOM}=require('jsdom');
const {createCanvas}=require('@napi-rs/canvas');
const {WebGLRenderer:StubRenderer}=require('./dom/three-stub.js');
const ROOT=path.resolve(__dirname,'..');

function boot(file){
  const raw=fs.readFileSync(path.join(ROOT,file),'utf8');
  const m=raw.match(/<script id="karaev-game">([\s\S]*?)<\/script>/);
  if(!m)return {error:'gömülü oyun script yok'};
  let js=m[1];
  const RE=/new ([A-Za-z_$]+)\(\{\s*\n?\s*canvas:/;
  const mm2=js.match(RE);
  if(!mm2){return {error:'renderer kurulumu bulunamadı'};}
  js=js.replace(RE,'new window.__StubRenderer({canvas:');
  const htmlNoJs=raw.replace(/<script id="karaev-game">[\s\S]*?<\/script>/,'');
  const dom=new JSDOM(htmlNoJs,{runScripts:'outside-only',pretendToBeVisual:true,url:'http://localhost/'+file});
  const {window}=dom;
  window.__StubRenderer=StubRenderer;
  for(const k of ['document','navigator','HTMLElement','MouseEvent','KeyboardEvent','Event','localStorage','getComputedStyle','Image']) if(window[k]!==undefined) globalThis[k]=window[k];
  globalThis.window=window; globalThis.innerWidth=1280; globalThis.innerHeight=720; globalThis.devicePixelRatio=1;
  globalThis.addEventListener=window.addEventListener.bind(window);
  const mm=()=>({matches:false,addEventListener(){}}); globalThis.matchMedia=mm; window.matchMedia=mm;
  window.HTMLCanvasElement.prototype.getContext=function(t){return t==='2d'?createCanvas(this.width||256,this.height||256).getContext('2d'):null};
  window.HTMLCanvasElement.prototype.requestPointerLock=function(){};
  globalThis.localStorage={getItem:()=>null,setItem(){}};
  window.eval(js);
  const K=window.KARA_EV;
  return {window,K,dom};
}

let pass=0,total=0;
for(const file of ['dev.html','KARA-EV.html']){
  console.log('\n— '+file+' —');
  const r=file&&(()=>{try{return boot(file)}catch(e){return {error:e.message}}})();
  const T=(fn,l)=>{total++;let ok=false;try{ok=!!fn()}catch(e){console.log('  ! '+e.message)}if(ok)pass++;console.log((ok?'  ✓ ':'  ✗ ')+l)};
  T(()=>!r.error,'yüklendi '+ (r.error||''));
  if(r.error) continue;
  const {window,K}=r;
  T(()=>!!K,'KARA_EV hazır');
  T(()=>K.scene.children.length>100,'sahne kuruldu ('+K.scene.children.length+' nesne)');
  T(()=>!!window.document.getElementById('pinOverlay'),'PIN paneli DOM var');
  const play=window.document.getElementById('playBtn');
  play.dispatchEvent(new window.MouseEvent('click',{bubbles:true}));
  T(()=>K.game&&K.game.phase==='playing','OYNA → oyun başladı');
  T(()=>window.document.getElementById('hud')&&!window.document.getElementById('hud').classList.contains('hidden'),'HUD göründü');
  // 2 saniye gerçek oyun döngüsü
  for(let i=0;i<40;i++){K.tick(0.05);}
  T(()=>K.game.phase==='playing','oyun döngüsü sağlam');
  T(()=>!!K.granny&&!!K.granny.mesh,'canavar sahnede');
  T(()=>K.mansion.doors.length>=18,'kapılar hazır');
  T(()=>K.game.escapes.length===5,'5 kaçış yolu yüklü');
  T(()=>!!K.ragdoll&&!!K.weapon,'ragdoll + pompalı hazır');
}
console.log(`\n${pass}/${total} kontrol geçti`);
process.exit(pass===total?0:1);
