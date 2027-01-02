'use strict';
// Local coordinates in metres. Keep the original entrance and arena sockets
// so quests, gate, boss camera and floor transitions can use the same anchors.
globalThis.DUNGEON = (() => {
  const themes = ['Mossfall Ruins','Cinder Galleries','Rimeglass Hollows','The Starless Vault','Dawnspire Depths'];
  const tiers=['Common','Rare','Legendary'];
  function generate(seed,floor){
    let n=seed>>>0;
    const random=()=>{n=(n+0x6d2b79f5)|0;let v=Math.imul(n^n>>>15,1|n);v^=v+Math.imul(v^v>>>7,61|v);return ((v^v>>>14)>>>0)/4294967296};
    const int=m=>Math.floor(random()*m),sign=()=>int(2)?1:-1;
    const roll=random(),tier=roll<.7?0:roll<.95?1:2;
    const pool=['Darkness',null,'Monster nest','Treasure hoard','Elite guardians'];
    const mods=Array.from({length:2+int(2)},()=>pool.splice(int(pool.length),1)[0]);
    const has=m=>mods.includes(m), side=sign(), x=-side*(3+int(7)), y=sign()*(3+int(7));
    const turn=side*(27+int(11)), approach=sign()*(2+int(7));
    const at=[[0,3,4.8,6],[sign()*int(7),-10,3.7,6],[x,-26+int(3),9+random(),9],
      [turn,-48,5,8],[y,-68-int(3),9+random(),10],[approach,-84,4,6],[0,-114,24,16.5],
      [turn,-27+int(4),5.6,8],[turn,-68-int(4),5.6,8]];
    const links=[[0,1],[1,2],[2,7],[7,3],[3,8],[8,4],[4,5],[5,6]],rooms=[],packs=[],loot=[];
    const offset=sign()*(.85+random()*.5);
    const makePit=(south,name,lateral,distances,upper=false)=>{
      // Signed travel makes paired stones approach each other, then separate.
      const widths=upper?[1.85,1.48,1.6,1.95,1.55,1.5,1.72]:[2.05,1.65,1.88,2.1,1.65,1.85,1.95];
      const depths=upper?[1.65,1.65,1.52,1.85,1.55,1.6,1.65]:[1.9,1.8,1.75,1.95,1.7,1.75,1.85];
      const travel=upper?[0,.86,-.86,0,-1.28,1.28,0]:[0,.78,0,0,-.82,0,0];
      const north=south-30;
      const steps=lateral.map((offsetFromCenter,i)=>{
        const x=turn+offsetFromCenter*Math.sign(offset);
        return {x,baseX:x,z:south-distances[i],y:Math.min(i+1,lateral.length-i)*.65,
          w:widths[i],d:depths[i],moving:travel[i]!==0,
          amplitude:travel[i]*Math.sign(offset),rate:(upper?1.38:1.05)+(i>=4?.22:0)};
      });
      return {x:turn,south,north,name,steps};
    };
    const pit=makePit(-40,'Broken span',[1.7,-1.4,-2.2,.9,2.1,-1.15,.8],
      [3.8,7.2,11.4,14.8,19.1,22.6,26.2]);
    const pits=[pit,makePit(pit.north-5,'Upper crossing',[-1.6,.9,2.25,-.9,-2.05,1.95,-.7],
      [3.6,7.7,11.1,15,18.6,22.7,26.4],true)];
    const shift=z=>z<=-40?z-58:z;
    at.forEach(point=>point[1]=shift(point[1]));
    at[3]=[turn,pit.north-2.5,5,10];
    const room=(id,type)=>{let [x,z,r]=at[id];const o={id,x,z,r,type};rooms.push(o);return o};
    const branch=(from,s,type)=>{
      const [x,z]=at[from],id=at.length;
      at.push([x+s*16,z+int(5)-2,type==='Hidden cache'?2.6:3.4,5.7],[x+s*(29+int(5)),z+int(7)-3,7.4+random(),8]);
      links.push([from,id],[id,id+1]);return room(id+1,type);
    };
    room(0,'Entrance');const first=room(2,'Patrol'),second=room(4,'Guard post');
    const vault=branch(2,-side,'Hidden cache'),champ=branch(4,-side,'Champion');
    room(3,'Crossing rest');
    room(7,int(2)||tier||has('Treasure hoard')?'Treasury':'Lookout');
    room(8,int(2)||tier===2?'Elite patrol':'Landing');
    const gates=[{x:turn,z:-36,rooms:[first.id],label:'Patrol'},
      {x:approach,z:shift(-84),rooms:[second.id,champ.id],label:'Guard post and Champion'}];
    room(6,'Guardian');
    for(const r of rooms){
      const major=r===champ,elite=r.type==='Elite patrol',combat=r===vault||r.type==='Treasury'||r===first||r===second||major||elite;
      if(combat){
        const count=major?1:2+int(2)+(has('Monster nest')?1:0);
        const angle=random()*6.283;
        for(let j=0;j<count;j++){
          const t=angle+6.283*j/count,l=major?0:r.r*.45;
          packs.push({roomId:r.id,x:r.x+Math.sin(t)*l,z:r.z+Math.cos(t)*l,rank:major?2:elite||random()<.09+tier*.14+(has('Elite guardians')?.29:0)?1:0});
        }
      }
      if(r===vault||major||r.type==='Treasury'||(r===second&&has('Treasure hoard')))
        loot.push({roomId:r.id,x:r.x+sign()*1.5,z:r.z-2,guard:major});
    }
    // Append after the other rolls to preserve existing room and pack IDs.
    const angle=random()*.48,pillars=10+int(5);
    const mode=int(3), hand=sign(), ledge=rooms.find(r=>r.id===3);
    const spikes=[];
    ledge.type=['Spike crossing','Crossing ambush','Trapped ambush'][mode];
    if(mode!==1){
      for(const dx of (mode===0?[-2.7,-1.25,.2,2.8]:[-2.85,2.85])){
        spikes.push({x:turn+hand*dx,z:ledge.z+(random()-.5)*.85});
      }
    }
    if(mode!==0){
      for(const side of [-1,1])packs.push({roomId:3,x:turn+side*(1.45+random()*.3),
        z:ledge.z-.8+random()*.5,rank:0,boar:side===hand});
    }
    return {spikes,pit,pits,gates,seed,floor,name:themes[floor],tier,rarity:tiers[tier],mods:mods.filter(Boolean),has,at,links,rooms,packs,loot,angle,pillars};
  }
  const stoneX=(step,time)=>step.baseX+step.amplitude*Math.sin(time*step.rate);
  const radius=.30, thickness=1.35, bodyHeight=1.78;
  // Resolve horizontal travel in increments smaller than the foot radius.
  // Project onto the contact normal so diagonal movement slides along the face.
  function blockSides(pit,p,originX,originZ,offset){
    const dx=p.x-originX,dz=p.z-originZ;
    const count=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.09));
    let x=originX,z=originZ-offset;
    for(let i=1;i<=count;i++){
      x+=dx/count; z+=dz/count;
      for(const s of pit.steps){
        if(p.y>=s.y-1e-6 || p.y+bodyHeight<=s.y-thickness)continue;
        const cx=s.x-(s.travel||0)*(1-i/count);
        const a=x-cx,b=z-s.z,w=s.w/2,d=s.d/2;
        const nx=a-Math.max(-w,Math.min(w,a)),nz=b-Math.max(-d,Math.min(d,b));
        const r=Math.hypot(nx,nz);
        if(r>=radius)continue;
        if(r>0){
          x+=nx*((radius+.00001)/r-1);
          z+=nz*((radius+.00001)/r-1);
        }else if(w-Math.abs(a)<d-Math.abs(b)){
          x=cx+(a<0?-1:1)*(w+radius+.00001);
        }else z=s.z+(b<0?-1:1)*(d+radius+.00001);
      }
    }
    p.x=x;p.z=z+offset;
  }
  function blockCeiling(pit,p,before,offset){
    if(!pit||p.y<=before)return;
    for(const s of pit.steps){
      const limit=s.y-thickness-bodyHeight;
      if(before>limit||p.y<limit)continue;
      const dx=Math.max(0,Math.abs(p.x-s.x)-s.w/2);
      const dz=Math.max(0,Math.abs(p.z-offset-s.z)-s.d/2);
      if(dx*dx+dz*dz<radius*radius){p.y=limit;p.vy=0;}
    }
  }
  // Test a round footprint against the rendered rectangles, including moving stones.
  function surface(pit,x,z,feet=Infinity){

    if(z>=pit.south-radius)return 0;
    if(z<=pit.north+radius)return pit.steps.length+1;
    let hit=-1;
    for(const [i,p] of pit.steps.entries()){
      const dx=Math.max(0,Math.abs(x-p.x)-p.w/2);
      const dz=Math.max(0,Math.abs(z-p.z)-p.d/2);
      const dist=dx*dx+dz*dz;
      if(dist<=radius*radius+1e-9 && p.y<=feet+.22 && (hit<0||p.y>pit.steps[hit-1].y))hit=i+1;
    }
    return hit;
  }
  function roll(run,id){
    let n=(run.seed^Math.imul(id+1,0x9e3779b1))>>>0;
    const rnd=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
    const bonus=run.tier*.06+(run.loot[id].guard?.12:0);
    const gear=rnd()<.32+bonus,trait=rnd()<.12+bonus,coins=rnd()<.62||(!gear&&!trait);
    return {gear,trait,coins:coins?(run.floor+1)*(15+15*run.tier+(run.loot[id].guard?20:0)+Math.floor(rnd()*16)):0,rnd};
  }
  return {generate,stoneX,surface,roll,blockSides,blockCeiling,thickness};
})();
