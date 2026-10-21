/** Sunny garden board. Legacy export and object names are retained as test/API aliases. */
import { DEFENSE_Y, GAME_H, GAME_W } from '../../data/defaults.js';
const COLORS=[0x176b60,0x9b4935,0x6f559a,0x8b681c];
export class GardenBackdrop {
 constructor(scene){this.scene=scene;this.highContrast=scene.highContrast;this.still=scene.session.settings.reducedMotion;}
 image(key,x,y,w,h,depth){return this.scene.add.image(x,y,key).setDisplaySize(w,h).setDepth(depth);}
 draw(){
  const s=this.scene,hc=this.highContrast;
  s.add.rectangle(GAME_W/2,GAME_H/2,GAME_W,GAME_H,hc?0x000000:0xddf4ff).setDepth(-50);
  if(!hc){
   this.image('moon',GAME_W-100,75,100,100,-49);
   this.image('cloud',230,52,260,74,-48);this.image('cloud',830,40,220,62,-48);
   this.image('hill-far',GAME_W/2,150,GAME_W,130,-45);
   if(s.session.kind !== 'count') this.image('village',GAME_W/2,111,300,104,-44);
  }
  s.add.rectangle(GAME_W/2,(GAME_H+147)/2,GAME_W,GAME_H-147,hc?0x111111:0xd9ebc9).setDepth(-40).setName('graveyard-ground');
  const paths=s.add.graphics().setDepth(-35).setName('zombie-walking-paths');
  for(let i=0;i<s.players;i++){
   const v=s.viewport(i);
   paths.fillStyle(hc?0x181818:0xf8efcf,1).fillRoundedRect(v.x+12,158,v.w-24,DEFENSE_Y-158,24);
   paths.lineStyle(2,hc?0xffffff:0xb8c9a2,hc?.4:.6).strokeRoundedRect(v.x+12,158,v.w-24,DEFENSE_Y-158,24);
  }
  if(!hc){
   this.image('tree',26,155,120,156,-30);this.image('tree2',GAME_W-25,148,115,150,-30);
   for(let i=0;i<12;i++)this.image('bat',i*112+30,18+Math.sin(i/11*Math.PI)*27,110,55,-29);
  }
  const ribbon=s.add.graphics().setDepth(-10).setName('defense-wall');
  ribbon.fillStyle(hc?0x000000:0xa3c7a3).fillRect(0,DEFENSE_Y,GAME_W,GAME_H-DEFENSE_Y);
  ribbon.lineStyle(5,hc?0xffffff:0x176b60).lineBetween(0,DEFENSE_Y,GAME_W,DEFENSE_Y);
  for(let i=0;i<s.players;i++){
   const v=s.viewport(i),c=s.cannonPos(i),size=s.players===4?62:82;
   this.image('turret-top',c.x,c.y,size,size,-6).setName(`player-${i+1}-turret`);
   if(s.players>1)this.image(`bird-${i+1}`,v.x+36,DEFENSE_Y+40,58,58,-5);
  }
  if(s.players>1){
   const div=s.add.graphics().setDepth(-4).setName('arena-dividers');
   for(let i=1;i<s.players;i++){
    const x=GAME_W*i/s.players;
    div.lineStyle(i===s.players/2?5:2,hc?0xffffff:COLORS[i],hc?1:.7).lineBetween(x,60,x,GAME_H);
   }
  }
 }
}
export const GraveyardBackdrop=GardenBackdrop;
export function drawGraveyardBackdrop(scene){const backdrop=new GardenBackdrop(scene);backdrop.draw();return backdrop;}
