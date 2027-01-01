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
    const pit={x:turn,south:-40,north:-56,steps:[-43.4,-48,-52.6].map((z,i)=>({
      x:turn+(i===1?-offset:offset),z,w:3.3,d:3
    }))};
    const room=(id,type)=>{let [x,z,r]=at[id];const o={id,x,z,r,type};rooms.push(o);return o};
    const branch=(from,s,type)=>{
      const [x,z]=at[from],id=at.length;
      at.push([x+s*16,z+int(5)-2,type==='Hidden cache'?2.6:3.4,5.7],[x+s*(29+int(5)),z+int(7)-3,7.4+random(),8]);
      links.push([from,id],[id,id+1]);return room(id+1,type);
    };
    room(0,'Entrance');const first=room(2,'Patrol'),second=room(4,'Guard post');
    const vault=branch(2,-side,'Hidden cache'),champ=branch(4,-side,'Champion');
    room(3,'Broken span');
    room(7,int(2)||tier||has('Treasure hoard')?'Treasury':'Lookout');
    room(8,int(2)||tier===2?'Elite patrol':'Landing');
    const gates=[{x:turn,z:-36,rooms:[first.id],label:'Patrol'},
      {x:approach,z:-84,rooms:[second.id,champ.id],label:'Guard post and Champion'}];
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
    return {pit,gates,seed,floor,name:themes[floor],tier,rarity:tiers[tier],mods:mods.filter(Boolean),has,at,links,rooms,packs,loot,angle:random()*.48,pillars:10+int(5)};
  }
  // -1 is empty space. Only a neighbouring surface can catch a jump.
  function surface(pit,x,z){
    if(z>=pit.south)return 0;
    if(z<=pit.north)return pit.steps.length+1;
    return pit.steps.findIndex(p=>Math.abs(x-p.x)<=p.w/2&&Math.abs(z-p.z)<=p.d/2)+1||-1;
  }
  function roll(run,id){
    let n=(run.seed^Math.imul(id+1,0x9e3779b1))>>>0;
    const rnd=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
    const bonus=run.tier*.06+(run.loot[id].guard?.12:0);
    const gear=rnd()<.32+bonus,trait=rnd()<.12+bonus,coins=rnd()<.62||(!gear&&!trait);
    return {gear,trait,coins:coins?(run.floor+1)*(15+15*run.tier+(run.loot[id].guard?20:0)+Math.floor(rnd()*16)):0,rnd};
  }
  return {generate,surface,roll};
})();
