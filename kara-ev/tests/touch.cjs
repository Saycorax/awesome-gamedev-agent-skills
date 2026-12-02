#!/usr/bin/env node
/* Dokunmatik giriş testi: joystick, butonlar, bakış sürükleme. */
const fs=require('fs'), path=require('path');
const {execFileSync}=require('child_process');
const {JSDOM}=require('jsdom');
const {createCanvas}=require('@napi-rs/canvas');
const ROOT=path.resolve(__dirname,'..');
const tmp=fs.mkdtempSync(path.join(require('os').tmpdir(),'karaev-touch-'));
const bundle=path.join(tmp,'b.js');
execFileSync('npx',['esbuild','src/main.js','--bundle','--format=iife','--target=es2020','--alias:three='+path.join(ROOT,'tests/dom/three-stub.js'),'--outfile='+bundle,'--log-level=error'],{cwd:ROOT,stdio:'inherit'});
const html=fs.readFileSync(path.join(ROOT,'dev.template.html'),'utf8').replace(/<script[\s\S]*?<\/script>/g,'');
// Dokunmatik cihaz gibi davran
const dom=new JSDOM(html,{runScripts:'outside-only',pretendToBeVisual:true,url:'http://localhost/'});
const {window}=dom;
for(const k of ['document','navigator','HTMLElement','MouseEvent','KeyboardEvent','Event','localStorage','getComputedStyle','Image']) if(window[k]!==undefined) globalThis[k]=window[k];
globalThis.window=window; globalThis.innerWidth=390; globalThis.innerHeight=844; globalThis.devicePixelRatio=3;
globalThis.addEventListener=window.addEventListener.bind(window);
const mm=(q)=>({matches:q.includes('coarse'),addEventListener(){},addListener(){}});
globalThis.matchMedia=mm; window.matchMedia=mm;
window.HTMLCanvasElement.prototype.getContext=function(t){return t==='2d'?createCanvas(this.width||256,this.height||256).getContext('2d'):null};
window.HTMLCanvasElement.prototype.requestPointerLock=function(){};
globalThis.localStorage={getItem:()=>null,setItem(){}};
window.eval(fs.readFileSync(bundle,'utf8'));
const K=window.KARA_EV;
K.start('normal');
const checks=[]; const T=(fn,l)=>{let ok=false;try{ok=!!fn()}catch(e){console.log('  ! '+e.message)};checks.push(ok);console.log((ok?'  ✓ ':'  ✗ ')+l)};
T(()=>K.input.isTouch,'dokunmatik algılandı');
T(()=>!window.document.getElementById('touchControls').classList.contains('hidden'),'mobil kontroller görünür');
T(()=>!!window.document.getElementById('joyZone'),'joystick DOM var');
// sanal joystick vektörü
const input=K.input;
input.joyActive=true;
input.joyOrigin={x:100,y:600};
input.joyPos={x:140,y:600}; // sağa
input.update();
T(()=>input.moveX>0.5,'joystick sağa → moveX>0');
T(()=>Math.abs(input.moveY)<0.1,'joystick dikey 0');
input.joyPos={x:100,y:560}; // yukarı
input.update();
T(()=>input.moveY<-0.5,'joystick yukarı → moveY<0');
// bakış sürükleme
input.yaw=0; input.pitch=0; input.lookId=5; input.lookLast={x:200,y:400};
window.document.getElementById('scene').dispatchEvent(Object.assign(new window.Event('touchmove'),{changedTouches:[{identifier:5,clientX:250,clientY:420}],preventDefault(){},passive:false}));
T(()=>Math.abs(input.yaw)>0.01,'sürükleme bakışı döndürdü');
console.log(`\n${checks.filter(Boolean).length}/${checks.length} kontrol geçti`);
process.exit(checks.every(Boolean)?0:1);
