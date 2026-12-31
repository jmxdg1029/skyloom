// The shops and the inn from the inside. Each one is a room of its own that you walk into through its door in the city.
//   makeKit   a small modelling kit on the city's own textures, and ROOMS: what stands in each shop
//   INDOORS   the room you are in: walls, light, the keeper, the shoppers, the room upstairs in the inn. game.js calls enter, leave and tick
window.INDOORS=(()=>{
const makeKit=K=>{
const T=K.T,tex=K.tex,env=K.envMap(),TAU=Math.PI*2,lerp=(a,b,t)=>a+(b-a)*t;
let sd=11;const R=(a=1,b=0)=>{sd=sd*16807%2147483647;return b+sd/2147483647*(a-b)},pick=a=>a[Math.floor(R()*a.length)%a.length];
const seed=s=>{sd=s};
let root,buf,ST,M,lamps,folk,halos,wins,items,lit,skies,rays,waits,extra,free=[];
const SZ={wood:1.6,plaster:3,ashlar:3,rubble:2.6,slab:2.4,sett:1.7,smooth:2.4,tile:1.6,cloth:1,leather:1,metal:1,gold:1,flat:1,glow:1,liquid:1,glass:1,gloss:1,shine:1};

// Light is worked out once per corner of every surface when a room is built (bake below) and stored with it: lamps in rgb, windows in a, and how hidden the corner is in ao
const U={lamp:{value:1},win:{value:new T.Color()},time:{value:0},air:{value:new T.Color()}};
const soak=(m,more)=>{m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uLamp:U.lamp,uWin:U.win});s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 bk;attribute float ao;varying vec4 vBk;varying float vAo;').replace('#include <begin_vertex>','#include <begin_vertex>\nvBk=bk;vAo=ao;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vBk;varying float vAo;uniform float uLamp;uniform vec3 uWin;').replace('#include <lights_fragment_maps>','#include <lights_fragment_maps>\nirradiance*=vAo;irradiance+=(vBk.rgb*uLamp+uWin*vBk.a)*PI*(.55+.45*clamp(dot(normal,geometryNormal0),0.,1.));').replace('#include <normal_fragment_maps>','vec3 geometryNormal0=normal;\n#include <normal_fragment_maps>').replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directDiffuse*=mix(.45,1.,vAo);');if(more)more(s)};m.customProgramCacheKey=()=>'soak'+(more?1:0);return m};
// walls, floors and wood use the shared pictures of surf.js: [picture, how deep it looks, brightness]. SZ above holds the metres one picture covers
const LAY={wood:['beam',.24,.68],plaster:['plaster',.8,.8],ashlar:['ashlar',.9,.72],rubble:['rubble',1,.72],slab:['slab',.8,.72],sett:['cobble',.9,.72],smooth:['boulder',.45,.76],tile:['tile',1,.8]};
const mats=()=>{const L=n=>{const [layer,bump,k]=LAY[n];return SURF.wear(soak(new T.MeshLambertMaterial({color:new T.Color(k,k,k),vertexColors:true})),{layer,bump,from:'uv',shine:.8})},F=o=>soak(new T.MeshLambertMaterial(Object.assign({vertexColors:true},o))),P=o=>soak(new T.MeshStandardMaterial(Object.assign({vertexColors:true,envMap:env},o))),n=tex('smooth').normal;
 const m={cloth:F({side:T.DoubleSide,normalMap:n,normalScale:new T.Vector2(.3,.3)}),leather:P({roughness:.55,envMapIntensity:.2,side:T.DoubleSide,normalMap:n,normalScale:new T.Vector2(.6,.6)}),metal:P({metalness:.72,roughness:.38,envMapIntensity:.6,side:T.DoubleSide}),gold:P({metalness:.9,roughness:.32,envMapIntensity:.75,side:T.DoubleSide}),flat:F({}),gloss:P({roughness:.28,envMapIntensity:.35}),
 glow:new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false}),fire:new T.MeshBasicMaterial({color:0xe0d0c0,vertexColors:true,side:T.DoubleSide,fog:false}),glass:P({transparent:true,opacity:.16,roughness:.05,envMapIntensity:.5,depthWrite:false}),liquid:soak(new T.MeshStandardMaterial({vertexColors:true,envMap:env,roughness:.2,envMapIntensity:.3,emissive:0xffffff,emissiveIntensity:.24}),s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance*=vColor;')})};
 ['wood','plaster','ashlar','rubble','slab','sett','smooth','tile'].forEach(k=>m[k]=L(k));
 m.fire.onBeforeCompile=s=>{s.uniforms.uTime=U.time;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float ao;uniform float uTime;').replace('#include <begin_vertex>','#include <begin_vertex>\n{float a=uTime*8.+position.x*17.+position.z*11.;transformed.x+=sin(a+ao*9.)*ao*.13;transformed.z+=cos(a*.8+ao*7.)*ao*.09;transformed.y+=ao*.13*sin(a*1.7);}')};m.fire.customProgramCacheKey=()=>'fire';return m};
const MT=mats();
const start=()=>{root=new T.Group();buf={};ST=[];M=new T.Matrix4();lamps=[];folk=[];halos=[];wins=[];items={};lit=[];skies=[];rays=[];waits=[];extra={};return root};
const E=new T.Euler(),Q=new T.Quaternion(),V=(x,y,z)=>new T.Vector3(x,y,z),mm=(x,y,z,rx=0,ry=0,rz=0,s=1)=>new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),Array.isArray(s)?V(...s):V(s,s,s));
const at=(x,y,z,ry,f,o={})=>{ST.push(M.clone());M.multiply(mm(x,y,z,o.rx||0,ry,o.rz||0,o.s||1));f();M.copy(ST.pop())};
const C=new T.Color(),nmx=new T.Matrix3(),v3=V(0,0,0);
const put=(m,g,c,x=0,y=0,z=0,o={})=>{const L=M.clone().multiply(mm(x,y,z,o.rx,o.ry,o.rz,o.s||1)),k=m+(o.noshadow?'|n':o.shell?'|s':''),b=buf[k]||(buf[k]={m,p:[],n:[],u:[],c:[],i:[],h:[],ns:o.noshadow,sh:o.shell});nmx.getNormalMatrix(L);const a=g.attributes,i0=b.p.length/3,s=o.uv||SZ[m]||1,ou=o.fixuv?0:R(),ov=o.fixuv?0:R();
 C.set(c===undefined?0xffffff:c);const gc=a.color;for(let i=0;i<a.position.count;i++){v3.fromBufferAttribute(a.position,i).applyMatrix4(L);b.p.push(v3.x,v3.y,v3.z);if(m==='fire')b.h.push(a.position.getY(i)*(o.k||1));v3.fromBufferAttribute(a.normal,i).applyMatrix3(nmx).normalize();b.n.push(v3.x,v3.y,v3.z);b.u.push(a.uv?a.uv.getX(i)/s+ou:0,a.uv?a.uv.getY(i)/s+ov:0);const q=gc?[gc.getX(i),gc.getY(i),gc.getZ(i)]:[1,1,1];b.c.push(C.r*q[0],C.g*q[1],C.b*q[2])}
 if(g.index)for(let i=0;i<g.index.count;i++)b.i.push(g.index.getX(i)+i0);else for(let i=0;i<a.position.count;i++)b.i.push(i+i0)};
// box with softened edges, wood grain running along its longest side. y is the bottom
const cache={};const rb=(w,h,d,r)=>{const k=[w,h,d,r].map(q=>q.toFixed(3)).join();if(cache[k])return cache[k];r=Math.max(.0012,Math.min(r,w/2.01,h/2.01,d/2.01));const N3=[w,h,d].map(v=>2+Math.max(1,Math.min(40,Math.round((v-2*r)/.36)))),g=new T.BoxGeometry(w,h,d,...N3),p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,H=[w/2,h/2,d/2];
 for(let i=0;i<p.count;i++){const N=[n.getX(i),n.getY(i),n.getZ(i)],q=[p.getX(i),p.getY(i),p.getZ(i)].map((v,j)=>{const e=N3[j],t=Math.round((v/H[j]+1)*e/2);return t===0?-H[j]:t===e?H[j]:-H[j]+r+(2*H[j]-2*r)*(t-1)/(e-2)}),inn=q.map((v,j)=>Math.max(-H[j]+r,Math.min(H[j]-r,v))),dv=q.map((v,j)=>v-inn[j]),l=Math.hypot(...dv)||1,D=dv.map(v=>v/l),f=inn.map((v,j)=>v+D[j]*r);p.setXYZ(i,...f);n.setXYZ(i,...D);
  const ax=N.findIndex(v=>Math.abs(v)>.5),[a,b]=[0,1,2].filter(j=>j!==ax),lo=H[a]>H[b]?a:b,sh=lo===a?b:a;u.setXY(i,f[sh],f[lo])}
 return cache[k]=g};
const box=(m,x,y,z,w,h,d,c,o={})=>put(m,rb(w,h,d,o.r===undefined?.012:o.r),c,x,y+h/2,z,o);
const lathe=(m,x,y,z,pf,c,o={})=>{const g=new T.LatheGeometry(pf.map(p=>new T.Vector2(Math.max(p[0],.0005),p[1])),o.seg||22),u=g.attributes.uv,R0=Math.max(...pf.map(p=>p[0]));for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*TAU*R0,u.getY(i)*(pf[pf.length-1][1]-pf[0][1]));put(m,g,c,x,y,z,o)};
const cyl=(m,x,y,z,r,h,c,o={})=>{const r2=o.r2===undefined?r:o.r2,e=Math.min(.012,r*.3,h*.3);lathe(m,x,y,z,[[0,0],[r-e,0],[r,e],[r2,h-e],[r2-e,h],[0,h]],c,o)};
const rod=(m,a,b,r,c,o={})=>{const A=V(...a),B=V(...b),d=B.clone().sub(A),l=d.length(),g=new T.CylinderGeometry(o.r2||r,r,l,o.seg||10);const q=new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()),e=new T.Euler().setFromQuaternion(q,'YXZ'),c0=A.add(B).multiplyScalar(.5);put(m,g,c,c0.x,c0.y,c0.z,Object.assign({rx:e.x,ry:e.y,rz:e.z},o))};
const ball=(m,x,y,z,r,c,o={})=>put(m,new T.SphereGeometry(r,o.seg||18,o.seg2||12),c,x,y,z,o);
const tor=(m,x,y,z,r,t,c,o={})=>put(m,new T.TorusGeometry(r,t,8,o.seg||24,o.arc||TAU),c,x,y,z,o);
const ext=(m,pts,d,c,x,y,z,o={})=>{const s=new T.Shape();pts.forEach((p,i)=>i?p.length>2?s.quadraticCurveTo(...p):s.lineTo(...p):s.moveTo(...p));const b=o.bv===undefined?.008:o.bv;const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelSegments:2,curveSegments:14}).translate(0,0,-d/2);put(m,g,c,x,y,z,o)};
// a bent sheet, for cloth: f(u,v) gives a point
const sheet=(m,f,nu,nv,c,o={})=>{const g=new T.PlaneGeometry(1,1,nu,nv),p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++){const q=f(u.getX(i),u.getY(i));p.setXYZ(i,...q)}g.computeVertexNormals();put(m,g,c,0,0,0,o)};
const canvas=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=8;return t};
const own=(g,mat,x,y,z,o={})=>{const s=new T.Mesh(g,mat);s.applyMatrix4(M.clone().multiply(mm(x,y,z,o.rx,o.ry,o.rz,o.s||1)));s.castShadow=!!o.cast;s.receiveShadow=o.recv!==false;s.renderOrder=o.order||0;root.add(s);if(o.bake)lit.push(s);return s};
const pic=(w,h,t,x,y,z,o={})=>own(new T.PlaneGeometry(w,h,o.basic?1:Math.ceil(w/.3),o.basic?1:Math.ceil(h/.3)),o.basic?new T.MeshBasicMaterial({map:t,transparent:true,side:T.DoubleSide,depthWrite:false,opacity:o.op||1,color:o.k||0xffffff,fog:false}):soak(new T.MeshLambertMaterial({map:t,alphaTest:o.alpha?.4:0,side:T.DoubleSide})),x,y,z,Object.assign({bake:!o.basic},o));
// Glows, dust and sparks: all of a room's are one drawing. drift: 0 stays, 1 floats about, 2 flickers like a fire, 3 rises like steam, 4 flies about in a jar
let drift=0;const halo=(x,y,z,s,c,op=.6)=>{const p=V(x,y,z).applyMatrix4(M);C.set(c);halos.push([p.x,p.y,p.z,s*M.getMaxScaleOnAxis(),C.r,C.g,C.b,op,drift])};
const glowM=new T.ShaderMaterial({uniforms:{uTime:U.time},transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:`attribute vec4 at;attribute vec4 tint;attribute float dr;uniform float uTime;varying vec2 q;varying vec4 k;void main(){q=position.xy*2.;vec3 p=at.xyz;float a=at.x*31.+at.z*17.;k=tint;if(dr>.5&&dr<1.5){p+=vec3(sin(uTime*.23+a),sin(uTime*.17+a*1.7)*.7,cos(uTime*.2+a*.6))*.32;k.a*=.55+.45*sin(uTime*.9+a*3.);}float w=1.;if(dr>1.5&&dr<2.5)k.a*=.86+.14*sin(uTime*9.+a)*sin(uTime*5.3+a*2.);if(dr>2.5&&dr<3.5){float t=fract(uTime*.17+a*.618);p.y+=t*1.35;p.xz+=vec2(sin(uTime*.7+a+t*4.),cos(uTime*.6+a*2.+t*3.))*.16*t;w=.35+t*1.1;k.a*=1.9*smoothstep(0.,.16,t)*(1.-t)*(1.-t*.4);}if(dr>3.5){p+=vec3(sin(uTime*.9+a*3.),sin(uTime*.7+a*5.),cos(uTime*.8+a*7.))*vec3(.07,.12,.07);k.a*=.12+.88*smoothstep(-.35,.5,sin(uTime*1.7+a*11.));}vec4 v=modelViewMatrix*vec4(p,1.);v.z+=min(at.w*.3,.25);v.xy+=position.xy*at.w*w;gl_Position=projectionMatrix*v;}`,
 fragmentShader:`varying vec2 q;varying vec4 k;void main(){float r=length(q);if(r>1.)discard;float g=r<.2?mix(.9,.35,r/.2):r<.5?mix(.35,.09,(r-.2)/.3):mix(.09,0.,(r-.5)/.5);gl_FragColor=vec4(k.rgb*g*k.a,1.);
#include <encodings_fragment>
}`});
const glows=()=>{const g=new T.InstancedBufferGeometry(),q=new T.PlaneGeometry(1,1),n=halos.length,A=new Float32Array(n*4),B=new Float32Array(n*4),D=new Float32Array(n);g.setAttribute('position',q.attributes.position);g.setIndex(q.index);halos.forEach((h,i)=>{A.set(h.slice(0,4),i*4);B.set(h.slice(4,8),i*4);D[i]=h[8]});g.setAttribute('at',new T.InstancedBufferAttribute(A,4));g.setAttribute('tint',new T.InstancedBufferAttribute(B,4));g.setAttribute('dr',new T.InstancedBufferAttribute(D,1));g.instanceCount=n;const m=new T.Mesh(g,glowM);m.frustumCulled=false;m.renderOrder=3;root.add(m)};
const light=(x,y,z,c,k,d=9,r=.12)=>{const p=V(x,y,z).applyMatrix4(M);lamps.push({p,c:new T.Color(c),k,d,r})};
/* ---------- the room ---------- */
// wall in its own plane: runs along x from -w/2, inner face at z=0 looking to +z, holes {x,y,w,h}
const wall=(m,w,h,c,holes=[],o={})=>{const t=.28,f=(x0,x1,y0,y1,skip)=>{if(x1-x0<.005||y1-y0<.005)return;const g=new T.BoxGeometry(x1-x0,y1-y0,t,Math.ceil((x1-x0)/.3),Math.ceil((y1-y0)/.3),1),p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,X=(x0+x1)/2,Y=(y0+y1)/2;for(let i=0;i<p.count;i++){const a=p.getX(i)+X,b=p.getY(i)+Y,z=p.getZ(i);Math.abs(n.getX(i))>.5?u.setXY(i,z,b):Math.abs(n.getY(i))>.5?u.setXY(i,a,z):u.setXY(i,a,b)}{const ix=[];g.groups.forEach((q,k)=>{if(!skip[k])for(let i=q.start;i<q.start+q.count;i++)ix.push(g.index.getX(i))});g.setIndex(ix)}put(m,g,c,X,Y,-t/2,{shell:1,fixuv:1,noshadow:0})};
 const cuts=(a,b)=>[...new Set([...a,...b].map(v=>+v.toFixed(4)))].sort((p,q)=>p-q),X=cuts([-w/2,w/2],holes.flatMap(q=>[q.x-q.w/2,q.x+q.w/2])),Y=cuts([0,h],holes.flatMap(q=>[Math.max(0,q.y),q.y+q.h]));for(let i=0;i<X.length-1;i++)for(let j=0;j<Y.length-1;j++){const x=(X[i]+X[i+1])/2,y=(Y[j]+Y[j+1])/2;const full=(a,b)=>!holes.some(q=>Math.abs(a-q.x)<q.w/2&&b>q.y&&b<q.y+q.h),mid=(l,n)=>n<0||n>l.length-2?null:(l[n]+l[n+1])/2,has=(a,b)=>a!==null&&b!==null&&full(a,b);if(full(x,y))f(X[i],X[i+1],Y[j],Y[j+1],[has(mid(X,i+1),y),has(mid(X,i-1),y),has(x,mid(Y,j+1)),has(x,mid(Y,j-1))])}};
const skyT=canvas(512,512,(x,W)=>{const g=x.createLinearGradient(0,0,0,W);g.addColorStop(0,'#8ec4f2');g.addColorStop(.6,'#dcefff');g.addColorStop(1,'#f8f4e6');x.fillStyle=g;x.fillRect(0,0,W,W);x.filter='blur(7px)';[['#c9b8a0',0,300,150],['#d8c8b0',130,340,120],['#bfae98',260,290,130],['#d2c2aa',390,330,130]].forEach(([c,a,y,w])=>{x.fillStyle=c;x.fillRect(a,y,w,300);x.fillStyle='#c0694a';x.beginPath();x.moveTo(a-12,y);x.lineTo(a+w/2,y-90);x.lineTo(a+w+12,y);x.fill();x.fillStyle='#6d7684';for(let i=0;i<2;i++)x.fillRect(a+22+i*56,y+40,26,40)});x.fillStyle='#7fae62';for(let i=0;i<9;i++){x.beginPath();x.arc(i*64,500,48,0,7);x.fill()}});
// leaded window filling a hole
const win=(q,o={})=>{const c=o.c||0x5d3f29;at(q.x,q.y,0,0,()=>{own(new T.PlaneGeometry(q.w+.024,q.h+.024),K.pane(),0,q.h/2,-.26,{bake:0,recv:false,cast:false});wins.push({p:V(0,q.h/2,-.1).applyMatrix4(M),n:V(0,0,1).transformDirection(M),r:V(1,0,0).transformDirection(M),w:q.w,h:q.h});box('wood',0,-.09,.05,q.w+.3,.1,.3,c);box('wood',0,q.h-.012,-.02,q.w+.24,.13,.2,c);[-1,1].forEach(s=>box('wood',s*(q.w/2+.045),0,-.02,.1,q.h,.18,c));const n=o.n||2;for(let i=1;i<n;i++)box('wood',-q.w/2+q.w*i/n,0,-.12,.07,q.h,.07,c);box('wood',0,q.h*.64,-.12,q.w,.06,.06,c);
 const pw=q.w/n,g=[];for(let i=0;i<n;i++)for(let j=1;j<4;j++)rod('metal',[-q.w/2+pw*(i+j/4),0,-.13],[-q.w/2+pw*(i+j/4),q.h,-.13],.007,0x2c3036,{seg:5});for(let j=1;j<8;j++)rod('metal',[-q.w/2,q.h*j/8,-.13],[q.w/2,q.h*j/8,-.13],.007,0x2c3036,{seg:5});
 if(o.curt)[-1,1].forEach(s=>sheet('cloth',(u,v)=>{const pinch=1-.55*Math.exp(-Math.pow((v-.35)/.22,2));return[s*(q.w/2+.2-(1-u)*.0-u*.42*pinch),-.12+v*(q.h+.2),.1+Math.sin(u*22)*.028*(.5+pinch*.5)]},36,16,o.curt));if(o.curt){rod('metal',[-q.w/2-.35,q.h+.11,.12],[q.w/2+.35,q.h+.11,.12],.018,0x9a7a3a);}
 if(o.sill)o.sill()})};
