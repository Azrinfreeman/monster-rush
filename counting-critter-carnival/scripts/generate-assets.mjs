/** Original Counting Critter Carnival artwork. Deterministic SVG; no external resources. */
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ZOMBIE_VARIANTS, BOSS_VARIANT, zombieFile, PROPS } from '../src/game/assets.js';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'public/assets');
const C = { ink:'#23354A', cream:'#FFF8E7', sky:'#DDF4FF', mint:'#BCEBD5', teal:'#176B60', lilac:'#D9C7F3', coral:'#F29C88', gold:'#F6CF72' };
const svg=(w,h,b)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none"><g stroke-linecap="round" stroke-linejoin="round">${b}</g></svg>\n`;
const group=(b,t='')=>`<g transform="${t}">${b}</g>`;
const path=(d,f,s=C.ink,w=3)=>`<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`;
const ellipse=(x,y,rx,ry,f,s='none',w=3)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`;
const rect=(x,y,w,h,r,f,s='none',sw=3)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
const smile=(x,y,e)=>e==='celebrate'?path(`M${x-9} ${y} Q${x} ${y+19} ${x+9} ${y}Z`,C.ink):path(`M${x-9} ${y} Q${x} ${y+10} ${x+9} ${y}`,'none');
const face=(x,y,e)=>ellipse(x-15,y,3.5,5,C.ink)+ellipse(x+15,y,3.5,5,C.ink)+ellipse(x-27,y+12,9,5,C.coral)+ellipse(x+27,y+12,9,5,C.coral)+smile(x,y+13,e);
function pip(e='welcome') {
 return ellipse(122,246,70,9,'#23354A18')+ellipse(82,68,23,57,C.cream,C.ink)+ellipse(141,62,22,52,C.cream,C.ink)+ellipse(82,66,10,37,'#F7C9BE')+ellipse(141,61,9,32,'#F7C9BE')
 +ellipse(116,196,49,45,C.cream,C.ink)+ellipse(88,237,28,10,C.cream,C.ink)+ellipse(145,237,28,10,C.cream,C.ink)+path('M77 165 Q115 179 155 165 L161 215 Q118 230 72 214Z',C.teal)+path('M113 179 L113 222 M128 179 L128 222','none','#A8D7C2',2)+ellipse(121,201,4,4,C.gold)
 +ellipse(62,187,16,28,C.cream,C.ink)+ellipse(172,179,15,29,C.cream,C.ink)+ellipse(117,127,61,52,C.cream,C.ink)+path('M105 95 Q117 83 131 96','none','#E5D9BE',3)+face(117,124,e)+path('M112 134 Q117 130 122 134 L117 139Z',C.coral,'none');
}
function tilly(e='welcome') {
 return ellipse(123,244,91,9,'#23354A18')+ellipse(78,229,25,12,C.mint,C.ink)+ellipse(164,229,25,12,C.mint,C.ink)+path('M44 211 Q38 131 112 124 Q182 120 188 211Z',C.gold)+path('M55 195 Q60 146 112 140 Q164 140 175 196Z','#D9B56B','none')
 +path('M104 151 L131 155 L139 181 L117 200 L92 183Z',C.lilac)+path('M58 182 L85 183 L91 210 L53 210Z',C.lilac)+path('M151 169 L177 186 L181 209 L145 209 L142 187Z',C.lilac)+ellipse(184,183,36,33,C.mint,C.ink)+face(187,178,e)+path('M159 206 L175 218 L164 228 L148 213Z',C.coral)+path('M35 210 L22 202 L35 195Z',C.mint);
}
function momo(e='welcome') {
 return ellipse(120,238,76,8,'#23354A12')+path('M54 182 C6 180 11 115 52 110 C49 57 111 51 129 83 C160 44 213 81 201 117 C245 140 218 193 181 190 L59 190Z','#FFFFFF')+path('M35 164 Q64 196 101 178 Q151 200 191 178 Q211 171 217 152 Q222 188 183 192 L60 192 Q38 190 35 164Z',C.lilac,'none')+ellipse(30,181,14,10,'#FFFFFF',C.ink)+ellipse(209,181,14,10,'#FFFFFF',C.ink)+face(124,138,e);
}
function bird(n) {
 const f=[C.teal,C.coral,C.lilac,C.gold][n-1];
 const tail=n===2?path('M52 112 L12 135 L35 96Z',f):n===4?path('M52 92 Q6 64 22 113 L59 126Z',f):'';
 const crest=n===3?path('M74 43 L68 20 L88 33 L98 17 L102 48Z',f):'';
 const badge=n===1?ellipse(120,122,22,22,C.cream,C.ink):n===2?path('M120 97 L145 122 L120 147 L95 122Z',C.cream):n===3?path('M120 96 L145 143 L95 143Z',C.cream):rect(98,100,44,44,9,C.cream,C.ink);
 const numeral=['M117 113 L121 109 L121 133','M114 113 Q121 104 127 113 Q131 120 114 132 L130 132','M114 111 Q134 105 126 120 Q135 134 114 133','M126 133 L126 109 L112 126 L132 126'][n-1];
 return svg(160,160,ellipse(80,148,56,6,'#23354A18')+tail+crest+ellipse(81,91,n===4?48:41,n===2?46:44,f,C.ink)+ellipse(82,106,29,25,C.cream)+path('M66 96 Q46 76 46 108 Q51 125 65 120',f)+ellipse(78,76,4,5,C.ink)+ellipse(101,76,4,5,C.ink)+path('M87 84 L102 88 L88 96Z',C.gold)+path('M62 134 L60 146 M90 134 L92 146','none',C.ink,4)+badge+path(numeral,'none',C.ink,3));
}
const STAR='M50 8 L62 34 L91 38 L70 59 L75 90 L50 76 L25 90 L30 59 L9 38 L38 34Z';
function item(type) {
 let b;
 if(type==='felt-star') b=path(STAR,C.gold)+`<path d="${STAR}" transform="translate(10 10) scale(.8)" stroke="#B9862F" stroke-width="1.5" stroke-dasharray="3 4"/>`+path('M40 31 L45 20','none',C.cream,3);
 else if(type==='fruit-token') b=ellipse(50,52,42,42,'#DFB578',C.ink)+ellipse(50,52,34,34,'#F5D8A7','#B88C55',2)+path('M50 34 C21 22 20 64 38 75 Q50 83 62 74 C82 61 76 22 50 34Z',C.coral)+path('M50 34 Q49 21 57 18','none',C.ink,3)+path('M54 27 Q68 12 77 25 Q65 34 54 27Z',C.mint);
 else if(type==='paper-flower') b=Array.from({length:6},(_,i)=>group(ellipse(50,27,14,20,i%2?C.coral:'#F6C0AF',C.ink),`rotate(${i*60} 50 50)`)).join('')+ellipse(50,50,17,17,C.gold,C.ink)+path('M42 50 L48 55 L58 43','none','#A76B27',2);
 else b=path('M50 7 Q53 7 56 12 L88 45 Q93 50 88 56 L56 89 Q50 96 44 89 L12 56 Q7 50 12 45 L44 12Z',C.lilac)+path('M24 48 L49 22','none','#FFFFFF',4)+path('M23 58 L44 79','none','#B19DD4',3);
 return svg(100,100,ellipse(50,94,34,4,'#23354A14')+b);
}
const inner=s=>s.replace(/<\/?svg[^>]*>/g,'');
const bubble=svg(64,64,ellipse(32,32,27,27,'#DDF4FFAA',C.teal,2)+path('M14 27 Q16 13 30 12','none','#FFFFFF',5)+path('M37 50 Q47 46 50 37','none','#AE95CC',3));
const sun=svg(130,130,Array.from({length:12},(_,i)=>group(path('M65 7 L65 17','none',C.gold,5),`rotate(${i*30} 65 65)`)).join('')+ellipse(65,65,36,36,C.gold));
const cloud=svg(320,90,path('M34 76 C-5 73 10 30 42 36 C48 1 108 4 119 30 C148 8 182 21 187 38 C216 2 266 21 264 45 C302 29 327 77 285 79Z','#FFFFFF'));
const hills=svg(640,140,path('M0 95 Q130 -20 310 79 Q480 -40 640 50 L640 140 L0 140Z',C.mint,'none')+path('M0 123 Q180 32 368 114 Q520 45 640 109 L640 140 L0 140Z','#8CC9AD','none'));
const boothBody=rect(50,74,420,100,12,C.cream,C.ink)+rect(76,94,368,58,8,C.mint,C.ink)+path('M26 77 L72 13 L450 13 L494 77Z',C.cream)+[0,2,4,6].map(n=>path(`M${72+n*54} 14 L${99+n*54} 14 L${100+n*59} 77 L${44+n*59} 77Z`,C.coral,'none')).join('')+rect(31,76,458,18,8,C.coral,C.ink)+rect(57,155,406,20,8,'#D9B779',C.ink);
const booths=svg(520,180,boothBody);
const tree=svg(200,260,path('M88 250 L92 119 L115 119 L120 250Z','#C79B67')+path('M105 163 L68 123 M105 193 L145 148','none','#A57A50',9)+ellipse(64,104,56,57,'#8CC9AD',C.ink)+ellipse(133,102,59,63,C.mint,C.ink)+ellipse(97,62,54,52,'#A4D6B2',C.ink)+ellipse(75,56,9,12,'#CBE7CB')+ellipse(141,88,10,14,'#D1EBD9'));
const bowl=svg(104,104,ellipse(52,84,38,8,'#23354A18')+path('M15 53 Q18 93 52 93 Q88 93 90 53Z',C.teal)+ellipse(52,53,38,13,C.mint,C.ink)+ellipse(52,51,26,7,C.sky)+ellipse(51,30,19,19,'none',C.ink,5)+path('M51 49 L51 67','none',C.ink,6)+ellipse(76,27,8,8,C.sky,C.teal,2));
const basket=svg(72,64,path('M12 28 Q12 1 36 4 Q60 1 60 28','none',C.ink,4)+path('M7 26 L65 26 L59 58 L14 58Z','#D9B779')+path('M19 34 L53 34 M19 44 L53 44 M27 28 L29 56 M46 28 L44 56','none','#A57A50',2));
const bunting=svg(64,32,path('M2 2 Q32 15 62 2','none',C.ink,2)+path('M5 4 L13 26 L24 9Z',C.coral)+path('M26 10 L33 29 L42 10Z',C.gold)+path('M45 9 L55 25 L61 4Z',C.lilac));
const sign=svg(70,90,path('M34 41 L34 87','none','#B88C55',7)+rect(4,7,62,46,12,C.cream,C.ink)+path('M19 28 L49 28 M39 19 L49 28 L39 37','none',C.teal,4));
function panorama(){
 let b=rect(0,0,1200,800,0,C.sky)+ellipse(945,130,59,59,C.gold)+group(inner(cloud),'translate(90 76) scale(.9)')+group(inner(cloud),'translate(734 60) scale(.7)')+path('M0 420 Q180 245 434 420 Q740 252 1200 394 L1200 800 L0 800Z',C.mint,'none')+path('M0 512 Q400 346 750 507 Q1024 397 1200 504 L1200 800 L0 800Z','#93CEAC','none')+path('M480 800 Q580 598 1050 472 L1110 496 Q750 654 721 800Z','#F6E5BC','none')+group(boothBody,'translate(700 340) scale(.75)')+path('M-20 173 Q570 385 1220 151','none',C.ink,3);
 const colors=[C.coral,C.gold,C.lilac,C.cream,C.teal];
 for(let i=0;i<15;i++){const x=i*85,y=171+Math.sin(i/14*Math.PI)*105;b+=path(`M${x} ${y} L${x+53} ${y+13} L${x+20} ${y+67}Z`,colors[i%5]);}
 b+=group(inner(tree),'translate(-54 313) scale(1.48)')+group(pip(),'translate(286 264) scale(1.8)')+group(tilly(),'translate(662 385) scale(1.3)')+group(momo(),'translate(96 284) scale(.85)');
 for(let i=0;i<13;i++){const x=(i*197+37)%1200,y=690+(i%3)*39;b+=path(`M${x} ${y} L${x-5} ${y-21} M${x} ${y} L${x+10} ${y-16}`,'none','#4C9477',3)+ellipse(x-5,y-23,5,5,i%2?C.cream:C.gold);}
 return svg(1200,800,b);
}
const tray=svg(900,340,rect(7,15,886,320,34,'#23354A15')+rect(7,5,886,318,32,C.cream,C.ink)+`<rect x="20" y="18" width="860" height="290" rx="24" stroke="#C6B98E" stroke-width="2" stroke-dasharray="5 7"/>`);
const art={sun,tree,tree2:tree,'garden-sign-1':sign,'garden-sign-2':sign,'garden-sign-3':sign,'garden-sign-4':sign,basket,bunting,'hill-far':hills,booths,cloud,'bubble-bowl':bowl,'garden-patch':svg(70,104,ellipse(35,63,28,34,C.mint,C.ink)),'tree-canopy':svg(150,150,ellipse(75,75,69,65,C.mint,C.ink)),'bubble-station':bowl};
function write(rel,content){const p=resolve(OUT,rel);if(!p.startsWith(OUT+'/')&&!p.startsWith(OUT+'\\'))throw Error('Invalid asset path');mkdirSync(dirname(p),{recursive:true});writeFileSync(p,content);}
// Only this app's generator-owned art directories are replaced.
for(const rel of ['zombies','props','floats','guides','items','garden'])rmSync(resolve(OUT,rel),{recursive:true,force:true});
const types=['felt-star','fruit-token','paper-flower','floating-shape'];
for(const [i,v] of [...ZOMBIE_VARIANTS,BOSS_VARIANT].entries())for(const danger of [false,true])for(const frame of [0,1]){
 const body=i===5?path('M70 9 C-1 9 8 84 45 111 L95 111 C134 81 139 9 70 9Z',C.lilac)+path('M70 9 C34 15 39 83 58 111 M70 9 C105 17 101 82 83 111','none','#A68DBD',3)+path('M47 112 L51 141 L91 141 L94 112','none',C.ink,3)+rect(47,137,49,25,5,'#D9B779',C.ink):group(inner(item(types[i%4])),'translate(2 20)');
 write(zombieFile(v,danger,frame),svg(i===5?140:104,i===5?170:140,body));
}
for(const [name,draw] of Object.entries({pip,tilly,momo}))for(const e of ['welcome','thinking','celebrate'])write(`guides/${name}-${e}.svg`,svg(240,260,draw(e)));
for(let n=1;n<=4;n++)write(`guides/bird-${n}.svg`,bird(n));
for(const type of types)write(`items/${type}.svg`,item(type));
write('items/bubble.svg',bubble);write('garden/panorama.svg',panorama());write('garden/tray.svg',tray);
for(const p of PROPS.filter(p=>p.file.startsWith('props/'))){const name=p.file.slice(6,-4);write(p.file,art[name]??sign);}
writeFileSync(resolve(ROOT,'public/icon.svg'),svg(192,192,rect(0,0,192,192,44,C.mint)+group(pip(),'translate(-6 -8) scale(.86)')));
console.log('Generated original carnival guides, props, garden, bubbles, and app icon.');
