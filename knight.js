// Blender export in game axes. Each plate follows one bone, so every
// soldier can share one vertex buffer and draw with a separate ink pass.
window.KNIGHT = (() => {
  const T = window.THREE, [rig, scale, packed, triangles] = window.KNIGHT_DATA;
  let geometry;
  function build() {
    const bytes = Uint8Array.from(atob(packed), c => c.charCodeAt(0));
    const data = new DataView(bytes.buffer), count = bytes.length / 14;
    const pos = new Float32Array(3*count), normals = new Float32Array(3*count);
    const finish = new Float32Array(count), colors = new Float32Array(3*count), indices = new Uint16Array(4*count), weights = new Float32Array(4*count);
    for (let i=0, p=0; i<count; i++, p+=14) {
      for (let j=0; j<3; j++) {
        pos[3*i+j] = data.getInt16(p+2*j,true)/10000;
        normals[3*i+j] = data.getInt8(p+6+j)/127;
        colors[3*i+j] = (bytes[p+9+j]/255)**2.2;
      }
      indices[4*i] = bytes[p+12];
      weights[4*i] = 1;
      const id = bytes[p+13];
      finish[i] = id === 11 ? 3 : id===5 || id===6 ? 2 : id===9 ? 1 : id===10 ? 4 : 0;
    }
    const geo = new T.BufferGeometry();
    for (const [key, values, n] of [['position',pos,3],['normal',normals,3],['color',colors,3],['skinIndex',indices,4],['skinWeight',weights,4]])
      geo.setAttribute(key,new T.BufferAttribute(values,n));
    geo.setIndex(new T.BufferAttribute(new Uint16Array(Uint8Array.from(atob(triangles),c=>c.charCodeAt(0)).buffer),1));
    geo.setAttribute('finish',new T.BufferAttribute(finish,1));
    geo.userData.keep = true;
    return geo;
  }
  function make() {
    const g = new T.Group(), b = new T.Group(), bones = {};
    g.add(b);
    const mat = new T.MeshStandardMaterial({ vertexColors:true, roughness:.52, metalness:.12 });
    // Rest-space grain stays fixed to moving plates, woven cloth and wool.
    mat.onBeforeCompile = shader => {
      shader.vertexShader = 'attribute float finish; varying vec4 vPlate;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vPlate = vec4(position,finish);`);
      shader.fragmentShader = `varying vec4 vPlate;
        float fleck(vec3 p) {
          p=fract(p*.1031); p+=dot(p,p.yzx+33.33);
          return fract((p.x+p.y)*p.z);
        }
        float grain(vec3 p) {
          vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          vec3 x=vec3(1,0,0),y=x.zxy,z=x.yzx;
          return mix(mix(mix(fleck(i),fleck(i+x),f.x),mix(fleck(i+y),fleck(i+y+x),f.x),f.y),
            mix(mix(fleck(i+z),fleck(i+z+x),f.x),mix(fleck(i+y+z),fleck(i+z+y+x),f.x),f.y),f.z);
        }
      `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float cloth = step(1.5,vPlate.w), fleece = step(2.5,vPlate.w);
        vec3 p=vPlate.xyz;
        float fine = 1.-smoothstep(.001,.009,length(fwidth(p)));
        float textureValue = grain(p*vec3(41.,18.,41.))-.5;
        float thread = sin(p.y*1300.)*sin((p.x+p.z)*1000.);
        diffuseColor.rgb *= 1. + textureValue*mix(.085,.26,cloth) + fine*(.05*thread*cloth+.28*fleece*(grain(p*220.)-.5));
      `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor = mix(.355,.84,step(.5,vPlate.w))+.12*textureValue;
      `).replace('#include <output_fragment>',`
        vec3 eyeDir=normalize(vViewPosition);
        float edge=1.-max(0.,dot(normal,eyeDir));
        float key=dot(normal,normalize(vec3(-.48,.78,.48)));
        vec3 tint=mix(vec3(.66,.65,.78),vec3(1.08,1.045,1.),smoothstep(.06,.18,key));
        outgoingLight=outgoingLight*tint+diffuseColor.rgb*vec3(.078,.084,.11);
        outgoingLight+=diffuseColor.rgb*smoothstep(.59,.74,edge)*(.09+.13*fleece);
        outgoingLight+=vec3(.115,.104,.09)*smoothstep(.93,.965,dot(normal,normalize(eyeDir+vec3(-.6,.74,.2))))*(1.-step(.5,vPlate.w));
        if(vPlate.w>3.5) outgoingLight=diffuseColor.rgb*.36+totalEmissiveRadiance;
        #include <output_fragment>`);
    };
    const mesh = new T.SkinnedMesh(geometry ||= build(),mat);
    b.add(mesh);
    for (const [name,[parent,at]] of Object.entries(rig)) {
      const joint = bones[name] = new T.Bone();
      joint.name = name;
      joint.position.fromArray(at);
      if (parent) joint.position.sub(new T.Vector3().fromArray(rig[parent][1]));
      joint.position.multiplyScalar(scale);
      (bones[parent] || mesh).add(joint);
    }
    mesh.bind(new T.Skeleton(Object.values(bones)));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const ink = new T.SkinnedMesh(geometry,window.CEL.ink(T,1.15,0x281f30));
    ink.bind(mesh.skeleton,mesh.bindMatrix);
    ink.frustumCulled=false;
    ink.userData.fx=1;
    b.add(ink);
    const rotate = (name,x,y=0,z=0) => bones[name].rotation.set(x,y,z,'YXZ');
    let last, phase = 0, lastX, lastZ, lag=0, velocity=0;
    const smooth = t => t*t*(3-2*t);
    const acos = v => Math.acos(Math.max(-1,Math.min(1,v)));
    // Solve hip and knee in the sagittal plane from the actual bind offsets.
    const thigh = Math.hypot(57,10), shin = Math.hypot(62,10);
    const upperRest = Math.atan2(-10,57), lowerRest = Math.atan2(10,62);
    function plant(s,down,forward,lift) {
      const y = down-lift, d=Math.hypot(y,forward);
      const a = Math.atan2(-forward,y) - acos((thigh*thigh+d*d-shin*shin)/(2*thigh*d));
      const b = acos((d*d-thigh*thigh-shin*shin)/(2*thigh*shin));
      rotate('Thigh'+s,a-upperRest);
      rotate('Shin'+s,b+upperRest-lowerRest);
      rotate('Foot'+s,lowerRest-a-b,s*.12);
    }
    const rot=rotate, bRoot=b, pi=Math.PI, strike=1.65, cl=x=>Math.max(0,Math.min(1,x));
    const ease=x=>smooth(cl(x)), mix=(x,y,t)=>x+(y-x)*t, V=(...v)=>new T.Vector3(...v);
    const chain=['Pelvis','Spine','Chest','Arm-1','Fore-1','Fist-1'];
    const axis=V(-.92,-.39,.1).normalize(),dir=V(),q=new T.Quaternion();
    function attackPose(t,index){
     const a=index===0,b=index===1,c=index===2;
     const wind=ease((t-.38)/.83),swing=ease((t-1.22)/(b?.515:.61)),recover=ease((t-1.98)/.96);
     const hold=wind*(1-recover),prep=hold*(1-swing),hit=hold*swing;
     const jump=cl((t-.98)/.67),air=b?4*jump*(1-jump):0;
     const dash=ease((t-1.23)/.47),run=c?Math.sin(dash*pi):0;
     const crouch=(b?ease((t-.48)/.43)*(1-ease((t-.92)/.21))+.98*ease((t-1.53)/.13)*(1-recover):.49*prep+.75*hit);
     const turn=a?(-.95*prep+1.12*hit):c?(-.49*prep+.65*hit):-.08*hold;
     bRoot.position.y=air*.68;
     const down=115-crouch*24-air*10+Math.sin(t*3)*.8;
     bones.Pelvis.position.y=(down+23)*.0076;
     rot('Spine',.10+.31*crouch+.39*run-.27*air,turn*.41);
     rot('Chest',.04+.33*hit*(b?1:.3)-.22*prep*(b?1:0),turn*.59-.14,.06-.15*hit);
     rot('Helm',-.06-.28*crouch-.18*run,-.79*turn+.16,-.06);
     rot('Arm-1',-.27-(b?2.19:.33)*prep-(b?.28:c?1.42:.84)*hit,-.13*prep,-.2-(b?.31:.89)*prep+.52*hit);
     rot('Fore-1',-.24-.38*prep-.15*hit,0,.16+.26*hit);
     rot('Arm1',.18-(b?1.47:1.08)*prep+(c?1:.44)*hit,0,.24+.51*hit);
     rot('Fore1',-.45-.44*prep,0,-.35-.49*prep);
     const drag=Math.sin(18*(t-strike))*Math.exp(-5*Math.abs(t-strike))*ease((t-1.47)/.22);
     for(const s of [-1,1]){
      const u=Math.acos(cl((down-18*air)/121)),stride=s*(run*.91+air*.43);
      rot('Thigh'+s,.17-u+stride,0,s*.04);
      rot('Shin'+s,2*u-.335+.44*run);
      rot('Foot'+s,.165-u-stride,s*.16);
      rot('Mantle'+s,-.47*prep,0,s*(.07+.37*prep));
      rot('Tail'+s,.17+.64*run+.43*air+.2*hit+.12*Math.sin(t*4+s)+.29*drag,turn*.33,s*.2+.14*turn);
      rot('Crest'+s,.04*Math.sin(t*4+s)-.17*prep+.24*drag,0,s*.045);
     }
     rot('Tabard',-.25-.32*crouch-.55*run-.22*air,0,turn*.17);
     // Aim the shaft from the animated hand, so the trail always follows the mace head.
     const az=a?mix(-1.96,1.27,swing):b?-.02:mix(-.96,.55,swing);
     const el=a?mix(.29,-.19,swing):b?mix(2.11,-.82,swing):mix(-.76,.97,swing);
     dir.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el));
     dir.lerp(V(-.85,-.36,.38),1-hold).normalize();
     // Keep the swing in local space regardless of the enemy's facing.
     q.identity();
     for (const name of chain) q.multiply(bones[name].quaternion);
     q.invert();
     bones.Mace.quaternion.setFromUnitVectors(axis,dir.clone().applyQuaternion(q));
    
    }
    
    // The ribbon follows the weapon arc, sampled at fixed intervals even at low FPS.
    const ribbonGeo=new T.BufferGeometry(), points=new T.BufferAttribute(new Float32Array(18*6),3), ids=[];
    for(let j=0;j<17;j++){const k=2*j;ids.push(k,k+1,k+2,k+1,k+2,k+3)}
    ribbonGeo.setAttribute('position',points); ribbonGeo.setIndex(ids);
    const ribbon=new T.Mesh(ribbonGeo,new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));
    ribbon.frustumCulled=false; ribbon.userData.fx=1; ribbon.visible=false; b.add(ribbon);
    const local=new T.Matrix4(), tip=V();
    function strikePose(t,index){
      if(t>1.25 && t<2.05){
        ribbon.visible=true;
        ribbon.material.color.setHex([0xffc849,0xff6a39,0x52dbff][index]);
        ribbon.material.opacity=.75*ease((t-1.25)/.27)*(1-ease((t-1.75)/.3));
        for(let j=0;j<18;j++){
          const f=j/17;
          attackPose(t-.29*(1-f),index);
          local.identity();
          for(const name of chain){const joint=bones[name];joint.updateMatrix();local.multiply(joint.matrix)}
          tip.copy(bones.Mace.position).applyMatrix4(local);
          for(let i=0;i<2;i++){
            const r=.91-i*f*.26;
            points.setXYZ(j*2+i,tip.x+dir.x*r,tip.y+dir.y*r,tip.z+dir.z*r);
          }
        }
        points.needsUpdate=true;
      }
      attackPose(t,index);
    }
    let attackTime=0;
    function anim(t,ws,moving) {
      const dt = last == null ? 0 : Math.min(.08,t-last);
      last=t;
      const distance = lastX==null ? 0 : Math.hypot(this.x-lastX,this.z-lastZ);
      lastX=this.x; lastZ=this.z;
      const stride = this.aggro ? .73 : .43;
      ribbon.visible=false;
      if (this.stag>0) attackTime=0;
      else if (this.wind>0 || this.charge) attackTime=.49;
      else attackTime=Math.max(0,attackTime-dt);
      if (attackTime>0) {
        const index=this.w0===.66 ? 1 : this.w0===.58 ? 2 : 0;
        const contact=index===1?1.69:1.65;
        const frame=this.wind>0 ? mix(.38,contact,cl(1-this.wind/this.w0))
          : this.charge ? 1.65+.23*cl(1-this.charge.d/.19)
          : mix(index===2?1.88:contact,2.94,1-attackTime/.49);
        strikePose(frame,index);
        return;
      }
      phase += Math.min(.25,distance)/(2*stride);
      const step = Math.cos(phase*2*Math.PI)*moving, breath = Math.sin(t*2.7);
      const left=Math.max(0,this.wind), recovery=this.rel || 0;
      const lead=smooth(Math.min(1,left/.19));
      const w=ws*lead, hit=left ? ws*(1-lead) : smooth(Math.min(1,recovery*1.32));
      const sweep=hit*(1.8-hit)+.37*Math.sin(recovery*Math.PI)*hit;
      const run=moving*(this.aggro?1:.45);
      // Damped drag on the soft parts, integrated in short steps.
      for(let remaining=dt;remaining>0;remaining-=1/120){
        const h=Math.min(remaining,1/120);
        velocity+=((hit-w-lag)*168-17*velocity)*h;
        lag+=velocity*h;
      }
      const down=116+1.1*breath-10*w-8*hit-12*step*step-3*run;
      bones.Pelvis.position.y=(down+23)*scale;
      rotate('Spine',.08+.16*run-.12*w+.18*hit,.1*step);
      rotate('Chest',.035+.02*breath,-.12-.52*w+.7*sweep,.035);
      rotate('Helm',.02+.02*Math.sin(2*t),.12+.4*w-.53*sweep-.08*step,-.06);
      rotate('Arm-1',-.25-.65*w-.48*hit-.29*step,0,-.27-.35*w+.5*hit);
      rotate('Fore-1',-.19-.47*w,0,.23);
      rotate('Mace',.1,.42-.58*w+1.25*sweep,-.04-.64*w+.45*hit);
      rotate('Arm1',.24+.5*hit+.45*step,0,.21);
      rotate('Fore1',-.49-.4*w-.26*run,0,-.34);
      rotate('Tabard',-.17-.25*Math.abs(step)-.12*lag,0,.09*step);
      for (const s of [-1,1]) {
        const cycle=(phase+(s===1?.5:0))%1, swing=cycle>.5;
        const u=swing ? 2*cycle-1 : 2*cycle;
        const forward=(swing?smooth(u)-.5:.5-u)*stride*moving/scale;
        const lift=swing?Math.sin(u*Math.PI)**2*21*run:0;
        plant(s,down,forward,lift);
        rotate('Crest'+s,.035*Math.sin(t*4+s)+.19*lag,0,s*.03*breath);
        rotate('Tail'+s,.12+.34*run+.26*lag+.1*Math.sin(t*4+s),0,s*.15+.13*lag);
        rotate('Mantle'+s,-.13*w,0,s*(.06+.13*w));
      }
    }
    return {g,b,mats:[mat],anim};
  }
  return {make};
})();
