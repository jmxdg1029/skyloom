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
    const has=m=>mods.includes(m);
    // Two mazes, one either side of the double crossing. The floor boss waits
    // beyond the second gate, more than a room's width from any other path.
    const turn=sign()*random()*34, exitZ=-52-random()*7, pitZ=exitZ-4, landZ=pitZ-65;
    const lastZ=landZ-52-random()*6, arenaX=sign()*random()*18, approach=arenaX+sign()*(2+int(6));
    const at=[[0,3,4.8,6],[sign()*random()*5,-11,3.7,6],null,[turn,landZ+32.5,5,10],null,
      [approach,lastZ,4,6],[arenaX,lastZ-30,24,16.5],[turn,exitZ+8.5,5.6,8],[turn,landZ-8,5.6,8]];
    const links=[[0,1],[7,3],[3,8],[5,6]],rooms=[],packs=[],loot=[];
    const gap=4; // rock between passages that do not meet
    const closestOn=(p,a,b)=>{
      const x=b[0]-a[0],z=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*z)/(x*x+z*z||1)));
      return Math.hypot(a[0]+x*t-p[0],a[1]+z*t-p[1]);
    };
    // A tunnel from a to b that leaves every other room and tunnel alone.
    // near and far: the z its half of the cave has to stay between.
    const dig=(a,b,ids,tunnels,near,far)=>{
      const A=at[a],B=at[b],length=Math.hypot(B[0]-A[0],B[1]-A[1]);
      const t=.38+random()*.24,sway=(random()-.5)*Math.min(22,length*.7);
      const bend=[A[0]+(B[0]-A[0])*t+(B[1]-A[1])/length*sway,A[1]+(B[1]-A[1])*t-(B[0]-A[0])/length*sway];
      const r=3.3+random()*.7;
      if(Math.abs(bend[0])>46||bend[1]+r>near||bend[1]-r<far)return null;
      const path=[];
      for(const [p,q] of [[A,bend],[bend,B]]){
        const n=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/1.5));
        for(let i=0;i<=n;i++)path.push([p[0]+(q[0]-p[0])*i/n,p[1]+(q[1]-p[1])*i/n]);
      }
      for(const id of ids)if(id!==a&&id!==b&&path.some(p=>Math.hypot(p[0]-at[id][0],p[1]-at[id][1])<at[id][2]+r+gap))return null;
      // The way in from daylight runs alongside the first stretch.
      if(ids.includes(1)&&path.some(p=>closestOn(p,at[0],at[1])<4+r+gap&&Math.hypot(p[0]-at[1][0],p[1]-at[1][1])>at[1][2]+10))return null;
      for(const old of tunnels){
        const shared=[a,b].filter(id=>id===old.a||id===old.b);
        if(shared.length===2)return null;
        const meet=shared.length?at[shared[0]]:null;
        for(const p of path){
          if(meet&&Math.hypot(p[0]-meet[0],p[1]-meet[1])<meet[2]+10)continue;
          if(old.path.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<r+old.r+gap))return null;
        }
      }
      return {a,b,r,bend,path};
    };
    // fixed: rooms already in place. wanted: [id, radius, roof] to scatter.
    // Draws again until every room can be reached, so no layout is ever broken.
    const maze=(fixed,wanted,last,near,far)=>{
      for(;;){
        for(const [id,r,h] of wanted){
          at[id]=null;
          for(let tries=0;tries<50&&!at[id];tries++){
            const p=[(random()*2-1)*(46-r),far+r+random()*(near-far-2*r),r,h];
            const others=[...fixed,...wanted.map(w=>w[0]),...last].filter(o=>o!==id&&at[o]);
            if(others.every(o=>Math.hypot(p[0]-at[o][0],p[1]-at[o][1])>r+at[o][2]+gap+1))at[id]=p;
          }
          if(!at[id])break;
        }
        const ids=[...fixed,...wanted.map(w=>w[0]),...last];
        if(ids.some(id=>!at[id])){for(const [id] of wanted)at[id]=null;continue;}
        const pairs=[];
        ids.forEach((a,i)=>ids.slice(i+1).forEach(b=>{
          pairs.push([a,b,Math.hypot(at[a][0]-at[b][0],at[a][1]-at[b][1])*(.55+random()*.9)]);
        }));
        pairs.sort((a,b)=>a[2]-b[2]);
        const tunnels=[],group=new Map(ids.map(id=>[id,id]));
        const connect=([a,b])=>{
          // Only one way leads to the second gate, and nothing lies beyond it but the boss.
          if(b===5&&tunnels.some(t=>t.b===5))return false;
          for(let i=0;i<4;i++){
            const tunnel=dig(a,b,ids,tunnels,near,far);
            if(tunnel){tunnels.push(tunnel);return true;}
          }
          return false;
        };
        for(const pair of pairs){
          if(pair[1]===5)continue;
          const from=group.get(pair[0]),to=group.get(pair[1]);
          if(from!==to&&connect(pair))for(const id of ids)if(group.get(id)===from)group.set(id,to);
        }
        if(ids.includes(5)&&pairs.some(pair=>pair[1]===5&&connect(pair)))group.delete(5);
        if(new Set(group.values()).size>1){for(const [id] of wanted)at[id]=null;continue;}
        // Sometimes a second way round.
        let loops=int(3);
        for(const pair of pairs)if(loops&&!tunnels.some(t=>t.a===pair[0]&&t.b===pair[1])&&connect(pair))loops--;
        return tunnels;
      }
    };
    const vaultId=9,champId=10,sideRooms=[];
    const extra=(count)=>Array.from({length:count},()=>{
      const id=11+sideRooms.length;sideRooms.push(id);return [id,4.6+random()*1.6,6.5];
    });
    const halves=[
      maze([1,7],[[2,9+random(),9],[vaultId,7.4+random(),8],...extra(1+int(2))],[],-7,exitZ+2),
      maze([8],[[4,9+random(),9],[champId,7.4+random(),8],...extra(1+int(2))],[5],landZ-2,lastZ+1)];
    for(const tunnels of halves)for(const {a,b,r,bend} of tunnels){
      const id=at.length;at.push([...bend,r,5.8]);links.push([a,id],[id,b]);
    }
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
    const pit=makePit(pitZ,'Broken span',[1.7,-1.4,-2.2,.9,2.1,-1.15,.8],
      [3.8,7.2,11.4,14.8,19.1,22.6,26.2]);
    const pits=[pit,makePit(pit.north-5,'Upper crossing',[-1.6,.9,2.25,-.9,-2.05,1.95,-.7],
      [3.6,7.7,11.1,15,18.6,22.7,26.4],true)];
    const room=(id,type)=>{let [x,z,r]=at[id];const o={id,x,z,r,type};rooms.push(o);return o};
    room(0,'Entrance');const first=room(2,'Patrol'),second=room(4,'Guard post');
    const vault=room(vaultId,'Hidden cache'),champ=room(champId,'Champion');
    room(3,'Crossing rest');
    room(7,int(2)||tier||has('Treasure hoard')?'Treasury':'Lookout');
    room(8,int(2)||tier===2?'Elite patrol':'Landing');
    const gates=[{x:turn,z:exitZ,rooms:[first.id],label:'Patrol'},
      {x:approach,z:lastZ,rooms:[second.id,champ.id],label:'Guard post and Champion'}];
    for(const id of sideRooms)room(id,int(3)?'Side cave':'Lair');
    room(6,'Guardian');
    for(const r of rooms){
      const major=r===champ,elite=r.type==='Elite patrol',combat=r===vault||r.type==='Treasury'||r.type==='Lair'||r===first||r===second||major||elite;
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