const beams=(w,d,h,n,c,o={})=>{for(let i=0;i<n;i++){const z=-d/2+d*(i+.5)/n;box('wood',0,h-.26,z,w,.26,.22,c,{r:.02});if(o.brace!==0)[-1,1].forEach(s=>at(s*(w/2-.02),h-.95,z,0,()=>box('wood',0,-.05,0,.13,.95,.14,c,{r:.015}),{rz:s*.8}))}if(o.ridge)box('wood',0,h-.42,0,.24,.24,d,c,{r:.02})};
const posts=(w,h,zs,c,t=.2)=>zs.forEach(z=>[-1,1].forEach(s=>box('wood',s*(w/2-t/2+.03),0,z,t,h,t,c,{r:.018})));
const planks=(m,w,d,c,o={})=>{const n=Math.round(w/(o.p||.26)),pw=w/n;for(let i=0;i<n;i++){let z=-d/2-R(1.5);while(z<d/2){const l=R(3.2,1.8),a=Math.max(z,-d/2),b=Math.min(z+l,d/2);if(b-a>.02){const k=R(1.07,.89);C.set(c).multiplyScalar(k);const cc=C.getHex();box('wood',-w/2+pw*(i+.5),-.05,(a+b)/2,pw-.003,.05,b-a-.003,cc,{r:.005,shell:1})}z+=l}}box('flat',0,-.12,0,w,.05,d,0x1c130d,{shell:1,r:0})};
const floorS=(m,w,d,c)=>{const g=new T.PlaneGeometry(w,d,Math.ceil(w/.25),Math.ceil(d/.25)),u=g.attributes.uv,p=g.attributes.position;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i),p.getY(i));put(m,g,c,0,0,0,{rx:-Math.PI/2,shell:1,fixuv:1})};
const wains=(w,h,c,holes=[],o={})=>{const n=Math.round(w/.62),p=w/n;const free=x=>!holes.some(q=>Math.abs(x-q.x)<q.w/2+p*.45&&q.y<h);for(let i=0;i<n;i++){const x=-w/2+p*(i+.5);if(!free(x))continue;box('wood',x,.12,.02,p-.02,h-.12,.04,c,{r:.004});box('wood',x-p/2+.045,.1,.045,.08,h-.12,.04,o.c2||c,{r:.008})}if(!holes.some(q=>q.y<h)){box('wood',0,h-.02,.06,w,.09,.12,o.c2||c);box('wood',0,0,.05,w,.16,.1,o.c2||c)}};
const door=(c=0x6b4630,o={})=>{const w=1.25,h=2.35;for(let i=0;i<5;i++)box('wood',-w/2+w*(i+.5)/5,0,.03,w/5-.006,h,.07,c);[.45,1.85].forEach(y=>{box('metal',-.12,y,.075,w*.75,.09,.02,0x2b2c31);});tor('gold',w/2-.17,1.1,.1,.06,.013,0xc79a4a);[-1,1].forEach(s=>box('wood',s*(w/2+.1),0,.04,.18,h+.15,.16,o.f||0x4a3222));box('wood',0,h,.04,w+.5,.2,.2,o.f||0x4a3222)};
/* ---------- furniture ---------- */
const table=(w,d,h,c,o={})=>{const n=Math.max(2,Math.round(d/.24));for(let i=0;i<n;i++)box('wood',0,h-.06,-d/2+d*(i+.5)/n,w,.06,d/n-.004,c,{r:.01});box('wood',0,h-.17,0,w-.3,.11,d-.22,o.leg||c);[-1,1].forEach(a=>[-1,1].forEach(b=>lathe('wood',a*(w/2-.13),0,b*(d/2-.12),[[.04,0],[.05,.05],[.035,.1],[.05,h*.4],[.055,h*.55],[.035,h*.7],[.05,h-.12]],o.leg||c)));if(w>1.5)box('wood',0,.16,0,w-.3,.07,.07,o.leg||c)};
const stool=(x,z,h=.5,c=0x7a5638,r=.19)=>at(x,0,z,R(3),()=>{cyl('wood',0,h-.055,0,r,.055,c);for(let i=0;i<3;i++){const a=i*2.1;rod('wood',[Math.sin(a)*r*.6,h-.05,Math.cos(a)*r*.6],[Math.sin(a)*r*1.05,0,Math.cos(a)*r*1.05],.022,c)}});
const bench=(x,z,l,ry=0,c=0x74502f,h=.46)=>at(x,0,z,ry,()=>{box('wood',0,h-.06,0,l,.06,.34,c,{r:.015});[-1,1].forEach(s=>{box('wood',s*(l/2-.22),0,0,.07,h-.06,.28,c)});box('wood',0,.16,0,l-.4,.07,.05,c)});
const barrel=(x,y,z,r=.3,h=.85,c=0x8a5f3a,o={})=>at(x,y,z,o.ry||R(3),()=>{const pf=[];for(let i=0;i<=8;i++){const t=i/8;pf.push([r*(.82+.18*Math.sin(t*Math.PI)),h*t])}lathe('wood',0,0,0,o.open?pf:[...pf,[r*.76,h],[r*.74,h-.03],[0,h-.03]],c,{seg:26});if(o.open){lathe('wood',0,0,0,[[0,h-.16],[r*.76,h-.16],[r*.76,h],[r*.82,h]],0x3a2718,{seg:26})}[.08,.3,.7,.92].forEach(t=>{const q=r*(.82+.18*Math.sin(t*Math.PI));lathe('metal',0,h*t-.022,0,[[q+.001,0],[q+.009,.004],[q+.009,.04],[q+.001,.044]],0x4a4e55,{seg:26})})},{rx:o.rx||0,rz:o.rz||0});
const crate=(x,y,z,s,ry=0,c=0x8a6540)=>at(x,y,z,ry,()=>{for(let i=0;i<4;i++){box('wood',0,s*i/4+.005,0,s-.04,s/4-.01,s-.04,c)}[-1,1].forEach(a=>[-1,1].forEach(b=>box('wood',a*(s/2-.03),0,b*(s/2-.03),.07,s,.07,0x6b4a2c)))});
const shelf=(w,h,d,ys,c,o={})=>{[-1,1].forEach(s=>box('wood',s*(w/2-.025),0,0,.05,h,d,c));if(o.mid)for(let i=1;i<o.mid;i++)box('wood',-w/2+w*i/o.mid,0,0,.035,h-.03,d-.02,c);ys.forEach(y=>box('wood',0,y-.035,0,w-.06,.035,d-.01,c));if(o.back!==0)box('wood',0,.02,-d/2+.012,w-.06,h-.04,.02,o.bc||c);if(o.top!==0)box('wood',0,h,.02,w+.12,.07,d+.1,o.tc||c,{r:.02})};
const counter=(w,d,h,c,o={})=>{box('wood',0,.1,0,w-.06,h-.17,d-.08,c);box('wood',0,0,0,w-.02,.12,d-.02,o.c2||c);box('wood',0,h-.075,0,w+.12,.075,d+.12,o.top||c,{r:.024});const n=Math.round(w/.6);for(let i=0;i<=n;i++)box('wood',-w/2+.05+(w-.1)*i/n,.1,d/2-.035,.075,h-.17,.05,o.c2||c);for(let i=0;i<n;i++)box('wood',-w/2+.05+(w-.1)*(i+.5)/n,.24,d/2-.045,(w-.1)/n-.2,h-.46,.03,o.c3||c,{r:.012})};
const rug=(w,d,x,z,ry,f)=>{const t=canvas(512,Math.round(512*d/w),f);at(x,0,z,ry,()=>pic(w,d,t,0,.012,0,{rx:-Math.PI/2,alpha:1}))};
const rugStd=(a,b,g)=>(x,W,H)=>{x.fillStyle=a;x.fillRect(0,0,W,H);x.strokeStyle=g;x.lineWidth=9;x.strokeRect(22,22,W-44,H-44);x.lineWidth=3;x.strokeRect(40,40,W-80,H-80);x.fillStyle=b;x.fillRect(52,52,W-104,H-104);x.strokeStyle=g;x.lineWidth=4;const s=(W-104)/4;for(let i=0;i<4;i++)for(let j=0;j<(H-104)/s;j++){const X=52+s*(i+.5),Y=52+s*(j+.5);if(Y>H-60)continue;x.beginPath();x.moveTo(X,Y-s*.36);x.lineTo(X+s*.36,Y);x.lineTo(X,Y+s*.36);x.lineTo(X-s*.36,Y);x.closePath();x.stroke();x.fillStyle=a;x.beginPath();x.arc(X,Y,s*.14,0,7);x.fill()}for(let i=0;i<9000;i++){x.fillStyle=`rgba(${i%2?0:255},${i%2?0:240},${i%2?0:210},.05)`;x.fillRect(Math.random()*W,Math.random()*H,2,5)}};
const lantern=(x,y,z,o={})=>at(x,y,z,o.ry||0,()=>{const c=o.c||0xffc98a;if(o.hang)rod('metal',[0,.34,0],[0,.34+o.hang,0],.008,0x2b2c31);lathe('metal',0,.28,0,[[.13,0],[.1,.03],[.03,.08],[.02,.1]],0x34363c,{seg:6});lathe('metal',0,0,0,[[0,0],[.11,0],[.12,.03],[0,.03]],0x34363c,{seg:6});for(let i=0;i<6;i++){const a=i/6*TAU;rod('metal',[Math.sin(a)*.105,.03,Math.cos(a)*.105],[Math.sin(a)*.105,.29,Math.cos(a)*.105],.007,0x34363c,{seg:5})}lathe('glow',0,.05,0,[[0,0],[.05,.0],[.065,.08],[.04,.17],[0,.22]],o.g||0xffc06a,{noshadow:1});halo(0,.15,0,o.s||1.5,c,o.op||.9);if(o.k)light(0,o.ly||-.06,0,c,o.k,o.d||9)});
const candle=(x,y,z,h=.12)=>{cyl('flat',x,y,z,.022,h,0xf4ead2);lathe('fire',x,y+h,z,[[0,0],[.012,.012],[.008,.035],[0,.055]],0xffe8b0,{seg:8,noshadow:1,k:1.7});const d=drift;drift=2;halo(x,y+h+.03,z,.4,0xffb768,.5);drift=d};
const chandelier=(x,y,z,r,n,o={})=>at(x,y,z,0,()=>{tor('wood',0,0,0,r,.05,0x5a3d28,{rx:Math.PI/2,seg:36});for(let i=0;i<4;i++){const a=i*TAU/4+.4;rod('metal',[Math.sin(a)*r,0,Math.cos(a)*r],[0,o.up||.9,0],.01,0x2b2c31)}rod('metal',[0,o.up||.9,0],[0,(o.up||.9)+1.5,0],.012,0x2b2c31);for(let i=0;i<n;i++){const a=i/n*TAU;cyl('metal',Math.sin(a)*r,.04,Math.cos(a)*r,.05,.02,0x4a4e55);candle(Math.sin(a)*r,.06,Math.cos(a)*r,.1)}light(0,-.05,0,o.c||0xffc07a,o.k||9,o.d||12,.3)});
const banner=(w,h,c,g,sym,x,y,z,o={})=>{const t=canvas(256,Math.round(256*h/w),(q,W,H)=>{q.beginPath();q.moveTo(0,0);q.lineTo(W,0);q.lineTo(W,H*.86);q.lineTo(W/2,H);q.lineTo(0,H*.86);q.closePath();q.fillStyle=c;q.fill();q.strokeStyle=g;q.lineWidth=12;q.stroke();q.save();q.translate(W/2,H*.44);q.scale(W/200,W/200);q.fillStyle=q.strokeStyle=g;q.lineWidth=7;q.lineJoin=q.lineCap='round';sym(q);q.restore()});at(x,y,z,o.ry||0,()=>{own(new T.PlaneGeometry(w,h,24,10),soak(new T.MeshLambertMaterial({map:t,alphaTest:.5,side:T.DoubleSide})),0,-h/2,.05,{cast:1,bake:1}).geometry.attributes.position.array.forEach((v,i,a)=>{if(i%3===2)a[i]=Math.sin(a[i-2]/w*9)*.025});rod('wood',[-w/2-.08,.0,.05],[w/2+.08,.0,.05],.022,0x4a3222);[-1,1].forEach(s=>ball('gold',s*(w/2+.09),0,.05,.032,0xd9a94a))})};
const sign=(w,h,txt,x,y,z,o={})=>{pic(w,h,canvas(512,Math.round(512*h/w),(q,W,H)=>{q.fillStyle=o.bg||'#5a3d26';q.fillRect(0,0,W,H);for(let i=0;i<60;i++){q.fillStyle=`rgba(0,0,0,${Math.random()*.12})`;q.fillRect(0,Math.random()*H,W,2)}q.strokeStyle=o.fg||'#e8c988';q.lineWidth=8;q.strokeRect(14,14,W-28,H-28);q.fillStyle=o.fg||'#e8c988';q.textAlign='center';q.textBaseline='middle';const L=txt.split('\n');L.forEach((s,i)=>{q.font=`700 ${H*.62/L.length}px Georgia,serif`;q.fillText(s,W/2,H/2+(i-(L.length-1)/2)*H*.36,W-60)})}),x,y,z+.03,o);};
/* ---------- things for sale ---------- */
const itemG={},item=k=>itemG[k]||(itemG[k]=(async()=>{await K.gearFile(k);const D=HERO_GEAR_DATA[k],raw=Uint8Array.from(atob(D.bin),c=>c.charCodeAt(0)).buffer,w=k[0]==='w',e=D.groups[w?'sword':'body'],q=new Uint16Array(raw,e.o[0],e.n*3),p=new Float32Array(e.n*3);for(let i=0;i<p.length;i++)p[i]=q[i]/65535*e.s+e.lo[i%3];const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(new Int8Array(raw,e.o[1],e.n*3),3,true));g.setAttribute('uv',new T.BufferAttribute(new Uint16Array(raw,e.o[2],e.n*2),2,true));g.setIndex(new T.BufferAttribute(e.n>65535?new Uint32Array(raw,e.o[5],e.i):new Uint16Array(raw,e.o[5],e.i),1));
 const map=new T.Texture(),im=new Image();map.encoding=T.sRGBEncoding;map.flipY=false;map.anisotropy=8;await new Promise(r=>{im.onload=()=>{map.image=im;map.needsUpdate=true;r()};im.onerror=r;im.src=D.tex});const mat=new T.MeshToonMaterial({map,gradientMap:ramp(),color:0xc4c4c4});const ink=new T.MeshBasicMaterial({color:0x1d1013,side:T.BackSide});ink.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position+normalize(normal)*.0022;')};ink.customProgramCacheKey=()=>'shopink';return{g,mat,ink}})());
const GP=.13,GS=1.15,GA=.42;let rp;const ramp=()=>{if(rp)return rp;rp=new T.DataTexture(new Uint8Array([70,110,165,215,245,255]),6,1,T.RedFormat);rp.minFilter=rp.magFilter=T.LinearFilter;rp.needsUpdate=true;return rp};
const gear=(k,x,y,z,o={})=>{const m=M.clone().multiply(mm(x,y,z,o.rx,o.ry,o.rz,o.s||1));if(inHand){const h=inHand;waits.push(item(k).then(i=>[i.mat,i.ink].forEach(q=>{const s=new T.Mesh(i.g,q);s.applyMatrix4(m);h.add(s)})));return}(items[k]=items[k]||[]).push(m)}; // swords point up from y -0.15
const hang0=()=>Object.entries(items).forEach(([k,l])=>{const home=root;waits.push(item(k).then(i=>[i.mat,i.ink].forEach((q,j)=>{const s=new T.InstancedMesh(i.g,q,l.length);l.forEach((m,n)=>s.setMatrixAt(n,m));s.frustumCulled=false;s.castShadow=!j;home.add(s)})))});
const stand=(k,x,z,ry,o={})=>at(x,o.y||0,z,ry,()=>{const s=.0;if(o.ped!==0){cyl('wood',0,0,0,.36,.1,0x4a3222,{seg:30});cyl('wood',0,.1,0,.3,.05,0x6b4a30,{seg:30})}const b=o.ped===0?0:.15;rod('wood',[0,b,0],[0,b+1.5,0],.03,0x6b4a30);lathe('cloth',0,b,0,[[0,.84],[.12,.86],[.135,.95],[.115,1.08],[.14,1.25],[.13,1.36],[.05,1.44],[.045,1.5],[0,1.5]],0xb59a74,{s:[1,1,.78]});if(o.head!==0)lathe('wood',0,b+1.49,0,[[0,0],[.05,.02],[.085,.1],[.085,.16],[.05,.225],[0,.24]],0xa87f56);[-1,1].forEach(q=>rod('wood',[q*.12,b+1.36,0],[q*.4,b+1.08,.0],.028,0x8a6540));gear(k,0,b,0)});
const shield=(s,c,g,x,y,z,o={})=>at(x,y,z,o.ry||0,()=>{const p=o.round?null:[[-.3,.34],[0,.42,.3,.34],[.32,-.05,.0,-.46],[-.32,-.05,-.3,.34]].map((q,i)=>i?q:q);if(o.round){lathe('wood',0,0,0,[[0,.05],[.2,.035],[.33,0],[0,-.005]],c,{rx:Math.PI/2,seg:32});tor('metal',0,0,.005,.33,.022,g,{seg:32});lathe('metal',0,0,.03,[[.1,0],[.085,.035],[.04,.065],[0,.07]],g,{rx:Math.PI/2});for(let i=0;i<8;i++)ball('metal',Math.sin(i*TAU/8)*.27,Math.cos(i*TAU/8)*.27,.03,.014,g,{seg:8})}else{ext('metal',p,.03,g,0,0,0);ext('gloss',p,.03,c,0,0,.012,{s:[.88,.88,1]});if(o.sym==='x'){[-1,1].forEach(q=>ext('gold',[[-.02,-.3],[.02,-.3],[.02,.3],[-.02,.3]],.02,0xe2b04a,0,0,.055,{rz:q*.6}))}else if(o.sym==='b')box('gold',0,-.02,.055,.44,.09,.02,0xe2b04a);else{box('gold',0,-.33,.055,.06,.62,.02,0xe2b04a);box('gold',0,.06,.055,.44,.06,.02,0xe2b04a)}}},{s,rx:o.rx||0,rz:o.rz||0});
const helm=(x,y,z,c,k=0,ry=0)=>at(x,y,z,ry,()=>{lathe('metal',0,0,0,[[.125,0],[.13,.02],[.118,.1],[.125,.18],[.105,.26],[.055,.31],[0,.325]],c,{s:[1,1,1.12]});box('flat',0,.135,.128,.17,.02,.03,0x0c0d10);box('flat',0,.05,.135,.012,.08,.02,0x0c0d10);if(k===1)ext('cloth',[[-.17,.0],[-.12,.16,.02,.15],[.14,.13,.15,.02],[.08,.05,.0,.04],[-.1,.05,-.17,.0]],.03,0xb3282c,0,.3,0,{ry:Math.PI/2});if(k===2)[-1,1].forEach(s=>rod('gold',[s*.12,.2,0],[s*.24,.36,0],.022,0xe6c06a,{r2:.004}));tor('gold',0,.012,0,.128,.01,0xc79a4a,{rx:Math.PI/2,s:[1,1.12,1]})});
const bottle=(x,y,z,k,c,s=1)=>at(x,y,z,R(6),()=>{const P=k===0?[[0,0],[.05,0],[.062,.02],[.06,.09],[.03,.13],[.018,.15],[.018,.19],[.024,.2]]:k===1?[[0,0],[.035,0],[.04,.015],[.04,.14],[.02,.17],[.016,.21],[.022,.22]]:k===2?[[0,0],[.045,.005],[.07,.05],[.055,.1],[.02,.14],[.016,.22],[.024,.23]]:[[0,0],[.055,0],[.06,.01],[.06,.13],[.052,.15],[.052,.165]];const top=P[P.length-1];lathe('glass',0,0,0,P,0xe8f6ff,{noshadow:1,seg:16});const f=R(.8,.55),L=[];for(const p of P){if(p[1]>top[1]*f)break;L.push([p[0]*.88,p[1]+.004])}L.push([L[L.length-1][0]*.96,top[1]*f],[0,top[1]*f]);lathe('liquid',0,0,0,L,c,{seg:16});cyl('wood',0,top[1]-.012,0,top[0]*.86,.035,0xb08a5a,{seg:10})},{s});
const books=(x,y,z,w,o={})=>{let q=x;while(q<x+w-.03){const t=R(.055,.025),h=R(.27,.19);box('leather',q+t/2,y,z,t-.003,h,.17,pick(o.cs||[0x7a2f2a,0x2f4a6a,0x3f5a3a,0x6a4a2a,0x54345a,0x8a6a34]),{r:.006,rz:R()<.08?.12:0});box('gold',q+t/2,y+h*.75,z+.004,t-.001,.012,.17,0xc79a4a,{r:.001});q+=t}};
const pot=(x,y,z,r,c,leaf,o={})=>{lathe('gloss',x,y,z,[[0,0],[r*.65,0],[r*.95,r*1.3],[r*1.08,r*1.35],[r*1.08,r*1.5],[r*.9,r*1.5],[r*.85,r*1.35],[0,r*1.35]],c);const n=o.n||16;for(let i=0;i<n;i++){const a=i*2.4,l=r*R(3.2,1.8)*(o.h||1),t=.25+.7*(i/n);at(x,y+r*1.35,z,a,()=>{sheet('cloth',(u,v)=>{const w=Math.sin(Math.PI*Math.min(1,v*.94+.06))*r*(o.w||.42);return[(u-.5)*2*w,l*v*Math.cos(t*v*1.2),l*Math.sin(t*v*1.2)+Math.abs(u-.5)*w*.6]},4,7,leaf[i%leaf.length])});if(o.fl&&i%3===0){const d=1.1;at(x,y+r*1.35,z,a,()=>ball('cloth',0,l*Math.cos(t)*d,l*Math.sin(t)*d,r*.28,pick(o.fl),{seg:8,s:[1,.6,1]}))}}};
const sack=(x,y,z,s,c=0xcdb78c,o={})=>at(x,y,z,R(6),()=>{lathe('cloth',0,0,0,o.open?[[0,0],[.2,0],[.26,.08],[.25,.3],[.21,.42],[.23,.47],[.2,.46],[.18,.4],[0,.42]]:[[0,0],[.2,0],[.26,.1],[.24,.32],[.12,.45],[.05,.49],[.09,.56],[.05,.57]],c,{seg:20});if(o.open)ball('flat',0,.36,0,.19,o.open,{s:[1,.5,1]});else tor('cloth',0,.49,0,.055,.012,0x7a5a34,{rx:Math.PI/2})},{s});
const loaf=(x,y,z,k,ry=0,s=1)=>at(x,y,z,ry,()=>{const c=pick([0xe2a04e,0xd08a3c,0xeab468]);if(k===0){ball('flat',0,.055,0,.1,c,{s:[1.7,.75,1]});for(let i=-1;i<2;i++)box('flat',i*.07,.115,0,.014,.014,.11,0xf0d6a0,{ry:.5,r:.005})}else if(k===1){ball('flat',0,.05,0,.12,c,{s:[1,.7,1]});[0,1.57].forEach(r=>box('flat',0,.122,0,.016,.012,.13,0xf0d6a0,{ry:r+.5,r:.004}))}else if(k===2){ball('flat',0,.035,0,.05,c,{s:[5,.8,1]});for(let i=-3;i<4;i++)box('flat',i*.055,.066,0,.01,.01,.06,0xf0d6a0,{ry:.8,r:.003})}else if(k===3){tor('flat',0,.03,0,.06,.032,c,{rx:Math.PI/2})}else{ball('flat',0,.035,0,.055,c,{s:[1,.75,1]});ball('flat',0,.07,0,.02,0xc2283a,{seg:8})}},{s});
const basket=(x,y,z,r,h,o={})=>at(x,y,z,R(3),()=>{for(let i=0;i<6;i++)tor('wood',0,h*(i+.5)/6,0,r*(.82+.18*i/5),h/11,i%2?0xb98a52:0xa67842,{rx:Math.PI/2,seg:26});cyl('wood',0,0,0,r*.82,.02,0x8a6238);if(o.handle)tor('wood',0,h,0,r*.98,.013,0x9a6e3c,{arc:Math.PI})});
const mug=(x,y,z)=>at(x,y,z,R(6),()=>{lathe('wood',0,0,0,[[0,0],[.045,0],[.05,.11],[.043,.11],[.04,.09],[0,.09]],0x9a6e42,{seg:14});[.025,.085].forEach(q=>tor('metal',0,q,0,.049,.005,0x5a5e66,{rx:Math.PI/2}));tor('wood',.06,.055,0,.03,.008,0x9a6e42);ball('cloth',0,.105,0,.042,0xfbf3df,{s:[1,.45,1],seg:10})});
const plate=(x,y,z,k)=>at(x,y,z,R(6),()=>{lathe('gloss',0,0,0,[[0,0],[.08,0],[.125,.018],[.12,.022],[.08,.008],[0,.008]],0xe9e2d2);if(k===1){ball('flat',.01,.045,0,.055,0x9a5426,{s:[1.4,.8,1]});rod('flat',[.07,.045,0],[.14,.055,0],.012,0xf4ead2);ball('flat',-.05,.02,.05,.024,0x7a9a3f,{seg:8});ball('flat',-.07,.02,.02,.022,0xe08a34,{seg:8})}else if(k===2){lathe('gloss',0,.005,0,[[.03,0],[.085,.05],[.08,.05],[.03,.012]],0x8a5a3a);cyl('flat',0,.035,0,.075,.012,0xb8642c)}else loaf(0,.01,0,4,0,1)});
const hang=(m,x,y,z,c,o={})=>{};
const anvil=(x,y,z,ry=0,s=1)=>at(x,y,z,ry,()=>{const c=0x5b616b;box('metal',0,0,0,.4,.07,.26,c);box('metal',0,.07,0,.24,.13,.16,c,{r:.03});box('metal',.02,.2,0,.52,.12,.2,c,{r:.015});lathe('metal',.28,.265,0,[[.075,0],[.06,.12],[.03,.22],[0,.26]],c,{rz:-Math.PI/2-.08,seg:14})},{s});
const hammer=(x,y,z,o={})=>at(x,y,z,o.ry||0,()=>{rod('wood',[0,0,0],[0,.36,0],.014,0x8a6540);box('metal',0,.33,0,.15,.065,.065,0x70757e)},{rx:o.rx||0,rz:o.rz||0,s:o.s||1});
const flame=(x,y,z,s,o={})=>at(x,y,z,o.ry||0,()=>{[[1,0xff6a1e,1],[.72,0xff9d2e,.86],[.45,0xffc040,.7],[.22,0xffdf80,.5]].forEach(([w,c,h],i)=>{[[0,0,1],[-.55,.05,.66],[.52,-.04,.72]].forEach(([dx,dz,q],j)=>lathe('fire',dx*.24,0,dz+i*.012,[[0,0],[.12*w*q,.04],[.14*w*q,.12*h],[.085*w*q,.3*h*q],[.03*w*q,.46*h*q],[0,.56*h*q]],c,{seg:12,noshadow:1,k:s,rz:(j-.5)*-.12*(j?1:0)}))});drift=2;halo(0,.22,.1,2.1,0xff8a3a,.5);drift=0},{s});
/* ---------- people: the game's own ---------- */
const LOOK=K.look;let inHand=null;const POSE={
 idle:s=>{s('aR',.04,0,-.12);s('eR',-.25);s('aL',.0,0,.12);s('eL',-.3)},
 chin:s=>{s('aR',-.12,.45,-.02);s('eR',-2.1);s('aL',-.55,-.75,.1);s('eL',-1.35);s('hd',.08,.1,.06)},
 cross:s=>{s('aR',-.62,.62,-.12);s('eR',-1.5);s('aL',-.72,-.62,.12);s('eL',-1.45)},
 hips:s=>{s('aR',.32,-.2,-.72);s('eR',-1.35);s('aL',.32,.2,.72);s('eL',-1.35)},
 point:s=>{s('aR',-1.35,.1,-.15);s('eR',-.12);s('aL',0,0,.12);s('eL',-.35)},
 pointL:s=>{s('aL',-1.35,-.1,.15);s('eL',-.12);s('aR',0,0,-.12);s('eR',-.35)},
 up:s=>{s('aR',-1.9,.1,-.12);s('eR',-.4);s('aL',0,0,.12);s('eL',-.35);s('hd',-.28)},
 hold:s=>{s('aR',-.7,.25,-.1);s('eR',-1.05);s('aL',-.7,-.25,.1);s('eL',-1.05);s('hd',.22)},
 holdR:s=>{s('aR',-.7,.1,-.12);s('eR',-1.0);s('aL',0,0,.12);s('eL',-.35);s('hd',.12,-.15)},
 lean:s=>{s('sp',.28);s('aR',-.75,.1,-.25);s('eR',-.7);s('aL',-.75,-.1,.25);s('eL',-.7);s('hd',-.15)},
 bend:s=>{s('sp',.42);s('hd',.12);s('aR',-.3,.2,-.1);s('eR',-.9);s('aL',-.3,-.2,.1);s('eL',-.9)},
 back:s=>{s('aR',.5,.1,-.1);s('eR',-.7);s('aL',.5,-.1,.1);s('eL',-.7);s('hd',-.12)},
 talk:s=>{s('aR',-.55,-.2,-.25);s('eR',-1.35);s('aL',.02,0,.12);s('eL',-.35);s('hd',0,.08,.05)},
 talk2:s=>{s('aR',-.5,-.35,-.3);s('eR',-1.2);s('aL',-.5,.35,.3);s('eL',-1.2)},
 swing:s=>{s('aR',-2.0,.2,-.2);s('eR',-1.1);s('aL',-.75,-.35,.1);s('eL',-.8);s('sp',.16,-.18);s('hd',.22,.1);s('lL',-.25,0,.1);s('kL',.3);s('lR',.2,0,-.1);s('kR',.15)},
 sit:s=>{s('lR',-1.5,0,-.08);s('kR',1.5);s('lL',-1.5,0,.08);s('kL',1.45);s('aR',-.75,.25,-.1);s('eR',-.85);s('aL',-.6,-.2,.12);s('eL',-.95);s('sp',.1)},
 sitUp:s=>{s('lR',-1.5,0,-.1);s('kR',1.45);s('lL',-1.5,0,.12);s('kL',1.5);s('aR',-1.5,.3,-.1);s('eR',-1.1);s('aL',-.55,-.2,.12);s('eL',-1.0);s('hd',-.1)},
 pull:s=>{s('aR',-1.5,.2,-.1);s('eR',-.5);s('aL',-1.5,-.2,.1);s('eL',-.5);s('sp',.15);s('lL',-.3);s('kL',.35);s('lR',.25);s('kR',.15)},
};
// a shopper or the keeper: only noted down here, INDOORS.tick makes them live
const person=(o,x,z,face,pose,m={})=>{const p=V(x,m.y||0,z).applyMatrix4(M),ry=new T.Euler().setFromRotationMatrix(M,'YXZ').y;folk.push({o,x:p.x,y:p.y,z:p.z,face:face+ry,pose,m})};
// what somebody carries: built once in the place where the hand is and then hung on the hand
const carry=(f,m,rot)=>{const bones=f.body.skeleton.bones,keep=[M,ST,buf,root];(m.held||[]).forEach(([side,fn,up])=>{f.g.updateMatrixWorld(true);const b=f.arms[side==='R'?1:0],h=new T.Group();inHand=h;ST=[];buf={};if(up){const q=V(0,-.3,.02).applyMatrix4(b.matrixWorld);M=mm(q.x,q.y,q.z,0,rot,0,m.s||1).premultiply(b.matrixWorld.clone().invert())}else M=new T.Matrix4();fn();inHand=null;for(const g of meshes(buf)){h.add(g)}b.add(h)});[M,ST,buf,root]=keep};
const cast=(id)=>K.CAST.find(n=>n.id===id);
const folkLook=(i,o)=>Object.assign(LOOK(i),{pad:0,scarf:0,tails:o.lash?.32:.16,beard:0},o,{id:(o&&o.id)||'shop'+i+(o?JSON.stringify(o).length:'')});
/* ---------- picture ---------- */
const ICON=k=>window.GEAR_ART[k];
const meshes=B=>{const out=[];for(const k in B){const b=B[k];if(!b.i.length)continue;const n=b.p.length/3,g=new T.BufferGeometry(),f=(a,q,z)=>g.setAttribute(a,new T.BufferAttribute(q instanceof Float32Array?q:new Float32Array(q),z));f('position',b.p,3);f('normal',b.n,3);f('uv',b.u,2);f('color',b.c,3);if(b.m==='fire')f('ao',b.h,1);else if(b.m!=='glow'){f('bk',b.bk||new Float32Array(n*4).fill(.25),4);f('ao',b.ao||new Float32Array(n).fill(1),1)}g.setIndex(n>65535?new T.BufferAttribute(new Uint32Array(b.i),1):new T.BufferAttribute(new Uint16Array(b.i),1));const m=new T.Mesh(g,MT[b.m]);m.castShadow=!b.ns&&!['glow','fire','glass','gold','liquid'].includes(b.m);m.receiveShadow=b.m!=='glow'&&b.m!=='fire';m.frustumCulled=false;if(b.m==='glass')m.renderOrder=2;out.push(m)}return out};
/* ---------- light, and where you can walk: both come from a grid of small cells that says what is solid ---------- */
const CS=.08;let grid=null;
const solidify=()=>{const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9],L=Object.values(buf).filter(b=>!b.ns&&b.m!=='glow'&&b.m!=='fire');for(const b of L)for(let i=0;i<b.p.length;i+=3)for(let j=0;j<3;j++){const v=b.p[i+j];if(v<lo[j])lo[j]=v;if(v>hi[j])hi[j]=v}
 for(let j=0;j<3;j++){lo[j]-=CS*2;hi[j]+=CS*2}const nx=Math.ceil((hi[0]-lo[0])/CS),ny=Math.ceil((hi[1]-lo[1])/CS),nz=Math.ceil((hi[2]-lo[2])/CS),o=new Uint8Array(nx*ny*nz),I=1/CS;
 for(const b of L){const p=b.p,ix=b.i;for(let t=0;t<ix.length;t+=3){const a=ix[t]*3,q=ix[t+1]*3,r=ix[t+2]*3,ax=(p[a]-lo[0])*I,ay=(p[a+1]-lo[1])*I,az=(p[a+2]-lo[2])*I,ux=(p[q]-p[a])*I,uy=(p[q+1]-p[a+1])*I,uz=(p[q+2]-p[a+2])*I,vx=(p[r]-p[a])*I,vy=(p[r+1]-p[a+1])*I,vz=(p[r+2]-p[a+2])*I;const n=Math.max(1,Math.ceil(Math.sqrt(Math.max(ux*ux+uy*uy+uz*uz,vx*vx+vy*vy+vz*vz))*1.3));for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++){const s=i/n,k=j/n;o[((ax+ux*s+vx*k)|0)+nx*(((ay+uy*s+vy*k)|0)+ny*((az+uz*s+vz*k)|0))]=1}}}
 grid={o,nx,ny,nz,lo,at:(x,y,z)=>{const i=Math.floor((x-lo[0])*I),j=Math.floor((y-lo[1])*I),k=Math.floor((z-lo[2])*I);return i>=0&&j>=0&&k>=0&&i<nx&&j<ny&&k<nz?o[i+nx*(j+ny*k)]:0}};return grid};
const DIRS=(()=>{const l=[];for(let i=0;i<40;i++){const y=1-2*(i+.5)/40,r=Math.sqrt(1-y*y),a=i*2.39996;l.push([Math.cos(a)*r,y,Math.sin(a)*r])}return l})();
const bake=()=>{const {at:solid}=grid,memo=new Map(),AR=1.25,ls=lamps.map(l=>({x:l.p.x,y:l.p.y,z:l.p.z,c:[l.c.r*l.k*GP,l.c.g*l.k*GP,l.c.b*l.k*GP],d:l.d,r:l.r}));const ws=[];for(const w of wins)for(let i=0;i<2;i++)for(let j=0;j<2;j++){const a=(i-.5)*w.w*.55,b=(j-.5)*w.h*.55;ws.push([w.p.x+w.r.x*a+w.n.x*.22,w.p.y+b,w.p.z+w.r.z*a+w.n.z*.22,w.n.x,w.n.z,w.w*w.h/4])}
 const clear=(x,y,z,dx,dy,dz,l)=>{for(let t=.13;t<l;t+=.075)if(solid(x+dx*t,y+dy*t,z+dz*t))return t;return-1};
 const one=(px,py,pz,nx,ny,nz)=>{const key=((Math.round((px+20)*22)*1024+Math.round((py+2)*22))*1024+Math.round((pz+20)*22))*343+(Math.round(nx*3)+3)*49+(Math.round(ny*3)+3)*7+Math.round(nz*3)+3;let v=memo.get(key);if(v)return v;const x=px+nx*.07,y=py+ny*.07,z=pz+nz*.07;let w=0,h=0;for(const d of DIRS){const k=d[0]*nx+d[1]*ny+d[2]*nz;if(k<.12)continue;w+=k;const t=clear(x,y,z,d[0],d[1],d[2],AR);if(t>=0)h+=k*(1-t/AR)}const ao=1-h/w*.95;let r=0,g=0,b=0,a=0;
  for(const l of ls){const dx=l.x-x,dy=l.y-y,dz=l.z-z,q=Math.hypot(dx,dy,dz)||.01;if(q>l.d)continue;const n=(dx*nx+dy*ny+dz*nz)/q*.85+.15;if(n<=0)continue;const f=1-q/l.d,k=f*f*n;if(k<.004||clear(x,y,z,dx/q,dy/q,dz/q,q-Math.max(.24,l.r))>=0)continue;r+=l.c[0]*k;g+=l.c[1]*k;b+=l.c[2]*k}
  for(const s of ws){const dx=s[0]-x,dy=s[1]-y,dz=s[2]-z,q=Math.hypot(dx,dy,dz)||.01,n=(dx*nx+dy*ny+dz*nz)/q*.85+.15,c=-(dx*s[3]+dz*s[4])/q;if(n<=0||c<=0)continue;if(clear(x,y,z,dx/q,dy/q,dz/q,q-.1)<0)a+=s[5]*n*c/(3.14*q*q+.5)}
  {const m=Math.max(r,g,b),k=1/(1+m*.3);r*=k;g*=k;b*=k}v=[r,g,b,Math.min(a,1.3),ao];memo.set(key,v);return v};
 for(const k in buf){const b=buf[k];if(b.m==='glow'||b.m==='fire')continue;const n=b.p.length/3;b.bk=new Float32Array(n*4);b.ao=new Float32Array(n);for(let i=0;i<n;i++){const j=i*3,v=one(b.p[j],b.p[j+1],b.p[j+2],b.n[j],b.n[j+1],b.n[j+2]);b.bk.set([v[0],v[1],v[2],v[3]],i*4);b.ao[i]=v[4]}}
 const q=V(0,0,0),nn=V(0,0,0),N=new T.Matrix3();for(const m of lit){m.updateMatrix();N.getNormalMatrix(m.matrix);const g=m.geometry,p=g.attributes.position,n=p.count,A=new Float32Array(n*4),O=new Float32Array(n);for(let i=0;i<n;i++){q.fromBufferAttribute(p,i).applyMatrix4(m.matrix);nn.fromBufferAttribute(g.attributes.normal,i).applyMatrix3(N).normalize();const v=one(q.x+nn.x*.03,q.y+nn.y*.03,q.z+nn.z*.03,nn.x,nn.y,nn.z);A.set([v[0],v[1],v[2],v[3]],i*4);O[i]=v[4]}g.setAttribute('bk',new T.BufferAttribute(A,4));g.setAttribute('ao',new T.BufferAttribute(O,1))}};
const finish=()=>{solidify();bake();meshes(buf).forEach(m=>root.add(m));buf={};hang0();{const [x0,y0,z0]=grid.lo,g=new T.BoxGeometry(grid.nx*CS+.3,grid.ny*CS+.3,grid.nz*CS+.3),m=new T.Mesh(g,new T.MeshBasicMaterial({color:0x2a2018,side:T.BackSide,fog:false}));m.position.set(x0+grid.nx*CS/2,y0+grid.ny*CS/2,z0+grid.nz*CS/2);root.add(m)} /* behind the walls, so that no light shows through a seam */glows();if(rays.length){const p=[],u=[],c=[],ix=[];rays.forEach(([a,d,l,k,op])=>{const n=p.length/3;C.set(k).multiplyScalar(op);a.forEach((q,i)=>{p.push(...q,q[0]+d[0]*l,q[1]+d[1]*l,q[2]+d[2]*l);u.push(i/(a.length-1),1,i/(a.length-1),0);c.push(C.r,C.g,C.b,C.r,C.g,C.b)});for(let i=0;i<a.length-1;i++)ix.push(n+i*2,n+i*2+1,n+i*2+2,n+i*2+1,n+i*2+3,n+i*2+2)});const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);const m=new T.Mesh(g,rayM);m.frustumCulled=false;m.renderOrder=4;root.add(m);extra.rays=m}
 return{root,grid,lamps,folk,wins,skies,waits,extra}};
const rayM=new T.MeshBasicMaterial({map:canvas(64,64,x=>{const g=x.createLinearGradient(0,0,0,64);g.addColorStop(0,'#fff');g.addColorStop(1,'#000');x.fillStyle=g;x.fillRect(0,0,64,64);const h=x.createLinearGradient(0,0,64,0);h.addColorStop(0,'#000');h.addColorStop(.25,'rgba(0,0,0,0)');h.addColorStop(.75,'rgba(0,0,0,0)');h.addColorStop(1,'#000');x.fillStyle=h;x.fillRect(0,0,64,64)}),vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false});
const shaft=(pts,dir,len,c,op)=>rays.push([pts,dir,len,c,op]);
const motes=(n,b,c,s=.022)=>{drift=1;for(let i=0;i<n;i++)halo(R(b[3],b[0]),R(b[4],b[1]),R(b[5],b[2]),R(s*1.6,s*.6),c,.8);drift=0};
const arch=(m,W,H,r,spring,d,c,z)=>{const p=[[-W/2,0],[-W/2,H],[W/2,H],[W/2,0],[r,0]];for(let i=0;i<=20;i++){const a=i/20*Math.PI;p.push([Math.cos(a)*r,spring+Math.sin(a)*(H-spring-.25)])}p.push([-r,0]);ext(m,p,d,c,0,0,z,{bv:.02})};
const coat=(x,y,z,c,tr,o={})=>at(x,y,z,o.ry||0,()=>{const l=o.l||.95;tor('metal',0,.1,0,.035,.006,0x9aa0a8,{arc:4.4});rod('wood',[-.2,.0,0],[.2,.0,0],.014,0x9a6e42);ext(o.m||'leather',[[-.07,.02],[-.23,-.03],[-.3,-.5],[-.21,-.53],[-.17,-.22],[-.19,-l*.6],[-.25,-l],[.25,-l],[.19,-l*.6],[.17,-.22],[.21,-.53],[.3,-.5],[.23,-.03],[.07,.02],[0,-.09,-.07,.02]],.07,c,0,0,0,{bv:.022});box('cloth',0,-l+.02,.062,.44,.04,.012,tr);box('cloth',0,-l+.06,.06,.035,l-.16,.012,tr);box('leather',0,-.52,.058,.37,.05,.02,0x4a2f20);box('gold',0,-.525,.07,.05,.06,.012,0xd8a848)});
const boots=(x,y,z,c,ry=0)=>at(x,y,z,ry,()=>[-.07,.07].forEach(s=>{lathe('leather',s,0,0,[[.045,.03],[.05,.08],[.045,.16],[.06,.32],[.055,.32]],c,{seg:14});put('leather',new T.SphereGeometry(.055,12,8),c,s,.035,.05,{s:[.9,.65,1.7]});box('flat',s,0,.04,.09,.018,.2,0x2a1c14);tor('leather',s,.3,0,.058,.01,0xd8c090,{rx:Math.PI/2})}));
const bolt=(x,y,z,c,r=.07,l=.62)=>{put('cloth',new T.CylinderGeometry(r,r,l,16),c,x,y,z,{rx:Math.PI/2});put('wood',new T.CylinderGeometry(.018,.018,l+.05,8),0x9a6e42,x,y,z,{rx:Math.PI/2})};
const herbs=(x,y,z,c,o={})=>at(x,y,z,R(6),()=>{rod('flat',[0,0,0],[0,.2,0],.004,0xb09a6a);for(let i=0;i<14;i++){const a=i*2.4,l=R(.42,.26);rod('flat',[0,0,0],[Math.sin(a)*.09,-l,Math.cos(a)*.09],.005,0x5a7a3c);for(let j=0;j<4;j++)ball('cloth',Math.sin(a)*.09*(j+1.5)/5,-l*(j+1.5)/5,Math.cos(a)*.09*(j+1.5)/5,.024,j>1&&o.f?o.f:c,{seg:6,seg2:5,s:[1,1.5,.6]})}tor('cloth',0,-.03,0,.025,.01,0xc9a86a,{rx:Math.PI/2})});
// The street side of a room: door, shop windows and whatever stands beside them. In here +x is the left hand when you look at the door
const front=(m,W,D,H,c,o)=>at(0,0,D/2,Math.PI,()=>{const w=Math.min(1.7,W/2-1.75),ws=[-1,1].map(s=>({x:s*(W/4+.45),y:1.05,w,h:1.55}));wall(m,W,H,c,ws);if(o.wood)[-1,1].forEach(s=>at(s*(W/4+.42),0,0,0,()=>wains(W/2-.84,.95,o.wood,[],{c2:o.dk})));ws.forEach(q=>win(q,{c:o.dk,curt:o.curt,bright:1.3}));
 door(o.door||0x6b4630,{f:o.dk});tor('gold',.5,2.62,.16,.05,.012,0xd9a94a);lathe('gold',.5,2.46,.16,[[.07,0],[.06,.02],[.04,.08],[.012,.12],[0,.13]],0xe0b24e);box('wood',0,2.55,.05,1.7,.42,.06,o.dk);sign(1.35,.3,'STREET',0,2.76,.075,{bg:'#3d2a1c'});at(0,.009,0,0,()=>rug(1.5,.8,0,.72,0,rugStd(o.rug||'#4a3a2c','#5c4834','#b99a66')));
 [-1,1].forEach(s=>lantern(s*1.02,1.75,.16,{k:2.2,d:5,s:1.0}));if(o.more)o.more(W)});
const coats=(x,l)=>at(x,0,0,0,()=>{box('wood',0,1.75,.03,.24*l.length+.2,.12,.04,0x5a3d28);l.forEach((q,i)=>coat(-.12*(l.length-1)+i*.24,1.7,.13,q[0],q[1],{ry:1.1,l:.85}))});
const settle=(x,c)=>at(x,0,.36,0,()=>{bench(0,0,1.35,0,c);box('cloth',0,.46,0,1.2,.05,.3,0x8a3a34,{r:.02})});
const FRONT={
 blade:{wood:0x7a5236,dk:0x452d1c,more:W=>{at(W/2-.55,0,.5,.2,()=>{crate(0,0,0,.62,.1);at(0,.62,0,0,()=>{shield(.7,0x8a2428,0xc9ced6,0,.3,.05,{sym:'x',rx:-.3})})});at(-W/2+.5,0,.5,0,()=>{barrel(0,0,0,.3,.7,0x8a5f3a,{open:1});for(let i=0;i<5;i++)rod('wood',[Math.sin(i*1.3)*.12,.3,Math.cos(i*1.3)*.12],[Math.sin(i*1.3)*.22,2.0,Math.cos(i*1.3)*.2],.016,0x8a6540)})}},
 plate:{dk:0x49372b,rug:'#1d3566',more:W=>{at(W/2-.6,0,.55,-.2,()=>{crate(0,0,0,.66,0);helm(0,.66,0,0xb4bcc8,1,.4)});at(-W/2+.55,0,.5,.3,()=>{crate(0,0,0,.6,0);crate(.05,.6,0,.42,.4);})}},
 coat:{wood:0x7d5738,dk:0x5f4129,curt:0xc8763a,rug:'#2f5a44',more:W=>{at(W/2-.5,0,.55,0,()=>pot(0,0,0,.2,0xb8603c,[0x5f9a4a,0x7ab85a],{n:22,h:1.3}));at(-W/2+.6,0,.6,.2,()=>{basket(0,0,0,.3,.4);[0,1,2,3].forEach(i=>bolt(-.12+(i%2)*.2,.42+(i>1)*.14,0,[0x2f7a78,0xc8563a,0xe8c860,0x5a4a8a][i],.075,.7))})}},
 forge:{dk:0x3f2c20,door:0x5a3f2a,rug:'#2a221e',more:W=>{at(W/2-.6,0,.6,.1,()=>{barrel(0,0,0,.32,.85,0x6b4a30)});at(-W/2+.75,0,.6,-.1,()=>{crate(0,0,0,.7,0,0x6b4a30);for(let i=0;i<5;i++)rod('metal',[-.3,.74+.03*(i%2),-.2+i*.09],[.45,.74+.03*(i%2),-.2+i*.09],.018,0x7d838c)})}},
 potion:{wood:0x54403a,dk:0x3f2f2a,curt:0x5a3a7a,rug:'#3c2a62',more:W=>{at(W/2-.5,0,.55,0,()=>pot(0,0,0,.22,0x3a6a8a,[0x3f7a5a,0x5a9a6a],{n:24,h:1.4,fl:[0xd890e0,0xb070e0]}));at(-W/2+.5,0,.55,0,()=>{crate(0,0,0,.6,.1,0x6b5040);for(let i=0;i<5;i++)bottle(-.18+(i%3)*.17,.6,-.12+(i>2)*.2,i%4,[0xd9303a,0x38b85a,0x3a7ae0,0xe89a2a,0x9a4ae0][i],1.4)})}},
 bread:{wood:0xb98a58,dk:0x8a5c36,curt:0xe8b04a,rug:'#a8402f',more:W=>{at(W/2-.55,0,.6,0,()=>{basket(0,0,0,.28,.45);for(let i=0;i<6;i++)loaf(Math.sin(i)*.12,.44+(i>3)*.08,Math.cos(i)*.12,i%2,i,1.1)});at(-W/2+.5,0,.5,0,()=>pot(0,0,0,.19,0xc8683c,[0x5f9a4a,0x7ab85a],{n:20,h:1.1,fl:[0xff6a5a,0xffd04a]}))}},
 inn:{wood:0x6f4c32,dk:0x4a3222,curt:0x8a2f34,rug:'#5c1f24',more:W=>{coats(-1.95,[[0x3a4f6a,0xd8dce4],[0x6b4630,0xd9b878],[0x4a5a34,0xd9b878]]);settle(W/2-1.0,0x6f4c32);at(-W/2+.6,0,.6,0,()=>pot(0,0,0,.24,0xb8603c,[0x4f8a3a,0x6aa04a],{n:24,h:1.4}));shield(1,0x8a2f34,0xd8b058,W/4+.45,3.6,.06,{sym:'x'})}},
};
// a piece that moves by itself later, such as a door leaf
const part=(x,y,z,fn)=>{const keep=[M,ST,buf];M=new T.Matrix4();ST=[];buf={};fn();const g=new T.Group();meshes(buf).forEach(m=>{const a=m.geometry.attributes.bk;if(a)for(let i=0;i<a.count;i++)a.setXYZW(i,.3,.22,.13,.06);g.add(m)});[M,ST,buf]=keep;g.position.set(x,y,z);root.add(g);return g};
const ceil=(w,d,h,c)=>box('wood',0,h,0,w+.5,.08,d+.5,c,{r:0,shell:1});
const ROOMS={};
ROOMS.blade=()=>{seed(77);const W=8.6,D=8.4,H=4.1,dk=0x5a3b26,md=0x7a5236;
planks('wood',W,D,0x8a6242);
const wn=[{x:-1.9,y:1.15,w:1.5,h:1.75},{x:1.0,y:1.15,w:1.5,h:1.75}];
at(0,0,-D/2,0,()=>{wall('ashlar',W,H,0xd9cfbe);wains(W,1.05,dk,[],{c2:0x452d1c})});
at(-W/2,0,0,Math.PI/2,()=>{wall('plaster',D,H,0xe4d2b0,wn);wains(D,1.0,dk,[],{c2:0x452d1c});wn.forEach(q=>win(q))});
at(W/2,0,0,-Math.PI/2,()=>{wall('plaster',D,H,0xe4d2b0);wains(D,1.0,dk,[],{c2:0x452d1c})});
front('plaster',W,D,H,0xe4d2b0,FRONT.blade);ceil(W,D,H,0x6a4a32);beams(W,D,H,4,0x4a3020);posts(W,H,[-D/2+.1,-2.1,0,2.1],0x4a3020);
rug(1.9,5.2,-.3,.9,0,rugStd('#6e1c22','#8c2a2c','#d8ac58'));
// back wall: crest with the great swords
banner(1.15,2.1,'#7d2024','#e2b65a',q=>{q.beginPath();q.moveTo(0,-90);q.lineTo(16,-60);q.lineTo(12,50);q.lineTo(-12,50);q.lineTo(-16,-60);q.closePath();q.fill();q.fillRect(-46,46,92,14);q.fillRect(-7,60,14,40)},-3.15,3.75,-D/2+.04);
banner(1.15,2.1,'#7d2024','#e2b65a',q=>{q.beginPath();q.moveTo(0,-90);q.lineTo(16,-60);q.lineTo(12,50);q.lineTo(-12,50);q.lineTo(-16,-60);q.closePath();q.fill();q.fillRect(-46,46,92,14);q.fillRect(-7,60,14,40)},3.2,3.75,-D/2+.04);
at(0,2.75,-D/2+.14,0,()=>{[-1,1].forEach(s=>gear('w3',s*.42,-.42,.05*(s+1),{rz:s*.85,s:1.45}));shield(1.25,0x8a2428,0xc9ced6,0,-.02,.16,{sym:'x'})});
// tall sword shelves either side of the counter wall
[-2.05,2.05].forEach((x,j)=>at(x,1.15,-D/2+.1,0,()=>{box('wood',0,0,0,1.15,1.35,.05,0x4a3020);box('wood',0,.02,.05,1.15,.07,.12,md);box('wood',0,.95,.05,1.15,.05,.09,md);for(let i=0;i<4;i++)gear(['w1','w2','w1','w2'][i],-.42+i*.28,.27,.1,{s:1.02})}));
// counter with the smith behind it
at(0,0,-2.55,0,()=>{counter(3.3,.72,1.02,0x6f4a30,{c2:0x4a3020,top:0x8a6040,c3:0x7d553a});at(.2,1.02,.02,0,()=>{box('cloth',0,0,0,1.15,.035,.36,0x7d2028,{r:.015});gear('w4',.45,.075,.0,{rz:Math.PI/2,rx:0,ry:0,s:.85});});candle(-1.4,1.02,-.1,.14);candle(-1.28,1.02,.06,.09);at(-1.05,1.02,.05,.3,()=>{box('leather',0,0,0,.3,.05,.22,0x4a2a20);box('flat',0,.05,0,.27,.012,.2,0xf0e4c8)});for(let i=0;i<7;i++)cyl('gold',1.25+R(.16),1.02+(i%3)*.012,R(.16),.03,.01,0xe8bb4a,{seg:12});hammer(1.5,1.04,.0,{rx:Math.PI/2,ry:.6})});
// left: glass case under the windows
at(-W/2+.62,0,.2,Math.PI/2,()=>{counter(3.6,.7,.78,0x6f4a30,{c2:0x4a3020,top:0x7a5236,c3:0x7d553a});at(0,.78,0,0,()=>{box('cloth',0,.0,0,3.3,.05,.55,0x24365e,{r:.02});['w1','w2','w3','w2'].forEach((k,i)=>gear(k,-1.32+i*.78,.09,.18,{rx:-Math.PI/2+.05,rz:-.0,s:.62+.0*i}));for(let i=0;i<5;i++){const x=-1.62+i*.81;rod('gold',[x,0,.3],[x,.34,.3],.012,0xc79a4a);rod('gold',[x,0,-.3],[x,.34,-.3],.012,0xc79a4a);rod('gold',[x,.34,-.3],[x,.34,.3],.012,0xc79a4a)}[-.3,.3].forEach(z=>rod('gold',[-1.62,.34,z],[1.62,.34,z],.012,0xc79a4a));box('glass',0,.05,0,3.24,.29,.6,0xdff0ff,{noshadow:1,r:.004})})});
// right wall: racks of blades, spears, bows
at(W/2-.12,0,-.75,-Math.PI/2,()=>{box('wood',0,1.2,0,3.4,1.75,.06,0x4a3020);[1.25,2.12].forEach(y=>{box('wood',0,y,.08,3.4,.06,.14,md);for(let i=0;i<9;i++)if(!(i===4&&y<1.5))gear(['w1','w2','w3','w1','w2','w4','w1','w3','w2'][i],-1.5+i*.375,y+.2,.11,{s:y>2?.78:.72,ry:0})});
 at(0,0,.38,0,()=>{box('wood',0,.12,0,3.2,.08,.42,md);box('wood',0,.72,0,3.2,.06,.4,md);[-1.6,0,1.6].forEach(x=>{box('wood',x,0,0,.09,.85,.5,0x4a3020)});for(let i=0;i<9;i++){if(i===4)continue;const x=-1.45+i*.36;gear(['w2','w1','w3','w2','w1','w2','w3','w1','w2'][i],x,1.0,.0,{rz:Math.PI,s:.92,rx:.12})}})});
// barrel of plain swords, crates, dummy
at(2.0,0,-1.55,0,()=>{barrel(0,0,0,.3,.7,0x8a5f3a,{open:1});for(let i=0;i<6;i++){const a=i*1.05;gear(i%2?'w1':'w2',Math.sin(a)*.14,.98,Math.cos(a)*.14,{rz:Math.PI+Math.sin(a)*.16,rx:Math.cos(a)*.16,ry:0,s:.92})}});
// the star piece: runed greatblade on a pedestal
at(-.35,0,-.35,0,()=>{lathe('smooth',0,0,0,[[0,0],[.42,0],[.42,.1],[.34,.14],[.27,.2],[.25,.72],[.33,.8],[.36,.84],[.36,.92],[0,.92]],0xd9d4ca,{seg:8});cyl('cloth',0,.92,0,.28,.03,0x24365e);gear('w4',0,2.02,0,{rz:Math.PI,s:.95});halo(0,1.6,-.05,1.5,0x6fb4ff,.32);light(0,1.55,.35,0x7fc0ff,.9,3,.08)});
lantern(-1.5,2.75,.3,{hang:1.0,k:5.5,d:10});lantern(1.6,2.75,.3,{hang:1.0,k:5.5,d:10});lantern(0,2.9,-2.6,{hang:.8,k:4.2,d:8});
const g=cast('garrick');person(g.look.id?g.look:{...g.look,id:'cast-garrick'},.95,-3.15,-.12,'lean',{name:'Garrick',role:'Weaponsmith',look:[-.05,.1]});
person(folkLook(4,{coat:0x3f5f86,lash:0,beard:0,style:'short',hair:0x6b4128,wide:1.05,apron:0,id:'b1'}),1.75,.35,1.25,'holdR',{look:[.0,-.1],held:[['R',()=>gear('w2',0,-.3,.02,{rx:1.35,s:.9})]]});
person(folkLook(1,{coat:0x4f7a5a,lash:1,style:'tail',hair:0xc79a5a,skin:0xf0c8a8,apron:0,id:'b2'}),-1.75,-1.35,2.35,'chin',{});
person(folkLook(2,{coat:0x8a4a3a,lash:0,style:'short',beard:1,hair:0x3a2a22,apron:0,id:'b3'}),-2.55,-.15,-1.45,'bend',{});
person(folkLook(3,{coat:0xc08a3a,lash:0,beard:0,style:'short',hair:0xa84a2a,skin:0xe8b898,wide:.96,apron:0,id:'b4'}),-1.15,.55,2.35,'up',{s:.68});
const dir=[-1,.72,.36];[[-W/2,2.4,1.9],[-W/2,2.4,-1.0]].forEach(([x,y,z])=>{for(let i=0;i<4;i++)shaft([[x+.1,y+.4-i*.3,z-.7],[x+.1,y+.4-i*.3,z+.7]],[1,-.95,-.42],3.2,0xffe6b8,.05)});motes(50,[-3.6,.6,-2.5,.5,2.8,2.4],0xffe9c0);
return{W,D,H,sun:{dir,c:0xffe2ae,k:3.2},cool:[-1,.3,0],ambk:.95,hemi:.2,exp:1.02}};
ROOMS.plate=()=>{seed(31);const W=9.2,D=8.8,H=4.5,dk=0x49372b,st=0xc9ccd2;
floorS('slab',W,D,0xb4b6bc);
const wn=[{x:-2.3,y:1.75,w:1.05,h:1.9},{x:.1,y:1.75,w:1.05,h:1.9},{x:2.5,y:1.75,w:1.05,h:1.9}];
at(0,0,-D/2,0,()=>{wall('ashlar',W,H,st);box('smooth',0,0,.05,W,.3,.12,0x9a9da6)});
at(-W/2,0,0,Math.PI/2,()=>{wall('ashlar',D,H,st,wn);box('smooth',0,0,.05,D,.3,.12,0x9a9da6);wn.forEach(q=>win(q,{c:0x5b5e66}))});
at(W/2,0,0,-Math.PI/2,()=>{wall('ashlar',D,H,st);box('smooth',0,0,.05,D,.3,.12,0x9a9da6)});
front('ashlar',W,D,H,st,FRONT.plate);ceil(W,D,H,0x8a8c94);[-1.55,1.75].forEach(z=>arch('smooth',W,H,W/2-.42,2.3,.42,0xc4c6cd,z));beams(W,D,H,3,0x4a3526,{brace:0});
rug(1.9,6.2,0,.8,0,rugStd('#1d3566','#28488a','#c9ced6'));
const sy=q=>{q.beginPath();q.moveTo(-52,-56);q.quadraticCurveTo(0,-84,52,-56);q.quadraticCurveTo(58,20,0,70);q.quadraticCurveTo(-58,20,-52,-56);q.stroke();q.beginPath();q.moveTo(0,-50);q.lineTo(0,48);q.moveTo(-34,-14);q.lineTo(34,-14);q.stroke()};
[-1.55,1.55].forEach(x=>banner(1.0,2.3,'#21407c','#dfe5ee',sy,x,4.05,-D/2+.04));
at(0,2.75,-D/2+.1,0,()=>shield(1.75,0x2c4f94,0xc9ced6,0,.55,.0));
// counter, Hilda, helmets on it
at(0,0,-2.75,0,()=>{counter(3.4,.74,1.04,0x5f4733,{c2:0x3d2c20,top:0x7d6048,c3:0x6b513b});[-1.55,1.55].forEach(x=>box('metal',x,.1,.4,.06,.85,.03,0x767c86));helm(-1.2,1.04,0,0xb9c2cd,1,.3);helm(1.22,1.04,0,0xc9ced6,2,-.35);at(-.45,1.04,.05,.25,()=>{box('leather',0,0,0,.3,.045,.22,0x2f3f66);box('flat',0,.045,0,.27,.012,.2,0xf0e4c8)});candle(-1.52,1.04,.1,.12);hammer(.62,1.06,.05,{rx:Math.PI/2,ry:.5})});
// armor row under the windows
[['a4',1.2],['a5',-.55],['a6',-2.45]].forEach(([k,z],i)=>at(-W/2+1.05,0,z,Math.PI/2-.25,()=>{box('smooth',0,0,0,1.15,.16,1.0,0xb9bcc4,{r:.03});box('smooth',0,.16,0,.95,.12,.82,0xcfd2d8,{r:.03});stand(k,0,0,0,{y:.26})}));
[2.3,.35,-1.5,-3.4].forEach(z=>{});
// helmets and shields on the right wall
at(W/2-.06,0,.1,-Math.PI/2,()=>{[[-.95,.0,0x2c4f94,'c'],[0,.12,0x9a2c30,'x'],[.95,.0,0x3f6a48,'b']].forEach(([x,y,c,s])=>shield(1.12,c,0xc9ced6,x,3.0+y,.08,{sym:s}));
 at(0,0,.26,0,()=>{shelf(2.8,2.0,.44,[.12,.72,1.36],dk,{bc:0x5b4636,tc:0x5b4636,mid:2});for(let i=0;i<6;i++){helm(-1.15+i*.46,1.36,.02,[0xc3cad3,0x8f98a5,0xd2b06a,0xb4bcc8,0x9aa3ae,0xc9ced6][i],i%3,R(.4,-.4))}for(let i=0;i<3;i++){boots(-1.15+i*.36,.72,.02,0x8f98a5,R(.2,-.2));}for(let i=0;i<3;i++)shield(.6,[0x2c4f94,0x9a2c30,0xd0a03a][i],0xc9ced6,.25+i*.42,1.0,-.05,{sym:'xbc'[i],rx:-.18});for(let i=0;i<5;i++)box('metal',-1.1+i*.55,.12,0,.42,.18,.3,[0x9aa3ae,0x7d8590][i%2],{r:.05})})});
// fitting platform and mirror
at(2.25,0,.75,-.9,()=>{cyl('wood',0,0,0,.78,.12,0x5b4030,{seg:36});cyl('cloth',0,.12,0,.68,.05,0x28488a,{seg:36});});
at(3.42,0,.75,-Math.PI/2-.12,()=>{box('wood',0,0,0,1.12,.12,.4,dk);box('wood',0,.1,0,1.1,2.15,.08,0x7a5638,{r:.03});box('gloss',0,.22,.035,.92,1.92,.02,0x6d86a0);lathe('gold',0,2.26,0,[[0,0],[.12,0],[.09,.07],[.03,.1],[.04,.15],[0,.18]],0xc79a4a)});
stand('a4',1.95,-3.55,-.2,{});barrel(-3.3,0,-3.7,.32,.88,0x6b4a30);at(-3.3,.88,-3.7,.3,()=>helm(0,0,0,0x9aa3ae,0));for(let i=0;i<4;i++)rod('wood',[3.55+i*.12,0,-3.75],[3.75+i*.14,2.6,-4.2],.018,0x7a5638);for(let i=0;i<4;i++)lathe('metal',3.75+i*.14,2.58,-4.2,[[0,0],[.045,.06],[0,.32]],0xc9d0da,{seg:4});
[[-1.5,-1.55],[1.5,-1.55],[-1.5,1.75],[1.5,1.75]].forEach(([x,z])=>lantern(x,3.05,z,{hang:1.0,k:6.5,d:9,c:0xffb870}));
const h=cast('hilda');person({...h.look,id:'cast-hilda'},.35,-3.35,-.05,'hips',{name:'Hilda',role:'Heavy armor',look:[0,.05]});
person(folkLook(3,{coat:0x6a4a34,lash:0,beard:1,style:'short',hair:0x6b4128,skin:0xe0a882,wide:1.14,pad:2,apron:0,id:'p1'}),2.25,.75,1.45,'cross',{y:.17,look:[.05,-.35]});
person(folkLook(1,{coat:0x8a3a44,lash:1,style:'bob',hair:0x2a2024,skin:0x9a6644,apron:0,id:'p2'}),-2.2,.45,-2.05,'chin');
person(folkLook(6,{coat:0x3f5a6a,lash:0,beard:0,style:'short',hair:0xc79a5a,skin:0xf0c8a8,wide:1.0,apron:0,id:'p3'}),-1.7,-.55,-1.5,'point');
person(folkLook(7,{coat:0x4f6a4a,lash:1,style:'tail',hair:0xa84a2a,skin:0xe8b898,apron:0,id:'p4'}),1.75,-1.35,.35,'hold',{held:[['R',()=>helm(.17,-.03,.06,0xc3cad3,1,0),1]]});
for(let j=0;j<3;j++){const z=[-2.5,-.1,2.3][j];for(let i=0;i<3;i++)shaft([[-W/2+.1,3.4-i*.5,z-.45],[-W/2+.1,3.4-i*.5,z+.45]],[1,-.72,.25],3.8,0xcfe2ff,.045)}motes(40,[-3.6,.6,-2.5,1.5,3,2.4],0xe6f0ff);
return{W,D,H,sun:{dir:[-1,.72,-.25],c:0xfff0d8,k:3.2},cool:[-1,.3,0],coolc:0xb8d4ff,amb:0xe6e2e4,bounce:0xd8d2cc,ambk:1.0,exp:1.06,lo:0x1a3354}};
ROOMS.coat=()=>{seed(53);const W=8.2,D=7.8,H=3.7,dk=0x5f4129,wc=0x9dB08a;
planks('wood',W,D,0xa67a4e);
const wn=[{x:-.35,y:.95,w:2.5,h:1.95}];
at(0,0,-D/2,0,()=>{wall('plaster',W,H,wc)});
at(-W/2,0,0,Math.PI/2,()=>{wall('plaster',D,H,wc,wn);wains(D,.9,0x7d5738,[],{c2:dk});wn.forEach(q=>win(q,{n:3,curt:0xc8763a,sill:()=>{box('wood',0,-.5,.42,2.7,.1,.7,0x8a6242);box('wood',0,-.95,.5,2.6,.45,.5,0x7d5738);box('cloth',0,-.4,.42,2.5,.12,.62,0x4f7a5a,{r:.05});[-.95,-.55,.95].forEach((x,i)=>box('cloth',x,-.3,.24,.42,.4,.14,[0xd99a3c,0xb8503a,0xe8dcc0][i],{r:.06,rx:-.25,rz:i*.1-.1}))}}))});
at(W/2,0,0,-Math.PI/2,()=>{wall('plaster',D,H,wc);wains(D,.9,0x7d5738,[],{c2:dk})});
front('plaster',W,D,H,wc,FRONT.coat);ceil(W,D,H,0x8a6242);beams(W,D,H,4,dk);posts(W,H,[-D/2+.1,-1.95,0,1.95],dk);
rug(3.0,3.4,-.1,.55,0,rugStd('#2f5a44','#b8603a','#ecd8a4'));
// wall of cloth
at(0,0,-D/2+.38,0,()=>{shelf(5.4,3.0,.7,[.1,.72,1.34,1.96,2.5],0x7a5434,{mid:6,bc:0x5f4129,tc:dk});const cs=[0x9a2f34,0xc8563a,0xd9943c,0xe8c860,0x7fa05a,0x3f7a5a,0x3f7f8f,0x3a5a94,0x5a4a8a,0x8a4a84,0xd890a0,0xece0c8];let n=0;[.1,.72,1.34,1.96].forEach((y,r)=>{for(let c=0;c<6;c++){const x=-2.7+.45+c*.9,hu=(c*2+r)%12;for(let i=0;i<9;i++){const row=i<4?0:i<7?1:2,k=i<4?i:i<7?i-4:i-7;const col=new T.Color(cs[(hu+(i%3===2?1:0))%12]).multiplyScalar(R(1.12,.82)).getHex();bolt(x-.3+k*.19+row*.095,y+.085+row*.15,.02,col,.082)}}});for(let i=0;i<7;i++)basket(-2.3+i*.78,2.5,.02,.2,.2);for(let i=0;i<7;i++)for(let j=0;j<4;j++)ball('cloth',-2.3+i*.78+R(.1,-.1),2.7+R(.04),R(.1,-.08),.075,cs[(i*2+j)%12],{seg:10})});
at(3.35,0,-D/2+.1,0,()=>banner(1.0,1.9,'#c06a34','#fbeecb',q=>{q.beginPath();q.moveTo(-50,-58);q.lineTo(-30,-18);q.lineTo(30,-18);q.lineTo(50,-58);q.lineTo(56,4);q.lineTo(0,58);q.lineTo(-56,4);q.closePath();q.fill();q.fillStyle='#8a3f1c';[-22,22].forEach(x=>{q.beginPath();q.arc(x,4,6,0,7);q.fill()});q.beginPath();q.arc(0,46,8,0,7);q.fill()},0,3.25,0));
// Perrin's cutting table
at(1.05,0,-1.9,0,()=>{counter(2.9,.95,.94,0x8a6040,{c2:dk,top:0xa67a4e,c3:0x9a7048});sheet('cloth',(u,v)=>{const x=-1.0+u*1.25,d=v*1.35;return d<.5?[x,.952+.004*Math.sin(u*30),.0+d]:[x+Math.sin(d*6)*.01,.952-(d-.5)*.9,.535+Math.sin(u*16)*.02*(d-.5)*2]},30,20,0x2f7a78);[0,1].forEach(i=>bolt(-.95+i*.2,1.02,-.25,[0x2f7a78,0xb8503a][i],.08,.7));
 [-1,1].forEach(s=>{rod('metal',[.62,.965,.2],[.62+s*.05,.965,-.08],.009,0xc9d0da,{r2:.003});tor('metal',.62-s*.035,.965,.24,.03,.007,0x3a3d44,{rx:Math.PI/2})});for(let i=0;i<6;i++){const x=.85+(i%3)*.12,z=-.25+(i>2)*.13;cyl('wood',x,.94,z,.036,.012,0xb98a52);cyl('cloth',x,.952,z,.03,.075,[0xc83a3a,0xe8b83a,0x3a7ac8,0xf2ead6,0x4a9a5a,0x8a4a9a][i]);cyl('wood',x,1.027,z,.036,.012,0xb98a52)}ball('cloth',1.25,.985,.12,.065,0xb8323a,{s:[1,.75,1]});for(let i=0;i<5;i++)rod('metal',[1.25+Math.sin(i)*.03,1.02,.12+Math.cos(i*2)*.03],[1.25+Math.sin(i)*.07,1.09,.12+Math.cos(i*2)*.06],.002,0xe6ebf0);sheet('flat',(u,v)=>[.1+u*.6,.955+.01*Math.sin(u*5),.42-v*.42],10,2,0xf0e4c4)});
// rail of coats on the right
at(W/2-.55,0,-.3,-Math.PI/2,()=>{rod('wood',[-1.6,1.78,0],[1.6,1.78,0],.024,0x7a5434);[-1.55,0,1.55].forEach(x=>{rod('wood',[x,0,0],[x,1.78,0],.03,dk);box('wood',x,0,0,.09,.06,.6,dk)});const l=[[0x6b4630,0xd9b878],[0x3f6a4a,0xe8d8a4],[0x8a5a34,0xe8dcc0],[0x7a3a2c,0xd9a84c],[0x3a4f6a,0xd8dce4],[0x9a7044,0x5a3a24],[0x4a5a34,0xd9b878],[0x5f3f54,0xe0c890]];l.forEach(([c,t],i)=>coat(-1.36+i*.39,1.66,0,c,t,{ry:.95+R(.25,-.12),l:R(1.05,.85)}));for(let i=0;i<6;i++)boots(-1.3+i*.5,0,.12,[0x6b4630,0x4a3020,0x8a5a34,0x5a3a2a,0x3f3028,0x7a5434][i],R(.3,-.3))});
at(W/2-.06,0,-.3,-Math.PI/2,()=>{box('wood',0,2.2,.16,3.2,.05,.32,0x8a6242);for(let i=0;i<5;i++)at(-1.25+i*.62,2.25,.17,0,()=>{lathe(i%2?'cloth':'leather',0,0,0,[[0,.01],[.2,0],[.205,.012],[.1,.03],[.095,.13],[.05,.16],[0,.15]],[0x4f7a5a,0x7a5434,0x3a4f6a,0x9a5a34,0x5a4a3a][i]);tor('leather',0,.045,0,.1,.012,0xd9b878,{rx:Math.PI/2});rod('cloth',[.09,.05,0],[.2,.28,-.08],.014,[0xe8dcc0,0xc8563a][i%2],{r2:.004})})});
// leather armor on stands
stand('a2',-2.55,-2.15,.45);stand('a3',-1.35,-2.45,.2);stand('a1',2.55,1.75,-.75);
// hide on a frame, basket of wool, mirror
at(-3.62,0,-2.95,.75,()=>{[-.55,.55].forEach(x=>rod('wood',[x,0,0],[x,1.9,-.15],.03,dk));[.25,1.8].forEach(y=>rod('wood',[-.62,y,-.02-y*.07],[.62,y,-.02-y*.07],.026,dk));sheet('leather',(u,v)=>{const a=(u-.5)*2,b=(v-.5)*2,r=1-.16*Math.cos(4*Math.atan2(b,a))*-1*Math.hypot(a,b)*.8;return[a*.42*r,1.02+b*.62*r,-.07-(1.02+b*.6)*.07+.05]},14,14,0xb98a5a)});
basket(-.55,0,2.0,.3,.26);for(let i=0;i<8;i++)ball('cloth',-.55+Math.sin(i*2.4)*.14,.27+(i%2)*.05,2.0+Math.cos(i*2.4)*.14,.1,[0xc8563a,0xe8c860,0x3f7f8f,0xece0c8,0x8a4a84][i%5],{seg:12});
[[-1.4,.35],[1.5,.35],[.9,-2.1]].forEach(([x,z])=>lantern(x,2.55,z,{hang:.8,k:4.6,d:9}));
const g=cast('perrin');person({...g.look,id:'cast-perrin'},1.1,-2.72,-.05,'lean',{name:'Perrin',role:'Light armor'});
person(folkLook(1,{coat:0x7a4f86,lash:1,style:'bob',hair:0x6b4128,skin:0xe0a882,apron:0,id:'c1'}),2.35,-.35,1.45,'pointL',{});
person(folkLook(5,{coat:0x3a5a94,lash:1,style:'tail',hair:0xc79a5a,skin:0xf0c8a8,apron:0,id:'c2'}),.2,-.75,2.9,'hold',{held:[['R',()=>{box('cloth',.17,-.02,.06,.42,.1,.3,0xd9943c,{r:.04})},1]]});
person(folkLook(8,{coat:0x6a5a4a,lash:0,beard:1,style:'short',hair:0x9a9088,skin:0xc98a60,wide:1.1,apron:0,id:'c3'}),-1.75,-1.15,-2.75,'back');
person(folkLook(2,{coat:0xc0504a,lash:1,style:'bob',hair:0xa84a2a,skin:0xf0c8a8,apron:0,id:'c4'}),-3.52,-.55,1.45,'sit',{s:.72,y:.3});
for(let i=0;i<5;i++)shaft([[-W/2+.1,2.8-i*.38,-.9],[-W/2+.1,2.8-i*.38,1.5]],[1,-.72,-.2],3.6,0xffe2b0,.045);motes(45,[-3.4,.5,-2,1.5,2.6,2.2],0xffe9c0);
return{W,D,H,sun:{dir:[-1,.72,.2],c:0xffdfa8,k:3.2},cool:[-1,.3,0],ambk:1.05,exp:1.0}};
ROOMS.forge=()=>{seed(19);const W=9,D=8.4,H=4.7,dk=0x3f2c20,st=0xb3a698;
floorS('sett',W,D,0x968c84);
const wn=[{x:-1.3,y:0,w:2.7,h:3.0}];
at(0,0,-D/2,0,()=>wall('rubble',W,H,st));at(-W/2,0,0,Math.PI/2,()=>wall('rubble',D,H,st));
at(W/2,0,0,-Math.PI/2,()=>{wall('rubble',D,H,st,[{x:-1.0,y:1.2,w:1.5,h:1.6}]);win({x:-1.0,y:1.2,w:1.5,h:1.6},{c:dk,bright:.9})});
front('rubble',W,D,H,st,FRONT.forge);ceil(W,D,H,0x4a3526);beams(W,D,H,4,dk);posts(W,H,[-D/2+.12,-2.1,0,2.1],dk,.24);
// the hearth
at(-1.75,0,-3.05,0,()=>{box('rubble',0,0,0,3.0,.95,1.9,0xa08f80,{r:.03});box('smooth',0,.95,0,3.12,.1,2.0,0x8d8780,{r:.03});[-1.3,1.3].forEach(s=>box('rubble',s,1.05,-.1,.42,1.15,1.6,0xa08f80,{r:.03}));box('ashlar',0,1.05,-.85,2.3,1.2,.2,0x5a4a42);box('smooth',0,2.18,.02,3.2,.2,1.9,0x8d8780,{r:.03});
 lathe('rubble',0,2.36,-.1,[[2.0,0],[1.1,1.4],[.95,2.4]],0xa08f80,{seg:4,ry:Math.PI/4,s:[1,1,.62]});
 for(let i=0;i<90;i++){const x=R(1.02,-1.02),z=R(.62,-.65),hot=1-Math.hypot(x/1.1,(z+.0)/.75);ball(hot>.42+R(.2)?'glow':'flat',x,1.05+hot*.13+R(.05),z,R(.1,.055),hot>.62?0xffb040:hot>.42?0xff5a18:hot>.25?0x5a1a0c:0x1c1614,{seg:7,seg2:5,noshadow:1})}
 flame(0,1.2,-.05,1.15);flame(-.38,1.16,-.15,.8);flame(.4,1.16,-.1,.85);halo(0,1.5,.3,4.2,0xff7a2a,.75);light(0,1.75,.75,0xff8a3c,23,12,.3);
 [0,1].forEach(i=>rod('metal',[.55+i*.12,1.15,.1],[1.0+i*.25,1.22,1.35],.018,0x6a6f78));rod('glow',[.35,1.15,-.25],[.56,1.155,.12],.02,0xffc860,{noshadow:1});
 [-1.0,-.6,1.0].forEach(x=>hammer(x,1.95,1.0,{rx:Math.PI}))});
// bellows and the apprentice
at(-3.72,0,-1.55,.5,()=>{box('wood',0,0,0,.7,.55,1.1,dk);[0,1].forEach(i=>ext('wood',[[-.34,.45],[-.42,.1,-.1,-.6],[.1,-.6],[.42,.1,.34,.45]],.04,0x7a5434,0,.62+i*.52,0,{rx:Math.PI/2+(i?.1:0)}));lathe('leather',0,.62,-.05,[[.36,0],[.42,.1],[.34,.17],[.42,.26],[.34,.34],[.4,.44],[.33,.52]],0x5a3024,{s:[.95,1,1.2]});rod('wood',[0,1.18,.3],[0,1.42,1.0],.03,0x8a6540)});
// anvil, Dorn, glowing blade
at(.55,0,-.75,0,()=>{cyl('wood',0,0,0,.34,.52,0x6b4a30);[.08,.42].forEach(y=>lathe('metal',0,y,0,[[.342,0],[.35,.01],[.35,.05],[.342,.06]],0x3a3d44));anvil(0,.52,0,0,1.15);gear('w1',-.25,.915,.03,{rz:-Math.PI/2,s:.95,rx:0});box('glow',.17,.905,.03,.42,.022,.055,0xff8a30,{noshadow:1});box('glow',.1,.91,.03,.26,.026,.045,0xffd070,{noshadow:1});halo(.15,.98,.1,1.3,0xff8a3a,.8);light(.15,1.25,.25,0xffa050,5,4,.06);for(let i=0;i<46;i++){R(6.28);R(1.15,.12);R(.8,-.05);R(.06,.03)}});
barrel(1.55,0,-1.85,.36,.68,0x6b4a30,{open:1});at(1.55,.6,-1.85,0,()=>{cyl('gloss',0,-.05,0,.29,.02,0x3a5a68);gear('w2',.06,.62,.05,{rz:Math.PI+.2,rx:.1});drift=3;for(let i=0;i<8;i++)halo(i<5?R(.15,-.15):(i-6)*.11,.1,(i%3-1)*.08,.62,0xc8d4dc,.2);drift=0});
// tool wall
at(1.75,0,-D/2+.08,0,()=>{box('wood',0,1.15,0,2.6,1.7,.06,0x5a3f2a);[1.55,2.3].forEach(y=>box('wood',0,y,.05,2.5,.05,.06,dk));for(let i=0;i<6;i++)hammer(-1.05+i*.36,2.35,.12,{rx:Math.PI,s:1+.12*(i%3)});for(let i=0;i<5;i++)at(-1.0+i*.46,1.6,.12,0,()=>{[-1,1].forEach(s=>rod('metal',[s*.035,0,0],[s*-.03,-.42,0],.009,0x7d838c));[-1,1].forEach(s=>rod('metal',[s*.035,0,0],[s*.05,.12,0],.012,0x7d838c))});[[-.9,2.72],[-.3,2.74],[.3,2.72],[.9,2.74]].forEach(([x,y])=>tor('metal',x,y,.05,.1,.022,0x9aa0a8,{arc:4.3,rz:-.6}))});
sign(1.5,.42,"DORN'S FORGE",1.75,3.4,-D/2+.06);
// grindstone, coal, ingots
at(3.35,0,-1.85,-.5,()=>{[-1,1].forEach(s=>{rod('wood',[s*.2,0,-.35],[s*.2,.78,0],.035,dk);rod('wood',[s*.2,0,.35],[s*.2,.78,0],.035,dk)});cyl('smooth',.08,.78,0,.42,.16,0xc4bcae,{rz:Math.PI/2,seg:34});rod('metal',[-.34,.78,0],[.34,.78,0],.02,0x6a6f78);rod('metal',[.34,.78,0],[.34,.6,.1],.014,0x6a6f78);box('wood',0,.12,0,.5,.12,.6,0x6b4a30)});
at(-3.55,0,.9,.2,()=>{crate(0,0,0,.95,0,0x6b4a30);for(let i=0;i<50;i++)ball('gloss',R(.36,-.36),.92+R(.16),R(.36,-.36),R(.11,.06),0x1d1c20,{seg:6,seg2:4})});
at(-3.2,0,2.15,.35,()=>{box('wood',0,0,0,1.1,.12,.8,dk);for(let r=0;r<4;r++)for(let i=0;i<4-r;i++)box('metal',-.36+i*.24+r*.12,.12+r*.11,0,.21,.1,.6,[0x9aa0a8,0xb08a5a,0x8a929c][(i+r)%3],{r:.025})});
// counter with finished work
at(2.95,0,1.05,-Math.PI/2+.12,()=>{counter(2.7,.72,.98,0x6b4a30,{c2:dk,top:0x7a5638,c3:0x7a5434});box('cloth',-.1,.98,0,1.5,.03,.46,0x6a2a24,{r:.012});gear('w3',-.65,1.025,.1,{rz:-Math.PI/2,s:.9});gear('w2',.5,1.025,-.1,{rz:Math.PI/2,s:.85});for(let i=0;i<6;i++)cyl('gold',1.02+R(.12),.98+(i%3)*.012,R(.12),.03,.01,0xe8bb4a,{seg:12});candle(-1.2,.98,-.12,.12)});
at(W/2-.08,0,.85,-Math.PI/2,()=>{box('wood',.0,1.35,0,2.3,1.2,.06,0x5a3f2a);[1.5,2.2].forEach(y=>box('wood',0,y,.07,2.3,.05,.12,dk));for(let i=0;i<6;i++)gear(['w2','w3','w1','w2','w4','w3'][i],-.95+i*.38,1.62,.1,{s:.9})});
for(let j=0;j<2;j++)for(let i=0;i<9;i++)tor('metal',[.7,-3.3][j],H-.3-i*.13,[-1.0,.2][j],.05,.013,0x5a5f68,{ry:i%2*Math.PI/2,s:[.7,1.35,.7],seg:12});
lantern(2.7,2.75,.6,{hang:1.6,k:4.5,d:8});lantern(-2.7,2.85,1.3,{hang:1.5,k:4,d:8});
const g=cast('dorn');person({...g.look,id:'cast-dorn'},.8,-1.36,.12,'swing',{name:'Dorn',role:'Blacksmith',held:[['R',()=>at(0,-.31,-.02,0,()=>hammer(0,0,0,{ry:Math.PI/2}),{rx:1.9,s:1.15})],['L',()=>{}]]});
person(folkLook(3,{coat:0x6a5a4a,lash:0,beard:0,style:'short',hair:0xa84a2a,skin:0xf0c8a8,wide:.95,apron:1,id:'f1'}),-3.0,-.55,-2.75,'pull',{s:.92});
person(folkLook(4,{coat:0x3a5a94,lash:1,style:'tail',hair:0x3a2a22,skin:0xe0a882,apron:0,pad:1,id:'f2'}),1.8,.75,1.35,'talk',{});
person(folkLook(6,{coat:0x4f6a4a,lash:0,beard:1,style:'short',hair:0x2a2024,skin:0x9a6644,wide:1.12,apron:0,id:'f3'}),-1.35,.55,2.65,'cross',{});
person(folkLook(7,{coat:0xb08a52,lash:0,beard:0,style:'short',hair:0x6b4128,skin:0xe8b898,wide:.95,apron:0,id:'f4'}),-.42,.75,2.75,'up',{s:.68});
return{W,D,H,amb:0xffc89a,bounce:0xff9a5a,ambk:.55,hemi:.1,sky:0xa8b8d0,gnd:0x8a5030,exp:1.08,lo:0x2a1420,hi:0xffe9cf}};
ROOMS.potion=()=>{seed(91);const W=7.8,D=7.6,H=3.9,dk=0x3f2f2a,wc=0x5f7f78;
planks('wood',W,D,0x6f5140);
at(0,0,-D/2,0,()=>wall('plaster',W,H,wc));const wn=[{x:-.2,y:1.35,w:1.35,h:1.6}];
at(-W/2,0,0,Math.PI/2,()=>{wall('plaster',D,H,wc,wn);wains(D,.95,0x54403a,[],{c2:dk});wn.forEach(q=>win(q,{c:dk,curt:0x5a3a7a,bright:1.1,sill:()=>{box('wood',0,-.12,.22,1.8,.07,.46,0x6b4f42);pot(-.5,-.05,.22,.11,0xb8603c,[0x5f9a4a,0x7ab85a],{n:14});pot(0,-.05,.24,.1,0x3a6a8a,[0x3f7a5a,0x5a9a6a],{n:12,fl:[0xd890e0,0xb070e0]});pot(.5,-.05,.22,.11,0xc08a3a,[0x6aa04a,0x8ac05a],{n:14,w:.25})}}))});
at(W/2,0,0,-Math.PI/2,()=>{wall('plaster',D,H,wc);wains(D,.95,0x54403a,[],{c2:dk})});front('plaster',W,D,H,wc,FRONT.potion);ceil(W,D,H,0x4f3a30);beams(W,D,H,4,dk);posts(W,H,[-D/2+.1,-1.9,0,1.9],dk);
rug(2.9,2.9,-.55,.65,.3,(x,WW,HH)=>{x.clearRect(0,0,512,512);x.fillStyle='#3c2a62';x.beginPath();x.arc(256,256,254,0,7);x.fill();x.strokeStyle='#d8b868';x.lineWidth=8;[238,214,120].forEach(r=>{x.beginPath();x.arc(256,256,r,0,7);x.stroke()});x.lineWidth=5;for(let i=0;i<8;i++){x.beginPath();const a=i*Math.PI/4;x.moveTo(256+Math.cos(a)*212,256+Math.sin(a)*212);x.lineTo(256+Math.cos(a+Math.PI*.75)*212,256+Math.sin(a+Math.PI*.75)*212);x.stroke()}x.fillStyle='#d8b868';for(let i=0;i<8;i++){const a=i*Math.PI/4+.39;x.beginPath();x.arc(256+Math.cos(a)*165,256+Math.sin(a)*165,9,0,7);x.fill()}});
const cs=[0xd9303a,0xe8483a,0x38b85a,0x5ad06a,0x3a7ae0,0x4ab8f0,0x9a4ae0,0xe89a2a,0xe05aa8];
const row=(x0,x1,y,z,n)=>{let x=x0;while(x<x1){const s=R(1.6,1.2);const kind=Math.floor(R(4)),c=cs[(n+Math.floor(R(2.4)))%9];bottle(x,y,z+R(.05,-.05),kind,c,s);x+=.135*s}};
// the wall of bottles
at(0,0,-D/2+.22,0,()=>{shelf(6.4,3.1,.38,[.55,.98,1.4,1.82,2.24,2.66],0x54403a,{mid:4,bc:0x3a2c28,tc:dk});for(let c=0;c<4;c++)[.55,.98,1.4,1.82,2.24,2.66].forEach((y,r)=>{const a=-3.2+c*1.6+.12,b=a+1.4;if((c+r)%5===4)books(a,y,-.02,1.2);else if((c*3+r)%7===3){for(let i=0;i<4;i++){lathe('gloss',a+.12+i*.34,y,0,[[0,0],[.08,0],[.115,.08],[.1,.18],[.07,.22],[.085,.24]],[0x8a5a3a,0x4a6a7a,0xb89a6a,0x6a4a6a][i]);cyl('cloth',a+.12+i*.34,y+.235,0,.09,.03,0xd8c49a)}}else row(a,b,y,0,(c*2+r*2)%9)});for(let i=0;i<9;i++)crate(-2.9+i*.72,.06,.02,.4,0,0x6b5040);[-1.6,0,1.6].forEach(x=>halo(x,1.7,.5,1.9,0x7af0b0,.1))});
// Mirelle's counter
at(.75,0,-2.2,0,()=>{counter(3.0,.75,1.0,0x5f4840,{c2:dk,top:0x7a5a46,c3:0x6b4f8a});at(-1.0,1.0,0,0,()=>{rod('metal',[0,0,0],[0,.42,0],.012,0xc79a4a);cyl('gold',0,0,0,.09,.02,0xc79a4a);rod('gold',[-.22,.4,0],[.22,.4,0],.008,0xc79a4a);[-1,1].forEach(s=>{lathe('gold',s*.22,.12,0,[[0,0],[.06,.015],[.08,.04]],0xd8b058);[-1,1].forEach(q=>rod('gold',[s*.22+q*.07,.16,0],[s*.22,.4,0],.002,0xc79a4a,{seg:4}))});for(let i=0;i<4;i++)ball('cloth',.2+R(.05),.16,R(.04,-.04),.02,0x5a9a3a,{seg:6})});[0,1,2,3].forEach(i=>bottle(.55+i*.17,1.0,.1-.04*(i%2),i%4,[0xd9303a,0xd9303a,0x38b85a,0x3a7ae0][i],1.35));at(1.3,1.0,-.05,0,()=>{lathe('smooth',0,0,0,[[0,0],[.07,0],[.08,.03],[.13,.1],[.12,.1],[.07,.05],[0,.05]],0xd9d4ca);rod('smooth',[.0,.06,0],[.12,.22,.04],.018,0xe6e2d8,{r2:.012})});candle(-1.38,1.0,-.12,.13);candle(-1.3,1.0,.1,.08)});
// alchemy table: alembic
at(-2.45,0,-1.75,.55,()=>{table(1.8,.85,.86,0x6b4f42,{leg:dk});const g=(x,y,z,r,c)=>{ball('glass',x,y+r,z,r,0xe8f6ff,{noshadow:1});ball('liquid',x,y+r*.86,z,r*.84,c,{s:[1,.8,1]});lathe('glass',x,y+r*1.9,z,[[r*.35,0],[r*.24,r*.9],[r*.32,r]],0xe8f6ff,{noshadow:1})};
 at(-.5,.86,0,0,()=>{tor('metal',0,.22,0,.12,.01,0x4a4e55,{rx:Math.PI/2});for(let i=0;i<3;i++)rod('metal',[Math.sin(i*2.1)*.12,.22,Math.cos(i*2.1)*.12],[Math.sin(i*2.1)*.17,0,Math.cos(i*2.1)*.17],.009,0x4a4e55);flame(0,.02,0,.22);g(0,.2,0,.17,0x38c86a)});g(.12,.86,.06,.13,0x9a4ae0);g(.55,.86,-.08,.15,0x3a8af0);
 const pt=[[-.5,1.5],[-.45,1.66],[-.3,1.68],[-.1,1.5],[.05,1.32],[.12,1.2]];for(let i=1;i<pt.length;i++)rod('glass',[pt[i-1][0],pt[i-1][1],.0],[pt[i][0],pt[i][1],.0+i*.01],.022,0xe8f6ff,{noshadow:1});for(let i=0;i<14;i++)tor('metal',.35,1.28+i*.022,0,.055,.007,0xc07a4a,{rx:Math.PI/2+.1,seg:16});rod('metal',[.35,1.28,.05],[.5,1.2,0],.007,0xc07a4a);light(-.1,1.5,.6,0x6affa8,4.2,4,.15);halo(-.5,1.24,.1,1.0,0x5affa0,.4)});
// cauldron
at(-2.5,0,.75,0,()=>{for(let i=0;i<9;i++){const a=i*.7;rod('wood',[Math.sin(a)*.42,.05,Math.cos(a)*.42],[0,.1,0],.05,0x4a3020)}flame(0,.06,0,.5);flame(.18,.05,.12,.36);lathe('metal',0,.3,0,[[0,0],[.3,.03],[.46,.2],[.5,.42],[.42,.6],[.48,.68],[.45,.69],[.38,.6]],0x3a3d44,{seg:32});cyl('liquid',0,.8,0,.4,.05,0x4ae08a);extra.brew=[];for(let i=0;i<9;i++){const x=R(.28,-.28),z=R(.28,-.28),r=R(.06,.03),p=V(x,.845,z).applyMatrix4(M);R();R();extra.brew.push([part(p.x,p.y,p.z,()=>ball('liquid',0,0,0,r,0x8affb0,{seg:10,fixuv:1,noshadow:1})),i*.37,r])}drift=3;for(let i=0;i<11;i++)halo(i<7?R(.2,-.2):Math.sin(i*2.3)*.22,.9,i<7?R(.2,-.2):Math.cos(i*2.3)*.22,.85,0x6affa0,.17);drift=0;light(0,1.2,.0,0x5affa0,5,4.5,.2);rod('wood',[.1,.75,0],[.35,1.55,-.12],.02,0x9a7048)});
// firefly jar, ladder, right wall shelves
at(W/2-.24,0,-.35,-Math.PI/2,()=>{shelf(3.3,2.7,.4,[.1,.62,1.1,1.58,2.06],0x54403a,{mid:3,bc:0x3a2c28,tc:dk});for(let c=0;c<3;c++)[.62,1.1,1.58,2.06].forEach((y,r)=>{const a=-1.58+c*1.1+.08;if((c+r)%3===0)row(a,a+.92,y,0,c*3+r);else if((c+r)%3===1){for(let i=0;i<3;i++)pot(a+.12+i*.32,y,0,.065,[0xb8603c,0x4a6a7a,0xc0a060][i],[0x5f9a4a,0x8ac05a,0x3f7a5a],{n:9,h:.8})}else books(a,y,0,.85)});for(let i=0;i<4;i++)basket(-1.2+i*.8,.1,0,.18,.22)});
at(2.05,0,-3.05,0,()=>{[-.2,.2].forEach(x=>rod('wood',[x,0,.45],[x,3.0,0],.026,0x8a6248));for(let i=0;i<8;i++)rod('wood',[-.2,.3+i*.35,.45-.045-i*.0525],[.2,.3+i*.35,.45-.045-i*.0525],.018,0x8a6248)});
at(1.75,0,1.35,0,()=>{cyl('wood',0,0,0,.36,.62,0x54403a,{seg:28});cyl('wood',0,.62,0,.42,.05,0x7a5a46,{seg:28});lathe('glass',0,.67,0,[[0,0],[.2,0],[.24,.06],[.24,.38],[.15,.48],[.15,.54]],0xe8f6ff,{noshadow:1,seg:28});cyl('wood',0,1.2,0,.17,.05,0xb08a5a);for(let i=0;i<15;i++){const x=R(.12,-.12),y=.84+R(.18),z=R(.12,-.12);R();R();drift=4;halo(x,y,z,.045,0xffffc0,1);halo(x,y,z,.17,0xd8ff5a,.95);drift=0}for(let i=0;i<6;i++)sheet('cloth',(u,v)=>[(u-.5)*.05*(1-v)+Math.sin(i)*.12*(1+v*.4),.68+v*.22,Math.cos(i)*.12],2,3,0x4a8a3a);light(0,1.0,.0,0xd0ff70,1.8,3,.1)});
// herbs from the beams
[[-1.1,-1.05],[-.45,-1.0],[.2,-1.05],[1.35,-1.0],[2.0,-1.05],[-1.6,.93],[1.0,.95],[1.6,.93],[2.3,.95],[-.6,-2.8],[.4,-2.85]].forEach(([x,z],i)=>herbs(x,H-.5,z,[0x5a8a3a,0x7aa05a,0x8a9a4a][i%3],{f:[0xb080d8,0xe8c84a,0xd86a7a,null][i%4]}));
lantern(-.6,2.55,.6,{hang:1.0,k:4.6,d:8,c:0xffcf90});lantern(1.55,2.6,-1.5,{hang:1.0,k:5,d:8,c:0xffcf90});
const g=cast('mirelle');person({...g.look,id:'cast-mirelle'},.95,-2.92,-.02,'holdR',{name:'Mirelle',role:'Apothecary',look:[.0,-.3],held:[['R',()=>bottle(0,-.02,.04,2,0xd9303a,1.5),1]]});
person(folkLook(2,{coat:0x3a5a94,lash:0,beard:1,style:'short',hair:0x9a9088,skin:0xf0c8a8,wide:1.1,apron:0,id:'g1'}),-.35,-1.15,2.65,'talk');
person(folkLook(1,{coat:0xb8603a,lash:1,style:'bun',hair:0x6b4128,skin:0xe0a882,apron:0,id:'g2'}),2.55,-.25,1.35,'up');
person(folkLook(5,{coat:0x4f7a5a,lash:1,style:'bob',hair:0xa84a2a,skin:0xf0c8a8,apron:0,id:'g3'}),-1.45,.15,-2.65,'bend');
person(folkLook(7,{coat:0xd0a03a,lash:0,beard:0,style:'short',hair:0x3a2a22,skin:0x9a6644,wide:.95,apron:0,id:'g4'}),1.15,.75,.75,'up',{s:.7});
for(let i=0;i<4;i++)shaft([[-W/2+.1,2.8-i*.35,-.45],[-W/2+.1,2.8-i*.35,.85]],[1,-.75,-.1],3,0xffe8c0,.045);motes(70,[-3.2,.5,-2.6,3,3,2.2],0xb8ffc8);
return{W,D,H,sun:{dir:[-1,.75,.1],c:0xffe2b0,k:2.2},cool:[-1,.3,0],amb:0xc8dcd0,bounce:0xa8c8a0,ambk:.75,hemi:.12,exp:1.12,lo:0x14303a,hi:0xfff2dc,sat:1.14}};
ROOMS.bread=()=>{seed(41);const W=8.2,D=7.8,H=3.7,dk=0x8a5c36,wc=0xffecc0;
at(0,0,0,0,()=>{for(let i=0;i<14;i++)for(let j=0;j<13;j++)box('smooth',-W/2+W*(i+.5)/14,-.05,-D/2+D*(j+.5)/13,W/14-.012,.05,D/13-.012,(i+j)%2?0xf2e6cc:0xc9784a,{r:.006,shell:1});box('flat',0,-.12,0,W,.07,D,0x8a7a64,{shell:1})});
const wn=[{x:-1.55,y:1.05,w:1.7,h:1.75},{x:1.2,y:1.05,w:1.7,h:1.75}];
at(0,0,-D/2,0,()=>wall('plaster',W,H,wc));at(-W/2,0,0,Math.PI/2,()=>{wall('plaster',D,H,wc,wn);wains(D,.95,0xb98a58,[],{c2:dk});wn.forEach(q=>win(q,{n:2,c:dk,curt:0xe8b04a,sill:()=>{box('wood',0,-.1,.2,1.95,.06,.42,0xb98a58);[-.55,0,.55].forEach((x,i)=>pot(x,-.04,.2,.1,0xc8683c,[0x5f9a4a,0x7ab85a],{n:14,h:.8,fl:[[0xff6a5a,0xffb0b8],[0xffffff,0xffe08a],[0xff9a4a,0xffd04a]][i]}))}}))});
at(W/2,0,0,-Math.PI/2,()=>{wall('plaster',D,H,wc);wains(D,.95,0xb98a58,[],{c2:dk})});front('plaster',W,D,H,wc,FRONT.bread);ceil(W,D,H,0xb98a58);beams(W,D,H,4,dk);posts(W,H,[-D/2+.1,-1.95,0,1.95],dk);
// brick oven
at(-2.35,0,-3.05,0,()=>{box('tile',0,0,0,2.5,.95,1.6,0xc87a54,{r:.02,uv:1.4});box('smooth',0,.95,.03,2.62,.1,1.72,0xe0d2b8,{r:.02});const p=[[-1.2,0],[-1.2,1.0],[-1.0,1.55,-.55,1.75],[.55,1.75],[1.0,1.55,1.2,1.0],[1.2,0],[.55,0],[.55,.38],[.5,.86,0,.88],[-.5,.86,-.55,.38],[-.55,0]];ext('rubble',p,1.3,0xd89a78,0,1.05,-.05,{bv:.03});for(let i=0;i<=10;i++){const a=Math.PI*i/10;box('smooth',-Math.cos(a)*.63,1.05+.32+Math.sin(a)*.58-.08,.64,.17,.17,.12,i%2?0xc06a48:0xd8865c,{rz:0,r:.02})}[-1,1].forEach(s=>[0,1].forEach(i=>box('smooth',s*.63,1.05+i*.17,.64,.17,.16,.12,i%2?0xc06a48:0xd8865c,{r:.02})));box('flat',0,1.05,-.62,1.1,.95,.06,0x2a1610);box('glow',0,1.055,-.1,1.04,.02,.9,0xc84a14,{noshadow:1});flame(-.22,1.07,-.25,.85);flame(.2,1.07,-.3,.95);halo(0,1.35,.55,2.4,0xff8a3a,.75);light(0,1.5,1.05,0xff9a4c,11,7,.2);[-.28,.05,.32].forEach((x,i)=>loaf(x,1.08,.28,1,i));box('rubble',0,2.78,-.1,1.1,1.0,.9,0xd89a78);[-.75,0,.75].forEach(x=>ext('flat',[[-.24,0],[-.24,.26],[-.22,.44,0,.46],[.22,.44,.24,.26],[.24,0]],.05,0x2a1c16,x,.1,.8));for(let k=0;k<3;k++)for(let i=0;i<5;i++)rod('wood',[-.92+k*.75+i*.085,.17+(i%2)*.07,.55],[-.92+k*.75+i*.085,.17+(i%2)*.07,.85],.035,0x9a7048)});
[0,1].forEach(i=>{rod('wood',[-.82+i*.14,0,-3.35],[-.75+i*.14,2.1,-3.62],.018,0xb98a58);box('wood',-.745+i*.14,2.0,-3.62,.24,.36,.02,0xc89a64,{r:.01})});
// bread wall
at(1.75,0,-D/2+.26,0,()=>{shelf(4.2,2.75,.46,[.1,.65,1.15,1.65,2.15],0xc8965a,{mid:3,bc:0xf2dcae,tc:dk});for(let c=0;c<3;c++)[.65,1.15,1.65,2.15].forEach((y,r)=>{const a=-2.1+c*1.4+.1,k=(c+r*2)%4;for(let i=0;i<(k===2?3:k===3?7:4);i++)k===2?loaf(a+.62,y+.0+i*.07,-.08+i*.08,2,0,1.5):loaf(a+(k===3?.1+i*.17:.18+i*.3),y,.0,k,R(.4,-.4)+(k===0?1.2:0),k===3?1.25:1.25)});for(let i=0;i<5;i++)basket(-1.7+i*.85,.1,0,.2,.26);for(let i=0;i<5;i++)for(let j=0;j<4;j++)loaf(-1.7+i*.85+Math.sin(j*1.6)*.08,.32,Math.cos(j*1.6)*.08,4,j,1.2)});
// counter with a glass case
at(.55,0,-1.35,0,()=>{counter(4.6,.8,.92,0xb98a58,{c2:dk,top:0xd9b07a,c3:0xd9a45e});at(-1.0,.92,.02,0,()=>{box('wood',0,0,0,2.3,.05,.62,dk);[.05,.3].forEach((y,j)=>{if(j)box('glass',0,.29,-.06,2.2,.015,.46,0xe8f6ff,{noshadow:1,r:.003});for(let i=0;i<7;i++){const x=-.96+i*.32;if(j)loaf(x,y+.01,-.06,4,i,1.35);else if(i%2)at(x,y,.05,0,()=>{cyl('flat',0,0,0,.12,.07,0xd8924a);cyl('flat',0,.07,0,.105,.015,[0xc2283a,0x6a3a9a,0xe8a83a][i%3]);for(let q=0;q<5;q++)ball('gloss',Math.sin(q*1.26)*.06,.09,Math.cos(q*1.26)*.06,.024,[0xd8384a,0x4a3a9a,0xf0c050][i%3],{seg:8})});else loaf(x,y,.05,3,i,1.35)}});[-1.14,1.14].forEach(x=>[-.3,.3].forEach(z=>rod('wood',[x,.05,z],[x,.58,z],.018,dk)));box('wood',0,.56,0,2.36,.04,.66,dk);box('glass',0,.05,.3,2.26,.51,.01,0xdff0ff,{noshadow:1,r:.002})});
 at(1.0,.92,.0,.2,()=>{box('wood',0,0,0,.75,.03,.42,0x9a7048);[0,1,2].forEach(i=>loaf(-.2+i*.2,.03,0,i%2,1.3+i*.3,1.2))});at(1.85,.92,.02,0,()=>{lathe('gloss',0,0,0,[[0,0],[.1,0],[.03,.03],[.03,.14],[.2,.17],[.21,.19],[0,.19]],0xf2ead8);cyl('flat',0,.19,0,.17,.12,0xfaf0dc);cyl('cloth',0,.31,0,.175,.02,0xf6a8b0);for(let i=0;i<7;i++)ball('gloss',Math.sin(i*.9)*.13,.345,Math.cos(i*.9)*.13,.026,0xd8283a,{seg:8})});at(.45,.92,-.18,0,()=>{for(let i=0;i<5;i++)cyl('gold',R(.12),(i%3)*.012,R(.1),.03,.01,0xe8bb4a,{seg:12})})});
// front of the shop: sacks, baskets, tasting table
sack(3.35,0,-.35,1.15,0xd8c49a);sack(3.5,0,.35,1.1,0xcdb78c,{open:0xfaf4e6});sack(3.0,0,.1,.95,0xd8c49a);
at(-2.75,0,.75,.2,()=>{table(1.5,.95,.78,0xb98a58,{leg:dk});sheet('cloth',(u,v)=>[(u-.5)*1.54,.795+.003*Math.sin(u*20),(v-.5)*-.6],10,6,0xc8483a);basket(-.4,.8,0,.24,.14);for(let i=0;i<7;i++)loaf(-.4+Math.sin(i*.9)*.12,.92+(i>4)*.06,Math.cos(i*.9)*.12,4,i,1.3);plate(.12,.8,.12);plate(.42,.8,-.1);loaf(.42,.82,-.1,3,0,1.2);lathe('gloss',.12,.8,-.22,[[0,0],[.06,0],[.085,.08],[.06,.17],[.07,.22]],0x4a7a9a)});stool(-1.75,1.25,.48,0xa87a4a);
basket(2.75,0,1.35,.26,.5);for(let i=0;i<8;i++)at(2.75+Math.sin(i*.8)*.13,.68,1.35+Math.cos(i*.8)*.13,i,()=>loaf(0,0,0,2,0,1.15),{rz:1.4});
// bunting
for(let i=0;i<15;i++){const u=i/14,x=-W/2+.35+u*(W-.7),y=3.32-Math.sin(u*Math.PI)*.3;ext('cloth',[[-.13,0],[.13,0],[0,-.3]],.006,[0xff6a55,0xfff6e0,0xffc85a,0x7ac4dc][i%4],x,y,-.05,{bv:0,ry:R(.2,-.2)});if(i)rod('cloth',[-W/2+.35+(i-1)/14*(W-.7),3.32-Math.sin((i-1)/14*Math.PI)*.3,-.05],[x,y,-.05],.006,0xf6ecd4,{seg:4})}
sign(1.9,.44,"TULLY'S BAKERY",1.75,2.9,-D/2+.46);
lantern(-1.2,2.45,-.9,{hang:.85,k:3.6,d:8});lantern(2.0,2.45,-.9,{hang:.85,k:3.6,d:8});
const g=cast('nan');person({...g.look,id:'cast-nan'},.85,-2.15,-.05,'hold',{name:'Nan Tully',role:'Baker',look:[.02,0],held:[['R',()=>{basket(.17,-.03,.08,.19,.12);loaf(.17,.05,.08,0,0,1.0);loaf(.19,.1,.12,3,0,.9)},1]]});
person(folkLook(1,{coat:0x5a7fae,lash:1,style:'bun',hair:0x8a5a34,skin:0xf0c8a8,apron:0,id:'n1'}),-.1,-.3,2.9,'talk');
person(folkLook(3,{coat:0x6a8a4a,lash:0,beard:1,style:'short',hair:0x3a2a22,skin:0xc98a60,wide:1.12,apron:0,id:'n2'}),1.95,-.1,-2.75,'hips');
person(folkLook(2,{coat:0xd8703a,lash:1,style:'bob',hair:0xc79a5a,skin:0xf0c8a8,apron:0,id:'n3'}),-1.0,-.5,3.05,'point',{s:.68});
person(folkLook(5,{coat:0x8a4f86,lash:1,style:'tail',hair:0x2a2024,skin:0x9a6644,apron:0,id:'n4'}),-2.0,-.35,2.6,'holdR',{held:[['R',()=>loaf(0,.0,.04,4,0,1.3),1]]});
for(let j=0;j<2;j++)for(let i=0;i<4;i++)shaft([[-W/2+.1,2.75-i*.38,[1.55,-1.2][j]-.8],[-W/2+.1,2.75-i*.38,[1.55,-1.2][j]+.8]],[1,-.72,-.3],3.4,0xffe6b0,.05);motes(50,[-3.4,.5,-2.5,2,2.8,2.4],0xfff0c8);
return{W,D,H,sun:{dir:[-1,.72,.3],c:0xffe4b0,k:3.0},cool:[-1,.3,0],coolc:0xe0ecff,ambk:1.0,exp:1.12,amb:0xffe6c0}};
ROOMS.inn=()=>{seed(63);const W=13,D=11,H=6.0,dk=0x4a3222,md=0x6f4c32,wc=0xe0c898,BY=3.0;
planks('wood',W,D,0x86603f);
const wn=[{x:-1.6,y:1.2,w:1.5,h:2.0},{x:1.9,y:1.2,w:1.5,h:2.0}];
const GX=.7,GW=4.3,GD=3.5,GZ=-D/2-.28-GD/2,GY=BY-.02;at(0,0,-D/2,0,()=>{wall('plaster',W,H,wc,[{x:GX,y:GY,w:1.25,h:2.35}])});at(-W/2,0,0,Math.PI/2,()=>{wall('plaster',D,H,wc,wn);wains(D,1.05,md,[],{c2:dk});wn.forEach(q=>win(q,{c:dk,curt:0x8a2f34,bright:1.25}))});
at(W/2,0,0,-Math.PI/2,()=>{wall('plaster',D,H,wc);wains(D,1.05,md,[],{c2:dk})});front('plaster',W,D,H,wc,FRONT.inn);ceil(W,D,H,0x6b4a32);beams(W,D,H,4,dk);posts(W,H,[-D/2+.14,-2.6,.1,2.8],dk,.26);
// gallery with guest rooms
at(0,0,-D/2,0,()=>{box('wood',-5.58,BY-.16,.45,1.84,.14,.9,md);box('wood',.9,BY-.16,1.05,W-1.8,.14,2.1,md);box('wood',.9,BY-.36,2.0,W-1.8,.26,.2,dk,{r:.02});[-1.6,1.6,4.6].forEach(x=>{box('wood',x,0,2.0,.22,BY-.3,.22,dk,{r:.03});[-1,1].forEach(s=>at(x+s*.02,BY-.95,2.0,0,()=>box('wood',0,0,0,.1,.75,.12,dk),{rz:-s*.75}))});box('wood',.9,BY+.95,2.02,W-1.8,.09,.13,dk);for(let i=0;i<46;i++)lathe('wood',-4.55+i*.2415,BY-.02,2.02,[[.018,0],[.035,.12],[.02,.25],[.038,.5],[.018,.8],[.025,.97]],md,{seg:8});
 [-2.6,.7,4.0].forEach((x,i)=>at(x,BY-.02,.0,0,()=>{if(i===1){[-1,1].forEach(s=>box('wood',s*.725,0,.04,.18,2.5,.16,0x4a3222));box('wood',0,2.35,.04,1.75,.2,.2,0x4a3222);[-1,1].forEach(s=>box('wood',s*.645,0,-.16,.05,2.35,.3,0x4a3222));box('wood',0,2.32,-.16,1.3,.05,.3,0x4a3222)}else door(0x7a5236);sign(.36,.26,''+(i+1),i===1?.95:0,i===1?2.15:1.62,i===1?0:.08);lantern(.95,1.6,.22,{k:1.9,d:4.5})}))});
// stairs on the left
at(-5.35,0,-D/2+2.0,0,()=>{const n=14;for(let i=0;i<n;i++){box('wood',0,(n-1-i)*BY/n+.12,-1.9+i*.27+.9,1.6,.07,.31,0x8a6242);box('wood',0,0,-1.9+i*.27+.9,1.5,(n-1-i)*BY/n+.12,.06,md)}[-.82,.82].forEach(x=>{rod('wood',[x,BY+.9,-1.0],[x,1.05,2.75],.045,dk);for(let i=0;i<n;i+=1)rod('wood',[x,(n-1-i)*BY/n+.15,-1+i*.27],[x,(n-1-i)*BY/n+1.05,-1+i*.27],.02,md);lathe('wood',x,0,2.75,[[.08,0],[.08,.9],[.06,.95],[.1,1.05],[.08,1.2],[0,1.25]],dk)});box('cloth',0,.0,2.95,1.0,.015,.4,0x8a2f34)});
// the bar
at(1.5,0,-D/2+2.35,0,()=>{counter(5.4,.75,1.08,md,{c2:dk,top:0x8a6242,c3:0x7d5638});[-1.2,1.6,2.1].forEach((x,i)=>mug(x,1.08,.12-.1*(i%2)));plate(.75,1.08,.05,1);plate(1.1,1.08,-.05,2);bottle(-1.02,1.08,-.18,1,0x9a2f3a,1.6);candle(2.45,1.08,0,.14);candle(-1.45,1.08,.2,.12);at(-2.2,1.08,.0,0,()=>{cyl('wood',0,0,0,.2,.02,0x5a3d28);lathe('metal',0,.02,0,[[0,0],[.12,.0],[.18,.05],[.19,.13],[.165,.2],[.18,.215],[.16,.215],[.155,.19],[0,.19]],0x3a3c42);cyl('flat',0,.185,0,.155,.012,0xb8642c);[[.05,.04],[-.06,.02],[0,-.07],[-.02,.08]].forEach((q,i)=>ball('flat',q[0],.197,q[1],.022,[0xe08a34,0x9a5426,0x7a9a3f,0xe0b05a][i],{seg:8}));rod('wood',[.06,.2,-.03],[.16,.44,-.1],.011,0x7a5434);[0,1,2,3].forEach(i=>lathe('gloss',.34,.0+i*.022,.02,[[.03,0],[.085,.05],[.08,.05],[.03,.012]],0x8a5a3a))});at(-.55,1.08,0,.1,()=>{box('leather',0,0,0,.42,.05,.3,0x7a2f2a);box('flat',0,.05,0,.38,.012,.27,0xf0e4c8)});[-.9,.9,1.9].forEach(x=>stool(x,.85,.72,0x7a5434,.2))});
at(1.5,0,-D/2+.26,0,()=>{shelf(5.2,2.5,.46,[.95,1.4,1.85],md,{mid:3,bc:0x4a3222,tc:dk});for(let i=0;i<4;i++)at(-1.85+i*1.23,.48,.28,0,()=>{barrel(0,0,0,.33,.85,0x8a5f3a,{rx:Math.PI/2,ry:.001});},{});const cs=[0x9a2f3a,0xc8862a,0x3a7a4a,0x6a3a7a,0xd8a83a];for(let r=0;r<2;r++)for(let i=0;i<24;i++){const x=-2.4+i*.205;if(i%8===3||i%8===7)mug(x,[1.4,1.85][r],0);else bottle(x,[1.4,1.85][r],0,i%4,cs[(i*3+r)%5],1.45)}});
// great hearth on the right
at(W/2-.45,0,-1.5,-Math.PI/2,()=>{ext('rubble',[[-1.6,0],[-1.6,2.1],[1.6,2.1],[1.6,0],[.95,0],[.95,.95],[.85,1.55,0,1.6],[-.85,1.55,-.95,.95],[-.95,0]],.9,0xc9b49c,0,0,0,{bv:.03});box('rubble',0,2.3,-.1,2.5,H-2.3,.75,0xc9b49c,{r:.03});box('wood',0,2.1,.08,3.6,.2,1.05,dk,{r:.03});box('flat',0,0,-.42,1.9,1.6,.05,0x1c1412);for(let i=0;i<5;i++)rod('wood',[-.5+i*.12,.1+(i%2)*.12,-.05+(i%3)*.08],[.35+i*.08,.12+(i%3)*.09,.02],.07,0x4a2e1c);flame(-.18,.18,.0,1.2);flame(.25,.18,.02,1.0);halo(0,.75,.55,3.6,0xff8a3a,.7);light(0,1.0,.95,0xff9448,20,9,.25);[-1.3,1.3].forEach(x=>candle(x,2.3,.2,.16));shield(.9,0x8a2f34,0xd8b058,0,3.1,.32,{sym:'x'});[-1,1].forEach(s=>gear('w2',s*.3,2.62,.3,{rz:s*.75,s:1.1}));mug(-.6,2.3,.25);[-.85,.85].forEach(x=>{})});
rug(2.3,1.7,W/2-2.0,-1.5,Math.PI/2,rugStd('#5c1f24','#7d2f30','#d8ac58'));
const gr=q=>{const P=(a)=>{q.beginPath();a.forEach((p,i)=>i?p.length>2?q.quadraticCurveTo(...p):q.lineTo(...p):q.moveTo(...p));q.closePath();q.fill()};
 // sitting griffin, facing right: eagle head and wings, lion body and tail
 P([[-34,72],[-46,30,-20,4],[-14,-22,-6,-40],[-10,-58,0,-74],[6,-62,12,-64],[34,-64,46,-40],[48,-28,38,-22],[36,-36,24,-34],[30,-10,32,8],[36,40,34,62],[48,64,48,72],[20,72],[20,34],[4,48,10,72]]);
 [[-14,-10,-92,-84],[-18,2,-94,-56],[-20,14,-86,-28],[-20,24,-70,-4]].forEach(([a,b,c,d])=>P([[a,b],[(a+c)/2,b-34+(d+70)*.2,c,d],[(a+c)/2+16,b+8,a+8,b+16]]));
 q.lineWidth=7;q.beginPath();q.moveTo(-32,66);q.quadraticCurveTo(-74,70,-66,38);q.stroke();P([[-66,18],[-52,34,-64,48],[-80,36,-66,18]]);q.fillStyle='#7a2026';q.beginPath();q.arc(20,-48,4.5,0,7);q.fill()};
// guest room 2, behind the middle door: yours once Osric has said so
extra.leaf=part(GX-.61,GY,-D/2-.2,()=>at(.61,0,0,0,()=>{const w=1.22,h=2.32;
 // Cover the board joints and overlap the door stops. This moves with the leaf.
 box('wood',0,-.008,0,1.265,2.366,.035,0x462b32,{r:0});
 for(let i=0;i<5;i++)box('wood',-w/2+w*(i+.5)/5,0,0,w/5-.006,h,.06,0x7a5236);[-1,1].forEach(s=>{[.45,1.85].forEach(y=>box('metal',-.12,y,s*.04,w*.75,.09,.02,0x2b2c31));tor('gold',w/2-.15,1.1,s*.07,.06,.013,0xc79a4a)})}));
at(GX,GY,GZ,0,()=>{planks('wood',GW,GD,0x9a7048);const c=0xe6d3a8,gw=[{x:.95,y:.95,w:1.25,h:1.3}],h=2.75;
 at(0,0,-GD/2,0,()=>{wall('plaster',GW,h,c,gw);wains(GW,.85,md,[],{c2:dk});gw.forEach(q=>win(q,{c:dk,curt:0x3a5a94,bright:1.35,sill:()=>{box('wood',0,-.1,.16,1.4,.05,.3,md);pot(.3,-.05,.16,.09,0xb8603c,[0x5f9a4a,0x7ab85a],{n:14,fl:[0xff9a8a,0xffffff]})}}))});
 [-1,1].forEach(s=>at(s*GW/2,0,0,-s*Math.PI/2,()=>{wall('plaster',GD,h,c);wains(GD,.85,md,[],{c2:dk})}));ceil(GW,GD,h,0x7a5638);[-.9,.9].forEach(z=>box('wood',0,h-.2,z,GW,.2,.18,dk,{r:.02}));
 // the bed
 at(-1.38,0,-.62,0,()=>{[-1,1].forEach(s=>[-1,1].forEach(q=>lathe('wood',s*.6,0,q*1.05,[[.05,0],[.05,q<0?1.25:.72],[.07,q<0?1.29:.76],[.05,q<0?1.36:.83],[0,q<0?1.4:.87]],dk)));box('wood',0,.45,-1.05,1.15,.75,.06,md,{r:.02});box('wood',0,.3,1.05,1.15,.36,.06,md,{r:.02});[-1,1].forEach(s=>box('wood',s*.58,.26,0,.07,.2,2.05,dk));box('cloth',0,.36,0,1.1,.22,2.02,0xf2ead6,{r:.07});
  sheet('cloth',(u,v)=>{const x=(u-.5)*1.36,e=Math.max(0,Math.abs(x)-.54);return[Math.sign(x)*Math.min(Math.abs(x),.6),.6-e*2.6+Math.sin(u*21+v*4)*.006+Math.sin(v*17)*.005,1.02-v*1.42]},34,26,0x3a5a94);sheet('cloth',(u,v)=>{const x=(u-.5)*1.34,e=Math.max(0,Math.abs(x)-.54);return[Math.sign(x)*Math.min(Math.abs(x),.605),.612-e*2.6,-.38-v*.2]},24,4,0xf6efdd);
  box('cloth',0,.56,-.78,.82,.17,.42,0xfbf6ea,{r:.08,rx:.14});box('cloth',0,.7,-.88,.6,.13,.32,0xf0dcae,{r:.06,rx:.5})});
 // bedside
 at(-.42,0,-1.42,0,()=>{box('wood',0,0,0,.46,.55,.42,md,{r:.02});box('wood',0,.55,0,.54,.04,.48,dk);box('wood',0,.3,.215,.36,.16,.02,0x8a6242);ball('gold',0,.38,.235,.02,0xd9a94a,{seg:8});candle(-.1,.59,-.05,.13);light(-.1,.95,.05,0xffb870,3.4,5,.06);box('leather',.12,.59,.05,.2,.045,.15,0x2f4a6a,{ry:.3})});
 // writing table with a wash bowl
 at(GW/2-.4,0,-.35,-Math.PI/2,()=>{table(1.3,.6,.76,0x8a6242,{leg:md});lathe('gloss',-.35,.76,0,[[0,0],[.09,0],[.19,.09],[.2,.1],[.17,.09],[.08,.02],[0,.02]],0xe9e2d2);cyl('gloss',-.35,.8,0,.15,.01,0x8fc0d8);lathe('gloss',-.02,.76,-.1,[[0,0],[.06,0],[.09,.09],[.05,.19],[.065,.25]],0x4a7a9a);box('flat',.35,.762,.03,.24,.004,.32,0xf4ead2,{ry:.15});rod('flat',[.3,.77,.05],[.42,.86,-.06],.005,0xf6f2e8)});stool(1.15,-.35,.47);
 at(-1.38,0,.98,0,()=>{box('wood',0,0,0,.98,.36,.42,0x7a5434,{r:.02});box('wood',0,.36,0,1.02,.14,.46,0x8a6242,{r:.05});[-.32,.32].forEach(x=>box('metal',x,0,.01,.06,.51,.46,0x4a4e55,{r:.01}));box('gold',0,.3,.23,.1,.13,.02,0xd9a94a)});
 rug(1.7,1.15,.1,.25,Math.PI/2,rugStd('#24365e','#34508a','#d8ac58'));lantern(1.3,1.6,GD/2-.12,{k:6,d:6,s:1.1});at(GW/2-.03,0,.75,-Math.PI/2,()=>banner(.62,.85,'#7a2026','#e2b65a',gr,0,2.15,0))});
// griffin banner over the gallery rail
[-.0,3.1].forEach(x=>banner(1.0,1.15,'#7a2026','#e2b65a',gr,x+.1,BY+.72,-D/2+2.1));
// tables and guests
const spread=()=>{candle(0,.8,0,.13);loaf(-.35,.8,.02,0,.4,1.1)};
at(-2.1,0,-.85,.05,()=>{table(2.7,.95,.8,0x8a6242,{leg:md});spread(5);bench(0,.78,2.4);bench(0,-.78,2.4)});
at(2.35,0,.35,-.08,()=>{table(2.5,.95,.8,0x8a6242,{leg:md});spread(4);bench(0,.78,2.2);bench(0,-.78,2.2)});
at(-3.65,0,2.15,.5,()=>{cyl('wood',0,0,0,.35,.05,md);cyl('wood',0,.05,0,.07,.7,md);cyl('wood',0,.74,0,.55,.06,0x8a6242,{seg:30});mug(.2,.8,.1);plate(-.18,.8,-.05,2);candle(0,.8,.22,.1)});stool(-4.45,2.2,.46);stool(-2.9,2.5,.46);
barrel(5.9,0,1.3,.38,.95);barrel(5.95,0,.75,.36,.9);
chandelier(-1.7,3.75,.5,.72,8,{k:14});chandelier(2.2,3.75,.5,.72,8,{k:14});lantern(1.5,2.0,-D/2+1.6,{hang:.6,k:4.5,d:6});
const g=cast('osric'),B=-D/2+1.72;person({...g.look,id:'cast-osric'},.55,B,-.05,'lean',{name:'Osric',role:'Innkeeper'});
const fk=(i,o,x,z,f,p,m)=>person(folkLook(i,{apron:0,lash:0,beard:0,style:'short',wide:1.04,id:'i'+x+z,...(p[0]==='s'?{tails:.06}:{}),...o}),x,z,f,p,m);const SY=-.03;
fk(1,{coat:0x3a5a94,hair:0x6b4128,skin:0xe0a882,beard:1,wide:1.12},-2.85,-1.6,.05,'sitUp',{y:SY,held:[['R',()=>mug(0,-.06,.05),1]]});
fk(2,{coat:0x6a8a4a,hair:0xc79a5a,skin:0xf0c8a8,lash:1,style:'tail'},-1.95,-1.62,.3,'sit',{y:SY,look:[0,.5]});
fk(3,{coat:0x8a4a3a,hair:0x2a2024,skin:0x7a4e36},-1.2,-1.65,-.3,'sit',{y:SY,look:[0,-.4]});
fk(4,{coat:0x7a4f86,hair:0xa84a2a,skin:0xf0c8a8,lash:1,style:'bun'},-2.5,-.05,2.95,'sit',{y:SY,look:[0,.4]});
fk(5,{coat:0x4a6a7a,hair:0x9a9088,skin:0xe8b898,beard:1,wide:1.14},1.7,-.4,-.05,'sitUp',{y:SY,held:[['R',()=>mug(0,-.06,.05),1]]});
fk(6,{coat:0xb8703a,hair:0x3a2a22,skin:0xc98a60,lash:1,style:'bob'},2.75,-.48,-.2,'sit',{y:SY,look:[0,-.35]});
fk(7,{coat:0x54708a,hair:0x6b4128,skin:0xf0c8a8},2.55,1.12,3.0,'sit',{y:SY,look:[0,.4]});
fk(8,{coat:0x3f6a5a,hair:0x8a5a34,skin:0xe0a882},-.25,-1.95,2.75,'talk');
const PT={roast:[()=>lathe('gloss',0,0,0,[[0,0],[.08,0],[.125,.018],[.12,.022],[.08,.008],[0,.008]],0xe9e2d2),()=>{ball('flat',.01,.045,0,.055,0x9a5426,{s:[1.4,.8,1]});rod('flat',[.07,.045,0],[.14,.055,0],.012,0xf4ead2);ball('flat',-.05,.02,.05,.024,0x7a9a3f,{seg:8});ball('flat',-.07,.02,.02,.022,0xe08a34,{seg:8})}],stew:[()=>lathe('gloss',0,0,0,[[0,0],[.045,0],[.05,.008],[.1,.058],[.094,.058],[.045,.016],[0,.016]],0x8a5a3a),()=>{cyl('flat',0,.036,0,.078,.012,0xb8642c);ball('flat',.03,.048,.01,.016,0xe08a34,{seg:8});ball('flat',-.03,.047,.02,.018,0x9a5426,{seg:8});ball('flat',0,.047,-.035,.014,0x7a9a3f,{seg:8})}],cup:[()=>{lathe('wood',0,0,0,[[0,0],[.045,0],[.05,.11],[.043,.11],[.04,.05],[0,.05]],0x9a6e42,{seg:14});tor('wood',.06,.055,0,.03,.008,0x9a6e42)},()=>ball('cloth',0,.105,0,.042,0xfbf3df,{s:[1,.45,1],seg:10})]},PR={};for(const k in PT)PR[k]=PT[k].map(f=>{const g=part(0,0,0,f);root.remove(g);g.children.forEach(m=>{m.castShadow=false;m.geometry.computeBoundingSphere();m.frustumCulled=true});return g});
const setOf=k=>{const g=new T.Group(),a=PR[k][0].clone(),b=PR[k][1].clone();g.add(a,b);return{g,base:a,top:b}};
extra.hands={};for(const k in PR){const h=extra.hands[k]=setOf(k);h.g.visible=false;root.add(h.g)}
extra.meals=[[-2.85,-1.6,.05,'roast',0],[-1.95,-1.62,.3,'stew',1],[-1.2,-1.65,-.3,'roast',1],[-2.5,-.05,2.95,'stew',1],[1.7,-.4,-.05,'stew',0],[2.75,-.48,-.2,'roast',1],[2.55,1.12,3.0,'stew',1]].map(([x,z,f,kind,mug],i)=>{const g=new T.Group(),d=setOf(kind),s=Math.cos(f)>0?1:-1,X=x+Math.sin(f)*.3,Z=z+s*.52,cx=-s*.2,cz=s*.07;g.position.set(X,.805,Z);d.g.rotation.y=i*1.3;g.add(d.g);root.add(g);let c=null;if(mug){c=setOf('cup');c.g.position.set(cx,0,cz);c.g.rotation.y=i;g.add(c.g)}return{g,gx:x,gz:z,face:f,x:X,z:Z,kind,dish:d.g,food:d.top,cup:c&&c.g,foam:c&&c.top,cupAt:[X+cx,.805,Z+cz]}});
fk(9,{coat:0xc0a04a,hair:0x2a2024,skin:0xe0a882,lash:1,style:'tail',apron:1},-1.05,-3.88,0,'idle',{serve:1});
fk(10,{coat:0x6a4a7a,hair:0xc79a5a,skin:0xf0c8a8},-3.15,-D/2+1.4,.2,'hips',{y:BY-.02});
for(let j=0;j<2;j++)for(let i=0;i<4;i++)shaft([[-W/2+.1,3.1-i*.45,[1.6,-1.9][j]-.7],[-W/2+.1,3.1-i*.45,[1.6,-1.9][j]+.7]],[1,-.6,-.1],4.2,0xffd8a0,.045);motes(60,[-5,.8,-3,4,4.4,3],0xffe0b0);
return{W,D,H,BY,GX,GZ,GW,GD,GY,ext:10,sun:{dir:[-1,.55,.1],c:0xffc890,k:2.4},cool:[-1,.3,0],amb:0xffdcb4,ambk:.72,exp:1.05,lo:0x2a1a2a,hi:0xffefd6}};
return{ROOMS,POSE,U,GP,start,finish,carry,canvas}};
  /* ---------- Living in the rooms ---------- */
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, turn = (a, b) => { let d = (a - b) % TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };
  // Every room has a place of its own far north of the city. Only the one you are in is drawn
  const Z0 = -3000, ORDER = ['blade', 'plate', 'coat', 'forge', 'potion', 'bread', 'inn'], X0 = id => ORDER.indexOf(id) * 60;
  // where the keeper stands: x, z, facing. Same places as in the rooms above
  const KEEP = { blade: [.95, -3.15], plate: [.35, -3.35], coat: [1.1, -2.72], forge: [.8, -1.36], potion: [.95, -2.92], bread: [.85, -2.15], inn: [.55, -3.78] };
  // places where shoppers stop to look at something: x, z, facing, what they do there
  const LOOK = {
    blade: [[1.0, -1.45, Math.PI, 'talk'], [2.75, .9, 1.55, 'chin'], [2.75, -1.0, 1.6, 'up'], [-1.9, 1.35, -1.6, 'bend'], [.75, -.35, -1.6, 'cross'], [-2.05, -1.9, 2.9, 'up']],
    plate: [[.4, -1.65, Math.PI, 'talk'], [2.9, -1.1, 1.5, 'chin'], [-1.75, 1.6, -1.6, 'up'], [-1.7, -2.4, -1.7, 'hips'], [1.3, 1.6, 1.2, 'cross']],
    coat: [[1.1, -.75, Math.PI, 'talk'], [2.25, .9, 1.5, 'pointL'], [2.2, -1.2, 1.5, 'chin'], [-1.6, .3, -1.6, 'hips'], [-.6, -1.7, 2.8, 'up']],
    forge: [[1.5, .7, -2.5, 'talk'], [-.5, .9, 2.75, 'cross'], [1.9, 1.9, 1.5, 'chin'], [-2.0, 1.5, -1.3, 'hips']],
    potion: [[.8, -1.2, Math.PI, 'talk'], [2.6, .55, 1.5, 'up'], [2.6, -1.1, 1.5, 'chin'], [-1.4, 1.5, -2.2, 'bend'], [-1.2, -.7, -2.4, 'hips'], [.7, 1.3, 1.5, 'bend']],
    bread: [[.6, -.3, Math.PI, 'talk'], [2.2, -.2, 2.9, 'point'], [-.6, -.3, Math.PI, 'bend'], [-1.5, .3, -2.2, 'chin'], [1.8, 1.5, 1.6, 'bend']],
    inn: [[-.3, -2.0, 2.75, 'talk'], [2.6, -2.15, 2.9, 'hips'], [4.0, -1.6, 1.57, 'cross'], [-.4, 2.6, 2.6, 'hips']],
  };
  // free seats in the inn: x, z, facing, and the spot you stand up on
  const SEATS = { inn: [[-1.42, -.08, Math.PI, -1.42, .62], [3.25, 1.1, Math.PI + .1, 3.3, 1.8], [-2.9, 2.5, -1.9, -2.3, 2.7]] };
  let K, T, api, on = false, id = '', cur = null, group = null, bulbs = [], blobs = [], folk = [], t = 0, up = 0, seats = [], open = false, spent = false, leafA = 0, clink = 0, flick = 0; const doors = {}, made = new Map();
  const shop = i => K.CITY.SHOPS.find(s => s.id === i), keeper = i => K.CITY.folk.find(c => c.npc && c.npc.shop === i);
  const doorOf = i => doors[i] || (doors[i] = (() => { const s = shop(i), n = s.d / 2 + .9, dx = s.w * .34; return { id: i, name: s.name, x: s.x + dx * Math.cos(s.ry) + n * Math.sin(s.ry), z: s.z - dx * Math.sin(s.ry) + n * Math.cos(s.ry), ry: s.ry }; })());
  const KEEPSPOT = i => { const k = KEEP[i]; return [X0(i) + k[0], Z0 + k[1], 0]; };
  const kit = () => api || (api = makeKit(Object.assign(K, { pane: paneM })));

  /* ---------- floors and walls ---------- */
  // The height of the floor at a place, or null where there is none. lv 0: ground floor, 1: upstairs. Stairs belong to both
  const floor = (x, z, lv) => {
    if (id !== 'inn') return 0; const s = cur.spec, by = s.GY;
    if (x > -6.17 && x < -4.53 && z > -4.65 && z < -.72) return clamp((-.99 - z) / 3.51, 0, 1) * (by - .19) + (z > -.86 ? .08 : .19);
    if (!lv) return 0;
    if (z > -5.5 && z < -3.42 && x > -4.72 && x < 6.5 || x <= -4.5 && x > -6.5 && z > -5.5 && z < -4.6) return by;
    if (open && z <= -5.42 && z > -5.85 && Math.abs(x - s.GX) < .62 || open && z <= -5.78 && z > s.GZ - s.GD / 2 && Math.abs(x - s.GX) < s.GW / 2) return by;
    return null;
  };
  const wallAt = (x, z, lv) => { // is there something in the way at this place?
    const m = cur.walk[lv]; const i = Math.floor((x - cur.grid.lo[0]) / .08), j = Math.floor((z - cur.grid.lo[2]) / .08); if (i < 0 || j < 0 || i >= cur.grid.nx || j >= cur.grid.nz) return true; const k = i + j * cur.grid.nx; if (m[k]) return m[k] === 2;
    const X = cur.grid.lo[0] + (i + .5) * .08, Z = cur.grid.lo[2] + (j + .5) * .08, f = floor(X, Z, lv); let b = f === null; for (let y = f + .34; !b && y < f + 1.62; y += .075) if (cur.grid.at(X, y, Z)) b = true; m[k] = b ? 2 : 1; return b;
  };
  const forget = () => { cur.walk = [new Uint8Array(cur.grid.nx * cur.grid.nz), new Uint8Array(cur.grid.nx * cur.grid.nz)]; cur.flows = {}; };
  const lx = x => x - X0(id), lz = z => z - Z0;
  const height = (x, z) => { const f = floor(lx(x), lz(z), up); return f === null ? up ? cur.spec.GY || 0 : 0 : f; };
  const clearFor = (x, z, r, lv) => { for (let a = 0; a < 8; a++) if (wallAt(x + Math.cos(a * .785) * r, z + Math.sin(a * .785) * r, lv)) return false; return !wallAt(x, z, lv); };
  const push = (o, r, lv) => { // out of the walls and the furniture
    let x = lx(o.x), z = lz(o.z); for (let n = 0; n < 4; n++) {
      let bd = r, bx = 0, bz = 0; const R = Math.ceil(r / .08) + 1, ci = Math.floor((x - cur.grid.lo[0]) / .08), cj = Math.floor((z - cur.grid.lo[2]) / .08);
      for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++) { const X = cur.grid.lo[0] + i * .08, Z = cur.grid.lo[2] + j * .08; if (!wallAt(X + .04, Z + .04, lv)) continue; const px = clamp(x, X, X + .08), pz = clamp(z, Z, Z + .08), d = Math.hypot(x - px, z - pz); if (d < bd) { bd = d; bx = x - px; bz = z - pz; } }
      if (bd >= r - .001) break; const l = Math.hypot(bx, bz); if (l < 1e-5) break; x += bx / l * (r - bd); z += bz / l * (r - bd); }
    o.x = x + X0(id); o.z = z + Z0;
  };
  const collide = (o, r) => {
    r = Math.min(r, .27); if (o !== K.P) return push(o, r, 0); const s = o.safe || { x: o.x, z: o.z }, dx = o.x - s.x, dz = o.z - s.z, d = Math.hypot(dx, dz); if (d > 3) { o.safe = { x: o.x, z: o.z }; return; }
    const n = Math.max(1, Math.ceil(d / .1)), q = { x: s.x, z: s.z }; for (let i = 0; i < n; i++) { q.x += dx / n; q.z += dz / n; level(q); push(q, r, up); if (wallAt(lx(q.x), lz(q.z), up)) { q.x = s.x; q.z = s.z; break; } s.x = q.x; s.z = q.z; }
    for (const c of folk) { if (!c.g.visible || Math.abs(c.y - o.y) > 1.2 || /^sit/.test(c.own)) continue; const a = q.x - c.x, b = q.z - c.z, l = Math.hypot(a, b), m = c.small ? .42 : .5; if (l < m && l > .01) { q.x = c.x + a / l * m; q.z = c.z + b / l * m; push(q, r, up); if (wallAt(lx(q.x), lz(q.z), up)) { q.x = s.x; q.z = s.z; } } }
    o.x = q.x; o.z = q.z; o.safe = { x: q.x, z: q.z };
  };
  const level = q => { if (id !== 'inn') { up = 0; return; } const x = lx(q.x), z = lz(q.z); if (x > -6.17 && x < -4.53 && z > -4.65 && z < -.72) up = z < -2.7 ? 1 : 0; }; // halfway up the stairs you count as upstairs
  const camDist = (x, y, z, dx, dy, dz, d) => { for (let q = .4; q < d; q += .1) if (cur.grid.at(lx(x + dx * q), y + dy * q, lz(z + dz * q)) || cur.grid.at(lx(x + dx * q) + .1, y + dy * q, lz(z + dz * q))) return Math.max(.8, q - .3); return d; };
  // the way to a place: how many steps from every cell, worked out once per place
  const flow = (tx, tz) => {
    const k = tx.toFixed(1) + '|' + tz.toFixed(1); if (cur.flows[k]) return cur.flows[k]; const G = cur.grid, s = .16, nx = Math.ceil(G.nx / 2), nz = Math.ceil(G.nz / 2), F = new Int16Array(nx * nz).fill(-1), X = i => G.lo[0] + (i + .5) * s, Z = j => G.lo[2] + (j + .5) * s; let q = [];
    let best = -1, bd = 9; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const d = Math.hypot(X(i) - tx, Z(j) - tz); if (d < bd && clearFor(X(i), Z(j), .24, 0)) { bd = d; best = i + j * nx; } } if (best >= 0) { F[best] = 0; q = [best]; }
    while (q.length) { const w = []; for (const c of q) { const i = c % nx, j = c / nx | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, e = u + v * nx; if (u < 0 || v < 0 || u >= nx || v >= nz || F[e] >= 0 || !clearFor(X(u), Z(v), .24, 0)) continue; F[e] = F[c] + 1; w.push(e); } } q = w; }
    return cur.flows[k] = { F, nx, nz, X, Z, x: best < 0 ? tx : X(best % nx), z: best < 0 ? tz : Z(best / nx | 0), ok: best >= 0 };
  };
  const ahead = (f, x, z) => { // the next point to walk to
    const i = Math.round((x - f.X(0)) / .16), j = Math.round((z - f.Z(0)) / .16); let b = null, m = 1e9; for (let r = 1; r < 4 && !b; r++) for (let u = i - r; u <= i + r; u++) for (let v = j - r; v <= j + r; v++) { if (u < 0 || v < 0 || u >= f.nx || v >= f.nz) continue; const q = f.F[u + v * f.nx]; if (q >= 0 && q + Math.hypot(u - i, v - j) * .3 < m) { m = q + Math.hypot(u - i, v - j) * .3; b = [f.X(u), f.Z(v), q]; } } return b;
  };

  /* ---------- people ---------- */
  const spawn = (s, i) => {
    const k = kit(), f = K.makeFolk(s.o), g = f.g, c = K.CITY.weld(f, 'in-' + id + i); Object.assign(c, { x: s.x + X0(id), y: s.y, z: s.z + Z0, face: s.face, home: s.face, spd: 0, t: i * 2.7, lady: !!s.o.lash, small: s.m.s || 0, act: s.pose, own: s.pose, lvl: 1 + i % 4, held: 0, tone: i % 2, rest: 3 + i * 2, load: !!s.m.held, still: /^sit/.test(s.pose) || s.y > 1 || s.pose === 'pull', look: s.m.look, stay: 4 + i % 5 * 4, name: s.m.s ? 'Child' : undefined, tagN: s.m.s ? 'Child' : s.m.serve ? 'Server' : 'Shopper' }); if (s.m.serve) { c.serve = 1; begin(c, 'wait'); } else if (!c.still) c.walk = 1;
    if (s.m.s) g.scale.setScalar(s.m.s); g.position.set(c.x, c.y, c.z); g.rotation.y = c.face; group.add(g); c.pose(0, 0, { do: q => k.POSE[s.pose](q) }); if (s.m.held) k.carry(c, s.m, c.face); return c;
  };
  const spots = () => cur.spots; const taken = (s, me) => folk.some(c => c !== me && c.spot2 === s);
  const wander = c => { const l = spots().filter(s => s !== c.spot2 && !taken(s, c)); if (!l.length) { c.stay = 6; return; } c.spot2 = l[Math.random() * l.length | 0]; c.going = flow(c.spot2[0], c.spot2[1]); c.slow = 0; if (!c.going.ok) c.going = null; };
  let tip = null; // the head of Dorn's hammer
  const people = (dt, P) => {
    const k = kit(), maid = folk.find(c => c.serve); for (const c of folk) {
      c.t += dt; const dx = P.x - c.x, dz = P.z - c.z, d = Math.hypot(dx, dz), sameFloor = Math.abs(P.y - c.y) < 1.5; let want = 0;
      if (c.gone > 0) { if ((c.gone -= dt) <= 0 && Math.hypot(P.x - cur.door.x, P.z - cur.door.z) > 1.2) { c.g.visible = true; c.x = cur.door.x; c.z = cur.door.z - .1; c.face = Math.PI; wander(c); K.sound('door', .3); } else { c.gone = Math.max(c.gone, .2); continue; } }
      if (c.serve) want = serve(c, dt, P, d);
      if (c.walk && !c.npc) {
        c.talk = Math.max(0, (c.talk || 0) - dt);
        if (c.going) {
          const n = ahead(c.going, lx(c.x), lz(c.z)), q = Math.hypot(c.going.x - lx(c.x), c.going.z - lz(c.z));
          if (!n || q < .2 || c.slow > 4) { c.going = null; c.stay = 6 + Math.random() * 13; if (c.spot2 === cur.out && q < .4) { c.g.visible = false; c.gone = 7 + Math.random() * 14; c.spot2 = null; K.sound('door', .3); continue; } }
          else { const a = Math.atan2(n[0] - lx(c.x), n[1] - lz(c.z)), blocked = d < .85 && Math.abs(turn(Math.atan2(dx, dz), a)) < 1 || folk.some(o => { if (o === c || !o.g.visible) return false; const e = Math.hypot(o.x - c.x, o.z - c.z); return e < .62 && Math.abs(turn(Math.atan2(o.x - c.x, o.z - c.z), a)) < .9; }); c.slow = blocked ? c.slow + dt : Math.max(0, c.slow - dt * .5); want = blocked && c.slow < 1.6 || c.talk > 0 ? 0 : c.small ? 1.5 : 1.05; c.face += turn(a, c.face) * Math.min(1, dt * 7); }
        } else if ((c.stay -= dt * (c.busy ? .2 : 1)) <= 0) wander(c);
      }
      c.spd = lerp(c.spd, want, Math.min(1, dt * 6)); if (c.spd > .03 && c.going) { c.x += Math.sin(c.face) * c.spd * dt; c.z += Math.cos(c.face) * c.spd * dt; push(c, .2, 0); }
      const near = sameFloor && d < (c.npc ? 3.6 : 1.5), a = Math.atan2(dx, dz);
      if (!c.going && !c.still) { const w = c.serve ? c.home : c.npc ? near && id !== 'forge' ? a : c.home : c.talk > 0 && d < 2.6 ? a : c.eye ? Math.atan2(c.eye.x - c.x, c.eye.z - c.z) : c.spot2 ? c.spot2[2] : c.home; c.face += turn(w, c.face) * Math.min(1, dt * 4.5); }
      const vis = !c.still || c.y < 1 || true; c.g.position.set(c.x, c.y, c.z); c.g.rotation.y = c.face; if (c.tag) { c.tag.visible = d < 12 && vis; const q = clamp(K.camD(c.x, c.y + 2.4, c.z) / 7, .16, 1.5); c.tag.scale.set(1.35 * q, .3375 * q, 1); c.tag.position.y = 2.18 + .2 * q; }
      let pose = c.npc ? c.own : c.going ? null : c.still || c.load ? c.own : c.spot2 ? c.spot2[3] : c.own; const seen = near || c.talk > 0, brings = c.dine && maid && maid.meal === c.dine && maid.st === 'set' ? maid : c.eye, look = c.eye && !c.still ? Math.sin(c.t * 2.1) * .12 : c.still && brings ? clamp(turn(Math.atan2(brings.x - c.x, brings.z - c.z), c.face), -.95, .95) : seen ? clamp(turn(a, c.face), -1, 1) : c.look ? c.look[1] || 0 : Math.sin(c.t * .37) * .3;
      if (c.busy && !c.load && !c.still && !c.npc) pose = Math.sin(c.t * .9) > -.2 ? 'talk' : 'cross'; let act = q => { if (pose) k.POSE[pose](q); q('hd', pose === 'up' ? -.28 : pose === 'bend' || pose === 'hold' ? .12 : .03, look); if (pose === 'talk') q('aR', -.55 + Math.sin(c.t * 3.1) * .12, -.2, -.25 + Math.sin(c.t * 2.3) * .08); if (pose === 'sitUp' && c.load) { const m = Math.max(0, Math.sin(c.t * .5) - .55) / .45; q('aR', -.9 - .55 * m, .3, -.1); q('eR', -.9 - 1.0 * m); } if (pose === 'sit') { const m = c.dine && c.dine.left > 0 && !c.busy && !seen ? Math.max(0, Math.sin(c.t * .8) - .35) / .65 : 0; q('aR', lerp(-.75, -.92, m), .25 - m * .1, -.1); q('eR', lerp(-.85 + (c.dine && c.dine.left <= 0 ? 0 : Math.sin(c.t * 1.7) * .12), -1.95, m)); q('sp', .1 + m * .1); } if (pose === 'pull') { const m = Math.sin(c.t * 1.9); q('aR', -1.35 + m * .3, .2, -.1); q('aL', -1.35 + m * .3, -.2, .1); q('sp', .15 + m * .1); } };
      if (c.npc) { const rest = seen && d < 3.4; if (id === 'forge') { // Dorn strikes the glowing blade, and stops while you talk to him
          const u = c.t - (c.hit || 0), v = clamp((u - .32) / .7, 0, 1), y = c.arms[1].localToWorld((tip = tip || new T.Vector3()).set(0, -.444, .374)).y; { act = q => { const h = u < .2 ? .1 * Math.sin(u / .2 * Math.PI) : u < 1.02 ? v * v * (3 - 2 * v) : -.4; k.POSE.swing(q); q('aR', lerp(-.21, -2.1, h), lerp(.1, .2, h), -.2); q('eR', lerp(-.65, -1.25, h)); q('sp', lerp(.13, .05, h), -.09); }; if ((u > 1.04 && y < 1.25 || u > 1.5) && K.state() === 'play') { c.hit = c.t; K.sound('clang', clamp(1.1 - d / 11, .1, .7)); K.spark(X0(id) + .61, .94, Z0 - .72); flick = 1; } } }
        else if (rest && !c.load) act = q => { k.POSE[c.own](q); q('hd', .02, look); }; }
      if (c.serve) act = q => manner(c, q, look);
      c.pose(window.WALK ? c.spd : c.spd * (c.small ? 1.4 : 1.25), dt, c.serve ? { look, up: act } : { look, do: act }); if (c.serve) things(c); if (c.still && /^sit/.test(c.own)) c.g.position.y = c.y;
    }
  };

  /* ---------- the one who serves at the inn ---------- */
  // Waits behind the bar beside Osric with free hands. When a guest has finished, fills a mug at the barrel and a bowl from the pot,
  // carries them to the table, sets them down and walks back. Only ever holds something while bringing it to somebody
  const POST = [-1.05, -3.88], POT = [-1.02, 1.08, -3.33], TRIP = { mug: 2.6, dish: 2.8, set: 2.1 };
  const meals = () => cur.extra.meals || [], ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  const lay = (m, full) => { m.food.visible = full > 0; if (full > 0) m.food.scale.set(lerp(.62, 1, full), lerp(.4, 1, full), lerp(.62, 1, full)); if (m.foam) m.foam.visible = full > .12; m.full = full; };
  const table = () => { const l = meals(), o = l.map((_, i) => i).sort((a, b) => (a * 5 + 3) % 7 - (b * 5 + 3) % 7); l.forEach((m, i) => { m.dur = 250 + (i * 37) % 80; m.left = 4 + o.indexOf(i) * 38; m.who = folk.find(c => Math.hypot(lx(c.x) - m.gx, lz(c.z) - m.gz) < .1); if (m.who) m.who.dine = m; lay(m, m.left / m.dur); }); };
  const beside = m => { // where to stand to reach the guest's place
    if (m.at) return m.at; let b = null, e = 1e9; const s = Math.sin(m.face), k = Math.cos(m.face); for (const o of [-.42, .42, -.55, .55, .3, -.3]) for (const r of [.46, .56]) { const x = m.gx - s * r + k * o, z = m.gz - k * r - s * o; if (!clearFor(x, z, .24, 0)) continue; const near = Math.min(...meals().filter(q => q !== m).map(q => Math.hypot(q.gx - x, q.gz - z)), 1), v = Math.hypot(m.x - x, m.z - z) - near * .8; if (v < e) { e = v; b = [x, z]; } }
    b = b || [m.gx - s * .5, m.gz - k * .5]; const f = flow(b[0], b[1]); return m.at = { f, face: Math.atan2(m.x - f.x, m.z - f.z) };
  };
  const plan = () => { if (id !== 'inn') return; flow(POST[0], POST[1]); meals().forEach(beside); };
  const begin = (c, st) => { c.st = st; c.sT = 0; c.wedge = 0; };
  const steer = (c, f, dt, P) => { // one step of the way. Walks around people instead of stopping in front of them
    const x = lx(c.x), z = lz(c.z), q = Math.hypot(f.x - x, f.z - z), n = ahead(f, x, z); if (!n || q < .13) return -1; let a = q < .34 ? Math.atan2(f.x - x, f.z - z) : Math.atan2(n[0] - x, n[1] - z), slow = 1;
    if (c.wedge < 2.2) for (const o of [P, ...folk]) { if (o === c || o.g && !o.g.visible || /^sit/.test(o.own || '') || o.npc || Math.abs((o.y || 0) - c.y) > 1) continue; const u = o.x - c.x, v = o.z - c.z, e = Math.hypot(u, v), w = turn(Math.atan2(u, v), a); if (e < .95 && Math.abs(w) < 1.1) { const side = w > 0 ? -1 : 1; if (clearFor(x + Math.sin(a + side * .9) * .4, z + Math.cos(a + side * .9) * .4, .16, 0)) a += side * .95 * (1 - e / 1.6); else slow = .25; if (e < .6) slow = Math.min(slow, .45); } }
    const m = Math.hypot(c.x - (c.mx || 0), c.z - (c.mz || 0)); if (m > .3) { c.mx = c.x; c.mz = c.z; c.wedge = 0; } else c.wedge += dt; if (c.wedge > 4) c.wedge = 0;
    c.face += turn(a, c.face) * Math.min(1, dt * 7); return 1.12 * slow * (q < .5 ? .6 : 1);
  };
  const serve = (c, dt, P, d) => {
    c.sT += dt; const l = meals(); for (const m of l) { m.left -= dt; if (m.left <= 0) { if (m.full > 0) lay(m, 0); } else if (m.full - m.left / m.dur > .04) lay(m, m.left / m.dur); }
    const m = c.meal; c.going = null; c.home = 0; if (c.st !== 'wait') c.rest = 3; if (c.talk > 0 && d < 2.6 && c.st !== 'set') { c.talk -= dt; c.sT -= dt; c.home = Math.atan2(P.x - c.x, P.z - c.z); return 0; }
    if (c.st === 'wait') { if (c.sT > 9 || c.sT > 3.5 && c.first === undefined) { const w = l.filter(q => q.left <= 0 && q.who).sort((a, b) => a.left - b.left)[0]; if (w && !(c.busy && c.sT < 25)) { c.first = 0; if (c.busy && window.CHATTER) CHATTER.stop(c); c.meal = w; begin(c, w.cup ? 'mug' : 'dish'); } } return 0; }
    if (c.st === 'mug') { c.home = 1.78; if (c.sT > TRIP.mug) begin(c, 'dish'); return 0; }
    if (c.st === 'dish') { c.home = .3; if (c.sT > TRIP.dish) begin(c, 'go'); return 0; }
    if (c.st === 'go') { const b = beside(m), v = steer(c, b.f, dt, P); if (v < 0) { begin(c, 'set'); return 0; } c.going = b.f; return v; }
    if (c.st === 'set') { c.home = beside(m).face; if (c.sT > TRIP.set) { m.moved = 0; m.dish.visible = true; if (m.cup) m.cup.visible = true; K.sound('clink', clamp(1.1 - d / 9, 0, 1)); m.left = m.dur; lay(m, 1); c.meal = null; begin(c, 'back'); } return 0; }
    const f = flow(POST[0], POST[1]), v = steer(c, f, dt, P); if (v < 0) { begin(c, 'wait'); return 0; } c.going = f; return v;
  };
  // how the body moves for each of these
  const manner = (c, q, look) => {
    const s = c.st, t = c.sT, two = c.meal && !c.meal.cup, os = folk[0];
    if (s === 'wait') { const u = c.t % 26, up = ease(Math.min(u - 15, 21 - u) * 1.6); /* now and then the hands rest on the counter */ q('aR', lerp(.04, -.62, up), lerp(0, .15, up), lerp(-.1, -.16, up)); q('eR', lerp(-.22, -.5, up)); q('aL', lerp(.04, -.62, up), lerp(0, -.15, up), lerp(.1, .16, up)); q('eL', lerp(-.22, -.5, up)); q('sp', up * .14); const l = u > 6 && u < 11 && os && os.npc ? clamp(turn(Math.atan2(os.x - c.x, os.z - c.z), c.face), -1.05, 1.05) * ease(Math.min(u - 6, 11 - u) * 1.8) : look; q('hd', .02 - up * .08, l); return; }
    if (s === 'mug') { const b = ease(Math.min(t - .35, TRIP.mug - t) * 2.4); q('sp', .52 * b); q('hd', .2 * b, 0); q('aL', lerp(-.3, -.72, b), -.1, .06); q('eL', lerp(-.9, -.55, b)); q('aR', lerp(0, -.98, b), -.12, -.05); q('eR', lerp(-.25, -.35, b)); return; }
    if (s === 'dish') { const b = ease(Math.min(t - .3, TRIP.dish - .5 - t) * 2.6), w = Math.sin(t * 4.2); q('sp', .16 * b); q('hd', .24 * b, -.12 * b); q('aR', lerp(-.6, -.82 + w * .1, b), .18 + w * .1, -.1); q('eR', lerp(-1, -1.05 - w * .16, b)); if (two) { q('aL', -.5, -.2, .1); q('eL', -.85); } else { q('aL', -.42, -.1, .12); q('eL', -1.15); } return; }
    if (s === 'go') { const w = Math.sin(c.t * 5.6) * .025; q('aR', -.52 + w, two ? .3 : .02, two ? .1 : -.08); q('eR', -1.06); q('aL', -.52 - w, two ? -.3 : -.02, two ? -.1 : .08); q('eL', -1.06); q('hd', .06, Math.sin(c.t * .8) * .12); return; }
    if (s === 'set') { const b = ease(Math.min(t * 1.5, (TRIP.set - t) * 1.9)); q('sp', .1 + .5 * b); q('hd', .1, .1); q('aR', lerp(-.55, -1.15, b), .05, -.05); q('eR', lerp(-1.0, -.32, b)); q('aL', lerp(-.55, -1.1, b), -.05, .05); q('eL', lerp(-1.0, -.4, b)); return; }
    q('hd', .02, look);
  };
  // where the things in the hands are: upright, in the palm, whatever the arm does
  const pv = [0, 0, 0]; const palm = (c, i, out, x = 0, y = 0, z = 0) => { const v = palm.v || (palm.v = new T.Vector3()); v.set(0, -.3, .02).applyMatrix4(c.arms[i].matrixWorld); const s = Math.sin(c.face), k = Math.cos(c.face); out[0] = lx(v.x) + s * z + k * x; out[1] = v.y + y; out[2] = lz(v.z) + k * z - s * x; return out; };
  const things = c => {
    const h = cur.extra.hands; if (!h) return; const m = c.meal, s = c.st, t = c.sT; for (const k in h) h[k].g.visible = false; if (!m || s === 'back' || s === 'wait') return; c.g.updateMatrixWorld(true);
    const put = (o, p) => { o.g.visible = true; o.g.position.set(p[0], p[1], p[2]); o.g.rotation.y = c.face + (o === h.cup ? 1.2 : 0); }, mix = (a, b, v, arc = 0) => a.map((q, i) => lerp(q, b[i], v) + (i === 1 ? Math.sin(v * Math.PI) * arc : 0)), D = h[m.kind], dp = palm(c, 1, [0, 0, 0], m.cup ? 0 : -.06, .035, .09), cp = palm(c, 0, [0, 0, 0], 0, -.045, .05);
    if (m.cup && s !== 'mug') { if (s === 'set') put(h.cup, mix(cp, m.cupAt, ease((t - .95) * 2), .07)); else put(h.cup, cp); h.cup.top.visible = true; }
    if (s === 'mug') { if (t > .3) { put(h.cup, cp); h.cup.top.visible = t > 1.7; } }
    if (s === 'dish') { const v = ease((t - TRIP.dish + .75) * 2); put(D, mix(POT, dp, v, .06)); D.top.visible = t > 1.1; if (D.top.visible) D.top.scale.setScalar(clamp((t - 1.1) * 1.4, .4, 1)); }
    if (s === 'go') { put(D, dp); D.top.visible = true; D.top.scale.setScalar(1); }
    if (s === 'set') { const v = ease((t - .5) * 2); if (v > .4 && m.g.visible && !m.moved) { m.moved = 1; m.dish.visible = false; m.food.visible = false; } put(D, mix(dp, [m.x, .805, m.z], v, .05)); if (m.cup && t > .95) m.cup.visible = false; }
  };

  /* ---------- light ---------- */
  const shine = (dt, P) => {
    const E = K.env(), night = K.CITY.night, day = 1 - night, s = cur.spec, u = kit().U; t += dt; u.time.value = t; flick = Math.max(0, flick - dt * 7);
    u.lamp.value = lerp(.8, .98, night); u.win.value.set(cur.spec.coolc || 0xcfe2f8).multiplyScalar(lerp(.07, 2.1, day)); if (cur.extra.rays) cur.extra.rays.material.color.setScalar(day * .9);
    const n = s.sun; E.sun.color.set(n ? n.c : 0xffe6c0); E.sun.intensity = n ? n.k * .62 * day + .05 : .05; E.hemi.color.set(s.amb || 0xffe8d0).lerp(new T.Color(0xcfe0f4), .35 * day); E.hemi.groundColor.set(s.bounce || 0xc8a078); E.hemi.intensity = lerp(.36, .46, day) * (s.ambk || 1); E.fog.near = 60; E.fog.far = 900; E.fog.color.set(0x1a1512);
    const q = cur.lamps4, x = lx(P.x), y = P.y + 1.4, z = lz(P.z); bulbs.forEach((b, i) => { const l = q[i]; if (!l) { b.intensity = 0; return; } const fire = l.k > 10 && l.d < 11.5 || l.k === 5 && id === 'forge'; b.position.set(l.p.x + X0(id), l.p.y, l.p.z + Z0); b.color.copy(l.c); b.distance = l.d; b.intensity = l.k * kit().GP * .48 * (fire ? 1 + Math.sin(t * 9.1 + i) * .06 + Math.sin(t * 5.7) * .05 : 1) * (id === 'forge' && l.k === 5 ? 1 + flick * 1.6 : 1); });
    if ((clink -= dt) < 0) { clink = .5; const f = l => { const d = Math.hypot(l.p.x - x, l.p.y - y, l.p.z - z); return l.k * Math.max(0, 1 - d / l.d) ** 2 + (cur.lamps4.includes(l) ? .4 : 0); }; if (cur.lamps.length > 4 && id === 'inn') cur.lamps4 = [...cur.lamps].sort((a, b) => f(b) - f(a)).slice(0, 4); }
  };
  const sunDir = () => { const s = cur.spec.sun; return s ? s.dir : [-.2, 1, .1]; };
  const sunAt = sun => { const d = sunDir(), l = Math.hypot(...d), z = id === 'inn' ? -.5 : 0; sun.target.position.set(X0(id), 1.2, Z0 + z); sun.position.set(X0(id) + d[0] / l * 24, 1.2 + d[1] / l * 24, Z0 + z + d[2] / l * 24); return true; };

  /* ---------- the town outside the windows ---------- */
  // The panes show the real city, drawn a moment before the room from the place where your eye would be if the shop's wall stood in the street.
  // The front wall is the shop's own front, the other windows are the side of the building that is open to the street: -1 left, 1 right, 2 back
  // Where that side only shows a bare wall, the view is taken a few steps on: from which building, which side, steps out and along, and how far turned
  const SIDE = { blade: ['blade', -1], plate: ['plate', 1], coat: ['coat', -1], forge: ['forge', 1], potion: ['coat', -1, 1.2, 1, .12], bread: ['forge', 1, 1.2, 1, -.12], inn: ['inn', -1, 1.2, 3, .5] };
  let pane = null, paneT = null, eye2 = null, shadows = [], beat = 0; const lit = {}, still = { x: 0, y: 0, z: 0 };
  const paneM = () => pane || (pane = new T.ShaderMaterial({ uniforms: { t: { value: null }, px: { value: new T.Vector2(1, 1) }, k: { value: 1.12 } }, vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform sampler2D t; uniform vec2 px; uniform float k; varying vec2 q; void main(){ vec3 c = texture2D(t, gl_FragCoord.xy * px).rgb; if (!(c.r + c.g + c.b >= 0.)) c = vec3(.1); float w = smoothstep(.0, .5, abs(fract(q.x * 1.6 - q.y * .8) - .5)); gl_FragColor = vec4(min(c, vec3(8.)) * k * (.95 + .05 * w) + vec3(.006, .009, .011), 1.); }' })); // a breath of a gleam, so that it reads as glass
  const walls = r => { // the windows of a room, one list for each wall
    const l = []; for (const w of r.wins) { const a = Math.atan2(-w.n.x, -w.n.z), c = w.p.clone().addScaledVector(w.n, -.16), up2 = r.id === 'inn' && w.p.z < -6; let g = l.find(q => Math.abs(turn(q.a, a)) < .1 && q.bed === up2); if (!g) l.push(g = { a, n: w.n.clone(), at: c.clone(), q: [], bed: up2 }); g.q.push([-1, 1, 1, -1].map((s, i) => c.clone().addScaledVector(w.r, s * w.w / 2).add(new T.Vector3(0, (i < 2 ? -1 : 1) * w.h / 2, 0)))); }
    l.forEach(g => { const d = doorOf(r.id); let v; if (g.a > -.1 && g.a < .1) { v = { x: d.x - .9 * Math.sin(d.ry), z: d.z - .9 * Math.cos(d.ry), ry: d.ry, cx: 0, cz: r.spec.D / 2, h: 0 }; } else { const [b, k, far = 0, along = 0, bend = 0] = g.bed ? ['inn', 2] : SIDE[r.id], s = shop(b), a = s.ry + k * Math.PI / 2, m = (k === 2 ? s.d : s.w) / 2 + far; v = { x: s.x + Math.sin(a) * m + Math.sin(s.ry) * along, z: s.z + Math.cos(a) * m + Math.cos(s.ry) * along, ry: a + bend, cx: g.at.x, cz: g.at.z, h: 0 }; if (!g.bed) { const m = g.q.flat(); v.cx = (Math.min(...m.map(p => p.x)) + Math.max(...m.map(p => p.x))) / 2; v.cz = (Math.min(...m.map(p => p.z)) + Math.max(...m.map(p => p.z))) / 2; } }
      // the move that takes a point of the room to its place in town
      const t = v.ry - g.a, y = K.CITY.height(v.x, v.z) + v.h; g.to = new T.Matrix4().makeTranslation(v.x, y, v.z).multiply(new T.Matrix4().makeRotationY(t)).multiply(new T.Matrix4().makeTranslation(-v.cx, 0, -v.cz)); g.v = v; g.o = new T.Vector3(Math.sin(v.ry), 0, Math.cos(v.ry)); }); return l;
  };
  const street = () => { const d = doorOf(id); still.x = d.x - Math.sin(d.ry) * 4; still.z = d.z - Math.cos(d.ry) * 4; still.y = 0; return still; }; // the city lives on around the shop's own door
  const keepLight = (o, E) => { o.f = (o.f || new T.Color()).copy(E.fog.color); o.fn = E.fog.near; o.ff = E.fog.far; o.s = (o.s || new T.Color()).copy(E.sun.color); o.si = E.sun.intensity; o.h = (o.h || new T.Color()).copy(E.hemi.color); o.g = (o.g || new T.Color()).copy(E.hemi.groundColor); o.hi = E.hemi.intensity; };
  const useLight = (o, E) => { E.fog.color.copy(o.f); E.fog.near = o.fn; E.fog.far = o.ff; E.sun.color.copy(o.s); E.sun.intensity = o.si; E.hemi.color.copy(o.h); E.hemi.groundColor.copy(o.g); E.hemi.intensity = o.hi; };
  const room0 = {}, p4 = [], RECT = [0, 0, 0, 0];
  const frameOf = (g, vp) => { // the part of the picture that these windows cover, or null
    let x0 = 2, x1 = -2, y0 = 2, y1 = -2; for (const q of g.q) { for (let i = 0; i < 4; i++) { const v = p4[i] || (p4[i] = new T.Vector4()); v.set(q[i].x + X0(id), q[i].y, q[i].z + Z0, 1).applyMatrix4(vp); }
      let a0 = 2, a1 = -2, b0 = 2, b1 = -2; const see = (x, y) => { a0 = Math.min(a0, x); a1 = Math.max(a1, x); b0 = Math.min(b0, y); b1 = Math.max(b1, y); }; for (let i = 0; i < 4; i++) { const a = p4[i], b = p4[(i + 1) % 4]; if (a.w > .06) see(a.x / a.w, a.y / a.w); if ((a.w > .06) !== (b.w > .06)) { const t = (.06 - a.w) / (b.w - a.w); see((a.x + (b.x - a.x) * t) / .06, (a.y + (b.y - a.y) * t) / .06); } }
      a0 = Math.max(a0, -1); b0 = Math.max(b0, -1); a1 = Math.min(a1, 1); b1 = Math.min(b1, 1); if (a1 <= a0 || b1 <= b0) continue; x0 = Math.min(x0, a0); x1 = Math.max(x1, a1); y0 = Math.min(y0, b0); y1 = Math.max(y1, b1); }
    if (x1 <= x0) return null; RECT[0] = x0; RECT[1] = y0; RECT[2] = x1; RECT[3] = y1; return RECT;
  };
  const OV = { p: null, n: null }, outlook = () => { // draws the views. game.js calls it right before the picture of the room
    if (!on || !cur.walls || !lit.f) return; const G = K.view(), { ren, cam, sky, town } = G; if (!town) return; cam.updateMatrixWorld(); const E = K.env(), sun = E.sun, sh = sun.shadow; ren.getDrawingBufferSize(OV.sz || (OV.sz = new T.Vector2())); const q = window.ATMOS && ATMOS.on ? ATMOS.tier : 'high', scale = q === 'high' ? 1 : q === 'medium' ? .8 : .62, W = Math.max(8, Math.round(OV.sz.x * scale)), H = Math.max(8, Math.round(OV.sz.y * scale));
    const vp = (OV.vp || (OV.vp = new T.Matrix4())).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse.copy(cam.matrixWorld).invert()), cx = lx(cam.position.x), cz = lz(cam.position.z), inBed = id === 'inn' && cz < -cur.spec.D / 2; let started = false; beat++; INDOORS.seen = 0;
    if (!eye2) { eye2 = new T.PerspectiveCamera(); eye2.matrixAutoUpdate = false; }
    cur.walls.forEach((g, gi) => {
      if (g.bed && !(open && up) || (cx - g.at.x) * g.n.x + (cz - g.at.z) * g.n.z < .02) return; const r = frameOf(g, vp); if (!r) return; let [a0, b0, a1, b1] = r; const px0 = Math.max(0, Math.floor((a0 * .5 + .5) * W) - 2), py0 = Math.max(0, Math.floor((b0 * .5 + .5) * H) - 2), px1 = Math.min(W, Math.ceil((a1 * .5 + .5) * W) + 2), py1 = Math.min(H, Math.ceil((b1 * .5 + .5) * H) + 2), w = px1 - px0, h = py1 - py0; if (w < 2 || h < 2) return;
      if (!started) { // the street's own light, sky and people; the room steps aside
        started = true; if (!paneT) { paneT = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: 4 }); paneM().uniforms.t.value = paneT.texture; } if (paneT.width !== W || paneT.height !== H) paneT.setSize(W, H); pane.uniforms.px.value.set(1 / OV.sz.x, 1 / OV.sz.y);
        keepLight(room0, E); useLight(lit, E); OV.was = { rt: ren.getRenderTarget(), map: sh.map, mx: sh.matrix.clone(), size: sh.mapSize.x, nb: sh.normalBias, sp: sun.position.clone(), st: sun.target.position.clone(), c: [sh.camera.left, sh.camera.right, sh.camera.top, sh.camera.bottom, sh.camera.far], sky: sky.position.clone(), auto: ren.autoClear };
        group.visible = false; town.visible = true; sky.visible = true; if (window.ATMOS) { ATMOS.hide(true); if (ATMOS.peek) ATMOS.peek(street()); } paneT.scissorTest = true; sh.normalBias = .07; }
      const V = g.v, o = g.o, D = K.sunDir;
      // shadows of its own for every wall, drawn again a few times a second
      const sl = shadows[gi] || (shadows[gi] = { map: null, m: new T.Matrix4(), key: '' }), key = id + '|' + gi, n = G.lite ? 1024 : 2048; sh.map = sl.map; sh.mapSize.set(n, n); const fresh = sl.key !== key || !sl.map || (beat + gi * 3) % 7 === 0; sl.key = key;
      const tx = V.x + o.x * 26, tz = V.z + o.z * 26; sun.target.position.set(tx, 0, tz); sun.position.set(tx + D.x * 110, D.y * 110, tz + D.z * 110); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); Object.assign(sh.camera, { left: -34, right: 34, top: 34, bottom: -34, far: 240 }); sh.camera.updateProjectionMatrix(); sh.autoUpdate = false; sh.needsUpdate = fresh; if (!fresh) sh.matrix.copy(sl.m);
      // the eye in the street, looking only through these windows
      const c = eye2; c.near = cam.near; c.far = 5000; c.fov = cam.fov; c.aspect = cam.aspect; c.matrixWorld.copy(g.to).multiply((OV.off || (OV.off = new T.Matrix4())).makeTranslation(-X0(id), 0, -Z0)).multiply(cam.matrixWorld);
      c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.matrix.copy(c.matrixWorld); c.matrixWorldNeedsUpdate = false;
      const e = c.projectionMatrix.copy(cam.projectionMatrix).elements, f = c.far, nr = c.near; e[10] = -(f + nr) / (f - nr); e[14] = -2 * f * nr / (f - nr); { const u0 = px0 / W * 2 - 1, u1 = px1 / W * 2 - 1, v0 = py0 / H * 2 - 1, v1 = py1 / H * 2 - 1, sx = 2 / (u1 - u0), sy = 2 / (v1 - v0), ox = -(u1 + u0) / (u1 - u0), oy = -(v1 + v0) / (v1 - v0); e[0] *= sx; e[8] = e[8] * sx - ox; e[5] *= sy; e[9] = e[9] * sy - oy; }
      { // nothing in front of the wall may be seen: the near side of the view is laid along the wall itself
        const pl = OV.pl || (OV.pl = new T.Plane()), pt = OV.pt || (OV.pt = new T.Vector3()); pt.set(V.x + o.x * .32, 0, V.z + o.z * .32); pl.setFromNormalAndCoplanarPoint(o, pt).applyMatrix4(c.matrixWorldInverse); const L = OV.L || (OV.L = new T.Vector4()), Q = OV.Q || (OV.Q = new T.Vector4()); L.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); Q.set((Math.sign(L.x) + e[8]) / e[0], (Math.sign(L.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); L.multiplyScalar(2 / L.dot(Q)); e[2] = L.x; e[6] = L.y; e[10] = L.z + 1 - .003; e[14] = L.w; }
      c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); sky.position.setFromMatrixPosition(c.matrixWorld); sky.updateMatrixWorld();
      paneT.viewport.set(px0, py0, w, h); paneT.scissor.set(px0, py0, w, h); ren.setRenderTarget(paneT); ren.render(G.scene, c); INDOORS.seen += ren.info.render.calls; if (fresh) sl.m.copy(sh.matrix); sl.map = sh.map;
    });
    if (!started) return; const s = OV.was; useLight(room0, E); group.visible = true; town.visible = false; sky.visible = false; if (window.ATMOS) ATMOS.hide(false); sh.map = s.map; sh.matrix.copy(s.mx); sh.mapSize.set(s.size, s.size); sh.normalBias = s.nb; sh.autoUpdate = true; Object.assign(sh.camera, { left: s.c[0], right: s.c[1], top: s.c[2], bottom: s.c[3], far: s.c[4] }); sh.camera.updateProjectionMatrix(); sun.position.copy(s.sp); sun.target.position.copy(s.st); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); sky.position.copy(s.sky); ren.setRenderTarget(s.rt);
  };

  /* ---------- in and out ---------- */
  const init = k => { K = k; T = k.T; group = new T.Group(); group.visible = false; K.scene.add(group); bulbs = [0, 1, 2, 3].map(() => { const l = new T.PointLight(0xffffff, 0, 9, 2); group.add(l); return l; }); };
  const blobM = () => blobM.m || (blobM.m = new T.MeshBasicMaterial({ map: kit().canvas(64, 64, x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(.45, 'rgba(0,0,0,.34)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false, fog: false }));
  const blob = () => { const m = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blobM()); m.renderOrder = 1; group.add(m); return m; };
  const drop = o => { o.traverse(q => { if (q.geometry && !q.geometry.userData.keep && !q.isInstancedMesh) q.geometry.dispose(); }); o.parent && o.parent.remove(o); };
  const enter = async i => { // builds the room. game.js covers this with the loading screen
    if (on) leave(true); id = i; up = 0; spent = open = false; leafA = 0; const k = kit(), t0 = performance.now(); let r = made.get(i);
    if (!r) { if (made.size > 1) { const [a, q] = made.entries().next().value; made.delete(a); drop(q.root); q.people.forEach(c => c.g.parent && c.g.parent.remove(c.g)); } k.start(); const spec = k.ROOMS[i](), f = k.finish(); r = Object.assign(f, { spec, id: i, people: [] }); r.root.position.set(X0(i), 0, Z0); r.fresh = 1; }
    cur = r; r.walls = r.walls || walls(r); made.set(i, r); on = true; forget(); await Promise.all(r.waits); group.add(r.root); group.visible = true; r.lamps4 = [...r.lamps].sort((a, b) => b.k - a.k).slice(0, 4);
    const D = r.spec.D / 2; r.door = { x: X0(i), z: Z0 + D - .55 }; r.out = [0, D - .6, 0, 'idle']; r.spots = LOOK[i].concat([r.out]);
    const me = r.folk.find(s => s.m.name), c = keeper(i); if (r.fresh) { r.fresh = 0; r.people = r.folk.filter(s => s !== me).map(spawn); }
    folk = [...r.people]; r.people.forEach(q => group.add(q.g)); if (c) { group.add(c.g); const [x, z] = KEEPSPOT(i); Object.assign(c, { x, z, y: 0, home: me.face, face: me.face, own: me.pose, spd: 0, look: me.m.look, stayIn: 1, going: null }); c.pose(0, 0, { do: q => k.POSE[me.pose](q) }); c.g.position.set(x, 0, z); c.g.rotation.y = c.face; if (me.m.held && !c.load) { k.carry(c, me.m, c.face); c.load = 1; } c.g.visible = true; folk.unshift(c); }
    if (r.extra.meals && !r.laid) { r.laid = 1; table(); } plan();
    while (blobs.length < folk.length + 1) blobs.push(blob()); seats = (SEATS[i] || []).map(q => ({ x: X0(i) + q[0], z: Z0 + q[1], face: q[2], ox: X0(i) + q[3], oz: Z0 + q[4], table: 1 }));
    if (window.CHATTER) CHATTER.pool.forEach(b => group.add(b.s)); K.P.safe = null; INDOORS.info = { ms: Math.round(performance.now() - t0), lamps: r.lamps.length }; return { x: X0(i), z: Z0 + D - 1.25, face: Math.PI };
  };
  const leave = quiet => { if (!on) return null; spent = open = false; on = false; group.visible = false; if (window.CHATTER) { CHATTER.quiet && CHATTER.quiet(); CHATTER.pool.forEach(b => { b.s.visible = false; K.CITY.people.add(b.s); }); } const c = keeper(id); if (c) { c.g.visible = false; if (c.tag) c.tag.visible = false; c.eye = c.busy = null; } group.remove(cur.root); cur.people.forEach(q => group.remove(q.g)); folk = []; K.P.safe = null; open = false; const d = doorOf(id); return { x: d.x + Math.sin(d.ry) * .5, z: d.z + Math.cos(d.ry) * .5, face: d.ry, name: d.name }; };
  const tick = (dt, P) => {
    K.CITY.tick(dt, street()); keepLight(lit, K.env()); shine(dt, P); people(dt, P); if (window.CHATTER) CHATTER.tick(dt, P, folk.filter(c => Math.abs(c.y - P.y) < 1.6), K.CITY.night);
    if (cur.extra.brew) cur.extra.brew.forEach(b => { const u = (t * .55 + b[1] * 2.7) % 1, k = u < .82 ? Math.sin(u / .82 * 1.571) : 0; b[0].visible = k > .02; b[0].scale.set(k * 1.15, k, k * 1.15); if (u < b[3]) b[4] = 0; if (u > .82 && !b[4]) { b[4] = 1; const A = window.ATMOS, q = b[0].getWorldPosition(new T.Vector3()); if (A && A.on) A.shed(q.x, q.y + b[2], q.z, 0, 1, 0, 5, q.y, { wide: .02, wild: .35, life: .4, size: .011, col: 0x9affc0, gain: 1.2 }); } b[3] = u; }); // the brew bubbles
    // The upstairs landing starts at -5.5. Clear the player radius before rebuilding collision.
    if (spent && (!up || lz(P.z) >= -5.12)) {
      spent = open = false;
      forget();
      K.sound('door', .5);
    }
    const leaf = cur.extra.leaf; if (leaf) { leafA = lerp(leafA, open ? 1.72 : 0, Math.min(1, dt * 2.6)); leaf.rotation.y = leafA; }
    [...folk, P].forEach((c, i) => { const b = blobs[i]; if (!b) return; const s = c === P ? .95 : c.small ? .62 : .95; b.visible = c === P ? true : c.g.visible && !/^sit/.test(c.own || ''); b.position.set(c.x, (c === P ? P.y : c.y) + .021, c.z); b.scale.set(s, 1, s); }); for (let i = folk.length + 1; i < blobs.length; i++) blobs[i].visible = false;
  };
  // companions come in with you and wait beside the door
  const pal = (c, i, dt) => { const s = [[1.15, 1.15], [-1.15, 1.15], [1.6, 2.0]][i] || [0, 1.5]; c.x = X0(id) + s[0]; c.z = cur.door.z + .55 - s[1]; if (!c.inX || c.inX !== id) { push(c, .3, 0); c.inX = id; c.px = c.x; c.pz = c.z; } c.x = c.px; c.z = c.pz; const a = Math.atan2(K.P.x - c.x, K.P.z - c.z); c.face += turn(a, c.face) * Math.min(1, dt * 3); c.spd = 0; c.y = 0; c.g.position.set(c.x, 0, c.z); c.g.rotation.y = c.face; c.pose(0, dt, { look: 0 }); };
  const bedAt = () => id === 'inn' ? { x: X0('inn') + cur.spec.GX - 1.38, z: Z0 + cur.spec.GZ - .62 } : null;
  // what E does here: ['exit'], ['bed'], ['room door'], or a person
  const near = P => {
    const d = Math.hypot(P.x - cur.door.x, P.z - cur.door.z); if (d < .95 && !up) return ['exit']; const b = bedAt(); if (b && up && open && Math.abs(P.x - b.x) < 1.25 && Math.abs(P.z - b.z) < 1.7) return ['bed']; if (b && up && !open && Math.hypot(P.x - X0('inn') - cur.spec.GX, P.z - Z0 + 5.1) < 1.1) return ['locked'];
    if (seat(P) && !P.sit) return ['bench'];
    let m = null, e = 9; const look = K.look2(); for (const c of folk) { if (!c.g.visible || Math.abs(c.y - P.y) > 1.5) continue; const q = Math.hypot(c.x - P.x, c.z - P.z) - (c.npc ? .8 : 0), v = q + Math.abs(turn(Math.atan2(c.x - P.x, c.z - P.z), look)) * .5; /* whoever you look at comes first */ if (q < (c.npc ? 1.75 : 1.4) && v < e) { e = v; m = c; } } return m ? [m.npc ? 'town' : 'passer', m] : null;
  };
  const doorNear = P => { for (const i of ORDER) { const q = doorOf(i); if (Math.hypot(P.x - q.x, P.z - q.z) < 1.5) return q; } return null; };
  const seat = P => { let b = null, m = .62; for (const s of seats) { const d = Math.min(Math.hypot(s.x - P.x, s.z - P.z), Math.hypot(s.ox - P.x, s.oz - P.z)); if (d < m && !up) { m = d; b = s; } } return b; };
  return { init, enter, leave, tick, outlook, seen: 0, pal, near, doorNear, doorOf, seat, height, collide, camDist, sunAt, sunDir, bedAt, KEEPSPOT, get on() { return on; }, get id() { return id; }, get folk() { return folk; }, get cur() { return cur; }, get open() { return open; }, get upstairs() { return !!up; }, set upstairs(v) { up = v ? 1 : 0; }, finishRest() { if (on && id === "inn" && open) spent = true; }, giveRoom() { spent = false; open = true; forget(); K.sound('door', .5); }, wallAt: (x, z, l = 0) => wallAt(x, z, l), floor, flow };
})();
