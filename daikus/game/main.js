import * as T from './three.min.js';
import {SKY_V,SKY_F,WAT_V,WAT_F,ICE_V,ICE_F,CUBE_V,CUBE_F} from './shaders.js';
const $=q=>document.querySelector(q),cl=(x,a=0,b=1)=>x<a?a:x>b?b:x,sm=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t,damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt)),R=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),PI=Math.PI;
const SUN=new T.Vector3(-.34,.40,-.86).normalize();

/* ---------- сцена ---------- */
const cv=$('#c');let gl;
try{gl=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'})}catch{$('#load').textContent='Браузер не тянет 3D. Открой в Chrome или Safari';throw 0}
gl.toneMapping=T.NeutralToneMapping;gl.toneMappingExposure=1.02;
const sc=new T.Scene(),cam=new T.PerspectiveCamera(62,1,.15,900);
let W,H,scale=1,portrait;
function fit(){W=innerWidth;H=innerHeight;portrait=H>W;const want=Math.min(devicePixelRatio||1,2),cap=Math.sqrt(1.6e6/(W*H));gl.setPixelRatio(Math.max(.6,Math.min(want,cap)*scale));gl.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix()}
addEventListener('resize',fit);

/* ---------- текстура шума: r облака, g ячейки, ba наклон ---------- */
function noiseTex(N=256){
 const rnd=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(77),h=new Float32Array(N*N),cell=new Float32Array(N*N);
 for(let o=0,f=4,a=1;o<6;o++,f*=2,a*=.52){const g=Float32Array.from({length:f*f},()=>rnd()*2-1);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N*f,v=y/N*f,i=u|0,j=v|0;let p=u-i,q=v-j;p=p*p*(3-2*p);q=q*q*(3-2*q);const i1=(i+1)%f,j1=(j+1)%f;h[y*N+x]+=a*mix(mix(g[j*f+i],g[j*f+i1],p),mix(g[j1*f+i],g[j1*f+i1],p),q)}}
 const C=12,pt=Array.from({length:C*C},()=>[rnd(),rnd()]);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N*C,v=y/N*C,i=u|0,j=v|0;let a=9,b=9;for(let dj=-1;dj<2;dj++)for(let di=-1;di<2;di++){const q=pt[((j+dj+C)%C)*C+(i+di+C)%C],d=Math.hypot(i+di+q[0]-u,j+dj+q[1]-v);if(d<a){b=a;a=d}else if(d<b)b=d}cell[y*N+x]=1-cl((b-a)*1.7)}
 const d=new Uint8Array(N*N*4),at=(x,y)=>h[((y+N)%N)*N+(x+N)%N];for(let y=0;y<N;y++)for(let x=0;x<N;x++){const k=(y*N+x)*4;d[k]=cl(at(x,y)*.36+.5)*255;d[k+1]=cl(cell[y*N+x]*.62+(at(x*2%N,y*2%N)*.36+.5)*.38)*255;d[k+2]=cl((at(x+1,y)-at(x-1,y))*2.1+.5)*255;d[k+3]=cl((at(x,y+1)-at(x,y-1))*2.1+.5)*255}
 const t=new T.DataTexture(d,N,N);t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t}
const U={uTex:{value:noiseTex()},uTime:{value:0}};
const shader=(v,f,u={},o={})=>new T.ShaderMaterial({vertexShader:v,fragmentShader:f,uniforms:{...U,...u},...o});
const sky=new T.Mesh(new T.SphereGeometry(1,32,24),shader(SKY_V,SKY_F,{uEnv:{value:1}},{side:T.BackSide,depthWrite:false}));sky.frustumCulled=false;sky.renderOrder=-5;
{const s=new T.Scene();s.add(sky);const p=new T.PMREMGenerator(gl);sc.environment=p.fromScene(s,0,.1,10).texture;sc.environmentIntensity=.85;p.dispose();sky.material.uniforms.uEnv.value=0;sc.add(sky)}
const sunL=new T.DirectionalLight('#ffd2a0',2.6);sunL.position.copy(SUN);const key=new T.DirectionalLight('#fff0e0',2.1);key.position.set(-.62,.62,.58);sc.add(sunL,key);
sc.fog=new T.FogExp2('#eea888',.0042);

/* ---------- волна ---------- */
const F=1.8,S=16,TM=3.8,NR=200;
function sect(u,a){let x=0,y=0;for(let i=0;i<10;i++){const th=a*TM*Math.pow((i+.5)*.1*u/S,1.4);x+=Math.cos(th);y+=Math.sin(th)}return[x*u*.1,y*u*.1,a*TM*Math.pow(u/S,1.4)]}
const LIP=[];for(let i=0;i<=130;i++){let m=99;for(let u=S*.55;u<=S;u+=.4)m=Math.min(m,sect(u,i/100)[0]);LIP.push(m+F)}
const lipX=a=>LIP[Math.round(cl(a,0,1.3)*100)];
let seg=[],calm=0,END=1e9,D=0;
const amp=(d,side)=>{let a=0;for(const s of seg)if(s.side===side||s.side===0){const v=sm(s.s-34,s.s,d)*(1-sm(s.e,s.e+30,d))*(s.h||1);a=Math.max(a,v)}if(a>.02)a*=1+.045*Math.sin(d*.045+side)+.03*Math.sin(d*.11);return a*(1-calm)*(1-sm(END-75,END-25,d))};
const cx=d=>7*Math.sin(d*.0125)+3.5*Math.sin(d*.027+1.3)-3.5*Math.sin(1.3),swell=d=>.34*Math.sin(d*.085)*(1-sm(END-40,END-6,d));
const surf=(q,d)=>{const sg=q<0?-1:1,a=amp(d,sg),u=Math.abs(q)-F;let s=[Math.abs(q),0,0];if(u>0){s=sect(u,a);s[0]+=F}const sand=cl((d-END)*.07,-1,1.4);return{x:s[0]*sg,y:Math.max(s[1]+swell(d),sand),th:s[2]*sg,a}};
const rz=new Float32Array(NR);for(let i=0;i<NR;i++){const t=i/(NR-1);rz[i]=12-(40*t+330*t*t*t)}
const rowD=new Float32Array(NR*2*4),rowT=new T.DataTexture(rowD,NR,2,T.RGBAFormat,T.FloatType);
function sheet(cols){const n=cols.length,p=new Float32Array(NR*n*3),ix=[];for(let r=0;r<NR;r++)for(let c=0;c<n;c++){const k=(r*n+c)*3;p[k]=cols[c];p[k+1]=r;p[k+2]=rz[r];if(r&&c){const a=(r-1)*n+c-1;ix.push(a,a+1,a+n,a+1,a+n+1,a+n)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setIndex(ix);return g}
const colsW=[];for(let i=-64;i<=64;i++){const u=i/64;colsW.push(Math.sign(u)*(F*Math.min(1,Math.abs(u)*8)+S*Math.max(0,(Math.abs(u)-.125)/.875)))}
const WU={uRow:{value:rowT},uD:{value:0},uRider:{value:new T.Vector4()},uShore:{value:-999}};
const wmat=far=>shader(WAT_V,WAT_F,{...WU,uFar:{value:far}},{side:T.DoubleSide});
const water=new T.Mesh(sheet(colsW),wmat(0)),far=new T.Group();
for(const s of[-1,1])far.add(new T.Mesh(sheet([1.5,4,8,14,17,24,40,80,160,420].map(v=>v*s)),wmat(1)));
far.children.forEach(m=>{m.frustumCulled=false;m.renderOrder=-2;m.material.depthWrite=false});water.frustumCulled=false;water.renderOrder=-1;sc.add(water,far);
const trail=[];
function rows(){for(let i=0;i<NR;i++){const d=D-rz[i],k=i*4,j=(NR+i)*4,aL=amp(d,-1),aR=amp(d,1);rowD[k]=aL;rowD[k+1]=aR;rowD[k+2]=cx(d);rowD[k+3]=swell(d);let q=0,ag=-1;if(d<D+.9){let t=trail.length-1;while(t>0&&trail[t][0]>d)t--;if(t>=0){const A=trail[t],B=trail[t+1]||A,f=B[0]>A[0]?cl((d-A[0])/(B[0]-A[0])):0;q=mix(A[1],B[1],f);ag=Math.max(0,D-d)}}rowD[j]=q;rowD[j+1]=ag;rowD[j+2]=lipX(aL);rowD[j+3]=lipX(aR)}rowT.needsUpdate=true}

/* ---------- кирпичики моделей ---------- */
const V3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
function rbox(w,h,d,r,n=4){const g=new T.BoxGeometry(w,h,d,n,n,n),p=g.attributes.position,N=g.attributes.normal,v=V3(),c=V3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const s=[w,h,d].map((l,k)=>{const x=v.getComponent(k)/(l/2),b=l/2-r;return x*l/2>b?b:x*l/2<-b?-b:x*l/2});
  // углы сетки стягиваем к скруглению
  v.set(...[w,h,d].map((l,k)=>{const x=v.getComponent(k)/(l/2);return Math.sign(x)*(Math.abs(x)>.999?l/2:Math.abs(x)*(l/2-r*.3))}));c.set(...[w,h,d].map((l,k)=>cl(v.getComponent(k),-(l/2-r),l/2-r)));v.sub(c);if(v.lengthSq()<1e-9)v.set(...s).normalize();v.normalize();N.setXYZ(i,v.x,v.y,v.z);v.multiplyScalar(r).add(c);p.setXYZ(i,v.x,v.y,v.z)}return g}
function merge(list){const P=[],N=[],C=[],I=[];let o=0;for(const[g,col,m]of list){const h=g.clone();if(m)h.applyMatrix4(m);const p=h.attributes.position,n=h.attributes.normal,c=new T.Color(col);for(let i=0;i<p.count;i++){P.push(p.getX(i),p.getY(i),p.getZ(i));N.push(n.getX(i),n.getY(i),n.getZ(i));C.push(c.r,c.g,c.b)}const ix=h.index?h.index.array:[...Array(p.count).keys()];for(const i of ix)I.push(i+o);o+=p.count}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.setIndex(I);return g}
const M4=(x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx)=>new T.Matrix4().compose(V3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),V3(sx,sy,sz));
const vmat=(r=.4,o={})=>new T.MeshPhysicalMaterial({vertexColors:true,roughness:r,...o});
const WINE='#4B0A22',GUM='#FF7A86',MILK='#FFF1DC',GOLD='#E8A33A';

/* ---------- эскимо ---------- */
const rider=new T.Group(),body=new T.Group(),SC=.78;sc.add(rider);rider.add(body);body.scale.setScalar(SC);
const bites=Array.from({length:6},()=>new T.Vector4());
const IU={uCam:{value:V3()},uMVP:{value:new T.Matrix4()},uNM:{value:new T.Matrix3()},uH:{value:3.5},uA:{value:.95},uT:{value:.45},uC:{value:9},uMelt:{value:0},uShade:{value:0},uHot:{value:0},uFoot:{value:1},uPx:{value:.002},uB:{value:bites},uFt:{value:[V3(-.2,-.86,.62),V3(.2,-.86,-.6)]}};
const iceM=new T.Mesh(new T.BoxGeometry(2.7,5.6,2.0).translate(0,1.75,0),shader(ICE_V,ICE_F,IU,{side:T.BackSide,alphaToCoverage:true}));iceM.frustumCulled=false;body.add(iceM);
const board=new T.Group();rider.add(board);
{const sh=new T.Shape(),w=.5,L=1.95;sh.moveTo(-w,-L+w);sh.absarc(0,-L+w,w,PI,0,false);sh.lineTo(w,L-w);sh.absarc(0,L-w,w,0,PI,false);
 const g=new T.ExtrudeGeometry(sh,{depth:.10,bevelEnabled:true,bevelSize:.035,bevelThickness:.035,bevelSegments:3,curveSegments:24,steps:1});g.rotateX(-PI/2);g.translate(0,-.08,0);const p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++){const z=p.getZ(i);uv.setXY(i,p.getX(i)/1.07+.5,.5-z/3.97);p.setY(i,p.getY(i)+.030*Math.pow(Math.max(0,-z-.6),2.4)+.01*Math.pow(Math.max(0,z-1),2))}g.computeVertexNormals();
 const c=document.createElement('canvas');c.width=256;c.height=950;const x=c.getContext('2d'),tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=8;const im=new Image();im.src='stick.jpg';
 const draw=()=>{x.save();x.drawImage(im,0,1000,192,330,0,0,256,480);x.translate(0,950);x.scale(1,-1);x.drawImage(im,0,1000,192,330,0,0,256,480);x.restore();x.fillStyle='#4a1d10';x.textAlign='center';x.globalAlpha=.92;[['А ТЕПЕРЬ',33],['ПРОЧИТАЙ',31],['СОСТАВ',41]].forEach(([t,s],i)=>{x.font=`900 ${s}px Rubik`;x.fillText(t,128,740+i*46)});x.globalAlpha=1;tx.needsUpdate=true};
 im.decode().then(()=>document.fonts.load('900 40px Rubik','ПР')).then(draw).catch(draw);
 board.add(new T.Mesh(g,new T.MeshPhysicalMaterial({map:tx,roughness:.45,clearcoat:.35,clearcoatRoughness:.3})))}

/* ---------- льдинки ---------- */
const ICEN=90,cubes=new T.InstancedMesh(rbox(1,1,1,.13,5),shader(CUBE_V,CUBE_F,{},{transparent:true}),ICEN);cubes.frustumCulled=false;cubes.instanceMatrix.setUsage(T.DynamicDrawUsage);sc.add(cubes);
/* ---------- рты с обёртки ---------- */
const jawGeo=up=>{const L=[[new T.TorusGeometry(1.25,.40,14,30,PI),GUM,M4(0,0,0,PI/2)],[new T.SphereGeometry(1.25,20,12,0,PI*2,0,PI/2),'#2a0412',M4(0,up?-.05:-.1,.1,0,0,0,1,up?.30:.12,1)]];
 const n=7,tg=rbox(.40,.62,.30,.13,4);for(let i=0;i<n;i++){const a=PI*(i+.5)/n;L.push([tg,up&&i===2?GOLD:MILK,M4(Math.cos(a)*1.32,up?-.40:.42,Math.sin(a)*1.32,0,PI/2-a,0)])}if(!up)L.push([new T.SphereGeometry(.62,16,10),'#ff5a78',M4(0,.10,.35,0,0,0,1,.32,1.25)]);
 const g=merge(L);if(up)g.applyMatrix4(M4(0,0,0,0,0,0,1,1,1));return g};
const mouthMat=vmat(.28,{clearcoat:.7,clearcoatRoughness:.2,side:T.DoubleSide}),JU=jawGeo(1),JD=jawGeo(0);
const mouths=Array.from({length:5},()=>{const g=new T.Group(),u=new T.Group(),a=new T.Mesh(JU,mouthMat),b=new T.Mesh(JD,mouthMat);a.position.z=.0;u.add(a);u.position.y=.62;g.add(u,b);g.userData.u=u;g.scale.setScalar(1.5);g.visible=false;sc.add(g);return g});
/* ---------- чайки ---------- */
const gBody=merge([[new T.SphereGeometry(.42,16,12),'#fffaf2',M4(0,0,0,0,0,0,.8,.75,1.75)],[new T.SphereGeometry(.27,14,10),'#fffaf2',M4(0,.24,-.78)],[new T.ConeGeometry(.10,.42,8),GOLD,M4(0,.18,-1.16,-PI/2-.12)],[new T.SphereGeometry(.045,8,6),'#1a0a0a',M4(.19,.32,-.93)],[new T.SphereGeometry(.045,8,6),'#1a0a0a',M4(-.19,.32,-.93)],[new T.ConeGeometry(.36,.8,6),'#d9dde0',M4(0,.03,.95,PI/2,0,0,1,1,.3)]]);
const wing=s=>{const g=new T.BufferGeometry(),v=[0,0,-.38,0,0,.36,1.0,.02,-.52,1.0,.02,.22,2.1,0,-.22,2.05,0,.16];g.setAttribute('position',new T.Float32BufferAttribute(v.map((x,i)=>i%3?x:x*s),3));const c=[];['#fffaf2','#e8eaec','#eef0f1','#c9d0d6','#3a3440','#3a3440'].forEach(h=>{const k=new T.Color(h);c.push(k.r,k.g,k.b)});g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex([0,1,2,1,3,2,2,3,4,3,5,4]);g.computeVertexNormals();return g};
const gm=vmat(.8,{side:T.DoubleSide,emissive:'#c9aea4',emissiveIntensity:.42}),WL=wing(-1),WR=wing(1);
const gulls=Array.from({length:4},(_,i)=>{const g=new T.Group(),b=new T.Mesh(gBody,gm),l=new T.Mesh(WL,gm),r=new T.Mesh(WR,gm);l.position.set(-.2,.12,-.1);r.position.set(.2,.12,-.1);const loot=new T.Mesh(rbox(.42,.5,.34,.1,3),new T.MeshPhysicalMaterial({color:'#4a1a0c',roughness:.3,clearcoat:.6}));loot.position.set(0,.02,-1.4);loot.visible=false;g.add(b,l,r,loot);g.userData={l,r,loot,ph:R(6),amb:i>0};sc.add(g);return g});
/* ---------- трамплин ---------- */
const kick=Array.from({length:3},()=>{const g=new T.Group(),sh=new T.Shape();sh.moveTo(0,0);sh.lineTo(3.6,0);sh.lineTo(3.6,1.25);sh.quadraticCurveTo(1.8,.2,0,0);const e=new T.ExtrudeGeometry(sh,{depth:2.9,bevelEnabled:true,bevelSize:.06,bevelThickness:.06,bevelSegments:2,curveSegments:14});e.rotateY(PI/2);e.translate(-1.45,-.12,1.8);const m=new T.Mesh(e,new T.MeshPhysicalMaterial({color:GUM,roughness:.35,clearcoat:.6}));g.add(m);for(let i=0;i<3;i++){const s=new T.Mesh(rbox(1.5-.3*i,.06,.26,.03,2),new T.MeshStandardMaterial({color:MILK}));s.position.set(0,.16+.22*i*i*.9+.05,.7-i*.95);s.rotation.x=.1+.2*i;g.add(s)}g.visible=false;sc.add(g);return g});

/* ---------- берег и холодильник ---------- */
const beach=new T.Group();sc.add(beach);let door,cold,shelf;const DF=15;
{const g=new T.PlaneGeometry(500,150,60,60);g.rotateX(-PI/2);g.translate(0,0,-65);const p=g.attributes.position;for(let i=0;i<p.count;i++){const z=p.getZ(i),x=p.getX(i);p.setY(i,cl(-z*.07,-1,1.4)+(z<-26?Math.min(5,(-z-26)*.12)*(.6+.4*Math.sin(x*.09)):0))}g.computeVertexNormals();
 const n=U.uTex.value,m=new T.MeshStandardMaterial({color:'#f1cfa0',roughness:.95});m.onBeforeCompile=s=>{s.uniforms.uTex={value:n};s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vQ;').replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=position;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vQ;uniform sampler2D uTex;').replace('#include <color_fragment>','diffuseColor.rgb*=.80+.28*texture2D(uTex,vQ.xz*.05).r+.16*texture2D(uTex,vQ.xz*.7).r;diffuseColor.rgb*=mix(vec3(.50,.42,.40),vec3(1.),smoothstep(-1.,-7.,vQ.z+texture2D(uTex,vQ.xz*.03).r*4.));')};beach.add(new T.Mesh(g,m));
 // пальмы
 const c=document.createElement('canvas');c.width=128;c.height=512;const x=c.getContext('2d');x.strokeStyle='#2f5a35';x.lineCap='round';for(let i=0;i<46;i++){const y=30+i*10,l=58*Math.sin(PI*Math.min(1,(i+4)/50))**.7;for(const s of[-1,1]){x.lineWidth=7;x.strokeStyle=i%3?'#2c5a37':'#4d7d3f';x.beginPath();x.moveTo(64,y);x.quadraticCurveTo(64+s*l*.6,y-6,64+s*l,y-30);x.stroke()}}x.strokeStyle='#7d8b45';x.lineWidth=6;x.beginPath();x.moveTo(64,0);x.lineTo(64,512);x.stroke();const lt=new T.CanvasTexture(c);lt.colorSpace=T.SRGBColorSpace;
 const lg=new T.PlaneGeometry(1.9,5.6,2,8);lg.translate(0,2.8,0);const q=lg.attributes.position;for(let i=0;i<q.count;i++){const l=q.getY(i)/5.6,w=q.getX(i);q.setXYZ(i,w,Math.sin(l*1.5)*1.5-l*l*3.2-Math.abs(w)*.35,l*5)}lg.computeVertexNormals();
 const curve=new T.CatmullRomCurve3([V3(0,-1,0),V3(.6,3,0),V3(1.6,6.4,0),V3(3,9.4,0)]),tg=new T.TubeGeometry(curve,14,.26,8);const N=16,ti=new T.InstancedMesh(tg,new T.MeshStandardMaterial({color:'#8a6048',roughness:.9}),N),li=new T.InstancedMesh(lg,new T.MeshStandardMaterial({map:lt,alphaTest:.4,side:T.DoubleSide,roughness:.7}),N*9);
 for(let i=0;i<N;i++){const s=i%2?1:-1,X=s*(9+i*3.2+R(3)),Z=-17-R(20)-i*.8,m=M4(X,1.1,Z,0,s>0?PI+R(-.7,.7):R(-.7,.7),0,R(.85,1.25));ti.setMatrixAt(i,m);for(let k=0;k<9;k++)li.setMatrixAt(i*9+k,m.clone().multiply(M4(3,9.4,0,R(-.15,.25),k/9*PI*2+R(.3),0)))}ti.frustumCulled=li.frustumCulled=false;beach.add(ti,li);
 // холодильник-рот
 const fr=new T.Group();fr.position.set(0,1.0,-DF-.6);fr.scale.setScalar(.84);beach.add(fr);
 const rr=(s,w,h,r,y)=>{s.moveTo(-w/2+r,y);s.lineTo(w/2-r,y);s.quadraticCurveTo(w/2,y,w/2,y+r);s.lineTo(w/2,y+h-r);s.quadraticCurveTo(w/2,y+h,w/2-r,y+h);s.lineTo(-w/2+r,y+h);s.quadraticCurveTo(-w/2,y+h,-w/2,y+h-r);s.lineTo(-w/2,y+r);s.quadraticCurveTo(-w/2,y,-w/2+r,y);return s};
 const sh=rr(new T.Shape(),5.4,8.9,.7,-.25);sh.holes.push(rr(new T.Path(),4.1,5.5,.5,.1));const wine=new T.MeshPhysicalMaterial({color:WINE,roughness:.28,clearcoat:.9,clearcoatRoughness:.12});
 const box=new T.Mesh(new T.ExtrudeGeometry(sh,{depth:2.6,bevelEnabled:true,bevelSize:.14,bevelThickness:.14,bevelSegments:4,curveSegments:10}),wine);box.position.z=-2.2;fr.add(box);
 const inn=new T.Mesh(new T.BoxGeometry(4.3,5.8,2.6),new T.MeshStandardMaterial({color:'#dff6fa',emissive:'#bfeef8',emissiveIntensity:.55,side:T.BackSide}));inn.position.set(0,2.8,-.95);fr.add(inn);
 const lips=[],tt=rbox(.52,.78,.34,.17,4);for(let i=0;i<7;i++){lips.push([tt,i===4?GOLD:MILK,M4(-1.74+i*.58,5.28,.55,0,0,0,1,i%2?1:1.1,1)]);lips.push([tt,MILK,M4(-1.74+i*.58,.16,.55,0,0,0,1,.62,1)])}lips.push([rbox(4.7,.5,.62,.24,6),GUM,M4(0,5.75,.42)],[rbox(4.7,.42,.62,.2,6),GUM,M4(0,-.16,.42)]);fr.add(new T.Mesh(merge(lips),vmat(.25,{clearcoat:.7})));
 const L=new T.TextureLoader(),wt=L.load('word.png');wt.colorSpace=T.SRGBColorSpace;wt.anisotropy=4;const wp=new T.Mesh(new T.PlaneGeometry(2.3,2.5),new T.MeshBasicMaterial({map:wt,transparent:true}));wp.position.set(0,7.28,.57);fr.add(wp);
 door=new T.Group();door.position.set(2.75,0,.35);const dm=new T.Mesh(rbox(4.9,6.2,.42,.2,6),wine);dm.position.set(2.45,2.9,0);const di=new T.Mesh(rbox(4.2,5.5,.2,.1,4),new T.MeshStandardMaterial({color:'#e9f8fa',emissive:'#bfeef8',emissiveIntensity:.25}));di.position.set(2.45,2.9,.2);door.add(dm,di);door.rotation.y=-.35;fr.add(door);
 const pt=L.load('pack.jpg');pt.colorSpace=T.SRGBColorSpace;const pm=new T.MeshPhysicalMaterial({map:pt,roughness:.35,clearcoat:.4}),pg=new T.PlaneGeometry(.92,1.8);for(let r=0;r<2;r++)for(let i=0;i<4;i++){const a=new T.Mesh(pg,pm);a.position.set(1.0+i*.98,1.4+r*2.5,.42);a.rotation.z=R(-.05,.05);door.add(a)}for(let r=0;r<2;r++){const s=new T.Mesh(rbox(4,.12,.5,.05,2),new T.MeshStandardMaterial({color:'#bfe3ea'}));s.position.set(2.45,.42+r*2.5,.42);door.add(s)}
 cold=new T.PointLight('#c8f6ff',26,14,1.8);cold.position.set(0,3.6,1.4);fr.add(cold)}

/* ---------- частицы ---------- */
const PN=700,pp=new Float32Array(PN*3),pc=new Float32Array(PN*4),ps=new Float32Array(PN),pv=[],pg=new T.BufferGeometry();let pi=0;
pg.setAttribute('position',new T.BufferAttribute(pp,3));pg.setAttribute('col',new T.BufferAttribute(pc,4));pg.setAttribute('siz',new T.BufferAttribute(ps,1));for(let i=0;i<PN;i++)pv.push({t:0});
const pts=new T.Points(pg,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uP:{value:900}},vertexShader:`attribute vec4 col;attribute float siz;varying vec4 vC;uniform float uP;void main(){vC=col;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(siz*uP/-p.z,uP*.034);vC.a*=smoothstep(1.2,3.5,-p.z);gl_Position=projectionMatrix*p;}`,fragmentShader:`varying vec4 vC;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;float h=smoothstep(.6,.0,length(p-vec2(-.3,-.35)));gl_FragColor=vec4(vC.rgb*(.88+.25*h),vC.a*smoothstep(1.,.35,r));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));pts.frustumCulled=false;sc.add(pts);
const col=h=>{const c=new T.Color(h);return[c.r,c.g,c.b]},cW=col('#f4fffd'),cChoc=col('#4a1c0d'),cCream=col('#fff0da'),cIce=col('#c9f6ff'),cCar=col('#d9791c'),cTeal=col('#8fe6dc');
function spark(x,y,z,vx,vy,vz,s,life,c,a=1,g=14){const p=pv[pi],k=pi;pi=(pi+1)%PN;p.t=p.l=life;p.v=[vx,vy,vz];p.g=g;p.a=a;pp[k*3]=x;pp[k*3+1]=y;pp[k*3+2]=z;ps[k]=s;pc.set(c,k*4)}
function burst(n,p,c,v=6,s=.16,l=.8){for(let i=0;i<n;i++)spark(p.x+R(-.5,.5),p.y+R(-.4,.6),p.z+R(-.4,.4),R(-v,v),R(0,v*1.3),R(-v,v*.6),R(s*.5,s*1.4),R(l*.5,l),c)}
function parts(dt,adv){for(let i=0;i<PN;i++){const p=pv[i];if(p.t<=0){pc[i*4+3]=0;continue}p.t-=dt;p.v[1]-=p.g*dt;pp[i*3]+=p.v[0]*dt;pp[i*3+1]+=p.v[1]*dt;pp[i*3+2]+=p.v[2]*dt+adv;pc[i*4+3]=p.a*cl(p.t/p.l*2)}for(const k in pg.attributes)pg.attributes[k].needsUpdate=true}

/* ---------- звук: всё синтезом, музыки нет ---------- */
let ac,out,sea,seaF,muted=false;try{muted=localStorage.dkMute==='1'}catch{}
function audio(){if(ac){ac.resume();return}try{ac=new(window.AudioContext||webkitAudioContext)();out=ac.createGain();out.gain.value=muted?0:.8;const cp=ac.createDynamicsCompressor();out.connect(cp).connect(ac.destination);
 const b=ac.createBuffer(1,ac.sampleRate*4,ac.sampleRate),d=b.getChannelData(0);let l=0;for(let i=0;i<d.length;i++){l=l*.97+(Math.random()*2-1)*.03;d[i]=l*6}for(let i=0;i<4000;i++)d[i]=mix(d[d.length-4000+i],d[i],i/4000);const s=ac.createBufferSource();s.buffer=b;s.loop=true;seaF=ac.createBiquadFilter();seaF.type='lowpass';seaF.frequency.value=900;sea=ac.createGain();sea.gain.value=0;s.connect(seaF).connect(sea).connect(out);s.start()}catch{ac=null}}
const tone=(f,f2,d,v=.2,ty='sine',at=0)=>{if(!ac)return;const t=ac.currentTime+at,o=ac.createOscillator(),g=ac.createGain();o.type=ty;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.008);g.gain.exponentialRampToValueAtTime(.0008,t+d);o.connect(g).connect(out);o.start(t);o.stop(t+d+.02)};
const hiss=(f,d,v=.3,q=.8,at=0)=>{if(!ac)return;const t=ac.currentTime+at,b=ac.createBuffer(1,ac.sampleRate*d,ac.sampleRate),x=b.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=(Math.random()*2-1)*Math.pow(1-i/x.length,2.5);const s=ac.createBufferSource(),k=ac.createBiquadFilter(),g=ac.createGain();s.buffer=b;k.type='bandpass';k.frequency.value=f;k.Q.value=q;g.gain.value=v;s.connect(k).connect(g).connect(out);s.start(t)};
let combo=0;const NOTE=[0,2,4,7,9,12,14,16];
const snd={ice(){const n=NOTE[Math.min(7,combo)];tone(1150*2**(n/12),1190*2**(n/12),.28,.13);tone(2900*2**(n/12),2950*2**(n/12),.12,.05)},big(){[0,4,7,12].forEach((n,i)=>tone(880*2**(n/12),890*2**(n/12),.35,.12,'sine',i*.05));hiss(5200,.3,.12)},crunch(){for(let i=0;i<7;i++)hiss(R(900,3800),R(.03,.07),i?.5:1,.8,i*.028);tone(150,60,.16,.4)},gull(){for(let i=0;i<3;i++)tone(1500,900,.17,.07,'sawtooth',i*.19)},splash(){hiss(1500,.5,.45,.4)},jump(){tone(260,720,.28,.16,'triangle');hiss(2500,.3,.2)},win(){[0,4,7,12,16].forEach((n,i)=>tone(523*2**(n/12),523*2**(n/12),.6,.14,'triangle',i*.09))},lose(){[7,4,0,-5].forEach((n,i)=>tone(392*2**(n/12),380*2**(n/12),.4,.14,'triangle',i*.14))},door(){tone(110,55,.3,.5);hiss(400,.2,.5)}};
const mb=$('#mute');function mute(v){muted=v;try{localStorage.dkMute=v?1:0}catch{}if(out)out.gain.value=v?0:.8;mb.querySelector('.w').style.display=v?'none':'';mb.querySelector('.x').style.display=v?'':'none';mb.setAttribute('aria-label',v?'Включить звук':'Выключить звук')}mute(muted);mb.onclick=()=>mute(!muted);

/* ---------- трасса ---------- */
let items=[],G;
function build(){seg=[];items=[];calm=0;END=1330;let e=0,side=1;const first={side:1,s:-200,e:128};seg.push(first);let s=first,i=0;
 const ice=(d,q,h=0,big=0)=>items.push({k:'i',d,q,h,big,r:R(6)});
 const snake=(a,b,sd)=>{const c=R(3.9,5.2),w=R(1,1.6),ph=R(6);for(let d=a;d<b;d+=9)ice(d,sd*(c+w*Math.sin(d*.06+ph)))};
 snake(55,130,1);
 while(s.e<930){i++;const gap=R(56,66)+i*1.6,len=Math.max(62,112-i*8),ns=s.e+gap,n={side:-s.side,s:ns,e:ns+len,h:R(.98,1.06)};seg.push(n);
  // переезд через солнце: льдинки показывают дорогу
  const m=s.e+gap*.5;if(i%2===0){items.push({k:'k',d:m-6,q:0});for(let j=0;j<4;j++)ice(m+3+j*6,0,1.5+3.2*Math.sin((j+.7)/4.4*PI))}else for(let j=0;j<4;j++)ice(m-12+j*8,s.side*(2.4-j*1.6));
  snake(ns+10,n.e,n.side);
  // большие льдинки лежат на солнце, рты сидят в тени
  if(i>0)ice(ns+len*.55,-n.side*R(3.2,5),0,1);
  if(i>1){const c=i>4?2:1;for(let j=0;j<c;j++)items.push({k:'m',d:ns+len*(c>1?.28+.5*j:.5),q:n.side*R(3.6,5.6),mv:i>3?R(.6,1.2):0,t:0})}
  s=n}
 const t0=s.e+44;seg.push({side:0,s:t0,e:END-150,h:1.08});for(let d=t0+16,j=0;d<END-160;d+=26,j++){const sd=j%2?1:-1;items.push({k:'m',d,q:sd*3.1,mv:0,t:0});ice(d,-sd*3.2);ice(d+9,-sd*3.4);ice(d+18,-sd*1.2)}
 for(let j=0;j<6;j++)ice(END-128+j*11,0);
 items=items.filter(o=>o.k!=='i'||!items.some(m=>m.k!=='i'&&Math.abs(m.d-o.d)<6&&Math.abs(m.q-o.q)<2.4&&!o.h));items.sort((a,b)=>a.d-b.d)}
const BITE=[[.86,.86,.15,.70],[-.98,.60,.1,.60],[1.0,.42,.1,.56],[-.62,.97,.1,.62],[.15,1.0,.2,.62],[-1.0,.26,.1,.46]];
function reset(){G={st:'play',t:0,m:1,q:4.6,v:0,y:0,vy:0,air:0,spin:0,lean:0,sq:1,sqv:0,nb:0,sun:0,shade:1,gcd:3,sp:21,shake:0,tq:null,stop:0,hot:0,big:1,lost:false,ice:0,mb:0};D=0;trail.length=0;combo=0;build();gulls.forEach(g=>{g.userData.st=0;g.userData.loot.visible=false});bites.forEach(b=>b.set(0,0,0,0));IU.uFoot.value=1;body.visible=true}

/* ---------- управление ---------- */
const keys={};let drag=null;
addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey)return;const k=e.code;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(k)&&!(e.target.closest&&e.target.closest('button,a')&&k==='Space'))e.preventDefault();keys[k]=1;if(mode==='menu'&&(k==='ArrowLeft'||k==='ArrowRight'||((k==='Space'||k==='Enter')&&e.target===document.body)))start();else if(mode==='res'&&(k==='Space'||k==='Enter')&&e.target===document.body&&!e.repeat)start();if(k==='KeyM')mute(!muted)});
addEventListener('keyup',e=>keys[e.code]=0);addEventListener('blur',()=>{for(const k in keys)keys[k]=0;drag=null});
cv.addEventListener('pointerdown',e=>{if(mode!=='play')return;audio();drag={id:e.pointerId,x:e.clientX,q:G.q};try{cv.setPointerCapture(e.pointerId)}catch{}});
cv.addEventListener('pointermove',e=>{if(drag&&drag.id===e.pointerId){const k=15/Math.min(W*.8,620);let t=drag.q+(e.clientX-drag.x)*k;if(t>8||t<-8){drag.x=e.clientX;drag.q=t=cl(t,-8,8)}G.tq=t;G.used=1}});
for(const n of['pointerup','pointercancel'])cv.addEventListener(n,()=>{drag=null;if(G)G.tq=null});

/* ---------- экраны ---------- */
let mode='menu',camB=0;const root=document.documentElement;
const hint=$('#hint'),say=$('#say');let hintT=0,sayT=0;const told={};
function tell(k,t,s=2){if(told[k])return;told[k]=1;hint.textContent=t;hint.classList.add('on');hintT=s}
function shout(t,s=1.5){say.textContent=t;sayT=s}
function start(){audio();mode='play';reset();$('#menu').classList.remove('on');$('#res').classList.remove('on');root.classList.add('play');for(const k in told)if(!['tap'].includes(k))delete told[k];document.activeElement&&document.activeElement.blur()}
$('#go').onclick=start;$('#again').onclick=start;
let best=0;try{best=+localStorage.dkBest||0}catch{}
function finish(){mode='res';const p=Math.round(G.m*100),r=$('#res'),lost=G.lost,rec=p>best;if(rec){best=p;try{localStorage.dkBest=p}catch{}}root.classList.remove('play');
 const [h,t]=lost?['Доехала палочка','Мороженое кончилось, состав остался. Чайки передают спасибо.']:p>=100?['Приехал больше, чем уезжал','Чужое не считается. А ты и не делился.']:p>=75?['Почти целый','Чайки сказали, что они только попробовать.']:p>=50?['Довёз половину. Договор выполнен','Кусь за кусь: теперь твоя очередь.']:['Доехал огрызок','До половины не хватило '+(50-p)+'%. В следующий раз своё купи.'];
 r.querySelector('strong').textContent=lost?'0%':p+'%';r.querySelector('h1').textContent=h;r.querySelector('p').textContent=t+(best>0?(rec&&!lost?' Это твой рекорд.':' Рекорд: '+best+'%.'):'');r.classList.add('on');$('#again').focus({preventScroll:true})}
$('#share').onclick=async e=>{const u=location.href.split(/[?#]/)[0],t=G.lost?'У меня доехала только палочка. Попробуй довезти до берега хотя бы половину':`Я довёз ${Math.round(G.m*100)}%. Попробуй довезти до берега хотя бы половину`,b=e.currentTarget;try{if(navigator.share&&matchMedia('(hover:none)').matches)await navigator.share({text:t,url:u});else{await navigator.clipboard.writeText(t+' '+u);b.textContent='Скопировал';setTimeout(()=>b.textContent='Кинуть другу',1600)}}catch{}};

/* ---------- шаг игры ---------- */
const SHOUT=['Своё купи!','Чужое не считается!','Э, кусь за кусь!'],MSAY=['Я только попробовать'];let shN=0;
const wp=V3();
function lose(n,from){if(G.st!=='play')return;const b=BITE[G.nb%6];if(G.nb<6)bites[G.nb].set(b[0],b[1],b[2],b[3]);G.nb++;G.m-=n;G.shake=1;G.sqv-=5;snd.crunch();rider.getWorldPosition(wp);wp.y+=2.2;burst(16,wp,cChoc,6,.17);burst(14,wp,cCream,5,.2);burst(5,wp,cCar,5,.14);combo=0}
function gain(n,big,p){G.m=Math.min(1.3,G.m+n);G.ice++;G.sqv+=big?5:2.2;burst(big?26:9,p,cIce,big?8:5,big?.2:.12,.6);big?snd.big():(snd.ice(),combo++);G.mb=1;if(big&&G.nb>0){G.nb--;bites[G.nb].set(0,0,0,0)}}
function die(){G.lost=true;G.st='end';G.m=0;snd.lose();rider.getWorldPosition(wp);wp.y+=1;burst(30,wp,cCream,4,.26);burst(20,wp,cChoc,4,.2);END=D+190;items=items.filter(o=>o.d<D);tell('lose','Осталась палочка',2.4);combo=0}
function step(dt){
 U.uTime.value+=dt;const menu=mode==='menu';
 if(menu){D+=17*dt;G.q=damp(G.q,4.7+.7*Math.sin(U.uTime.value*.7),2,dt);G.lean=.18*Math.cos(U.uTime.value*.7);G.shade=1;G.y=0}
 else{G.t+=dt;
  const auto=G.st==='end'||D>END-34;if(D>END-34&&G.st==='play')G.st='end';
  // скорость
  const stopAt=END+DF-1.0;let sp=G.lost?mix(24,46,sm(0,60,190-(END-D))):21+8*sm(0,1000,D);const rem=stopAt-D;sp=Math.min(sp,Math.sqrt(Math.max(0,rem)*2*17)+.3);if(rem<.12)sp=0;G.sp=damp(G.sp,sp,5,dt);if(rem<14)G.sp=sp;D+=G.sp*dt;
  if(G.lost)calm=Math.min(1,calm+dt/1.3);
  const s0=surf(G.q,D),ln=s0.a;
  // руль
  const dir=(keys.ArrowRight||keys.KeyD?1:0)-(keys.ArrowLeft||keys.KeyA?1:0);let acc;
  if(auto)acc=(0-G.q)*(rem<60?22:9)-G.v*7;else if(G.tq!==null&&drag)acc=(G.tq-G.q)*62-G.v*13;else acc=dir*56-G.v*(dir?4.6:5.4);if(dir){G.used=1;drag=null}
  acc-=Math.sin(s0.th)*(G.air?0:9);G.v+=acc*dt;G.v=cl(G.v,-15,15);G.q+=G.v*dt;
  const lim=F+mix(5.6,7.1,sm(.3,.9,ln));if(Math.abs(G.q)>lim){G.q=Math.sign(G.q)*lim;G.v*=-.2}
  G.lean=damp(G.lean,-G.v*.05,9,dt);
  // прыжок
  if(G.air){G.vy-=17*dt;G.y+=G.vy*dt;G.spin=Math.min(PI*2,G.spin+PI*2*dt/1.0);if(G.y<=0){G.y=0;G.air=0;G.spin=0;G.sqv-=6;snd.splash();rider.getWorldPosition(wp);burst(26,wp,cW,7,.2)}}
  // тень и таяние
  const x=Math.abs(s0.x),shT=sm(-.25,.35,x-lipX(s0.a))*sm(.6,.8,s0.a);G.shade=damp(G.shade,shT,10,dt);
  if(G.st==='play'&&!G.air){const sun=1-shT;G.m+=(-.052*sun+.010*shT*(G.m<1?1:0))*dt;if(sun>.5)G.sun+=dt;else G.sun=0;G.hot=damp(G.hot,sun,3,dt);
   if(sun>.5&&D>140)tell('sun','На солнце таешь');if(shT>.5&&D>30)tell('sh','Под волной стынешь');
   if(sun>.5&&Math.random()<dt*16){rider.getWorldPosition(wp);spark(wp.x+R(-.6,.6),wp.y+R(1,2.4),wp.z+.4,R(-.6,.6),R(-.5,1),R(3,8),R(.09,.17),.7,Math.random()<.6?cChoc:cCream)}}
  else G.hot=damp(G.hot,0,3,dt);
  if(G.m<=0&&G.st==='play')die();
  // встречи
  for(const o of items){const dz=o.d-D;if(o.x||dz>3||dz<-3)continue;
   if(o.k==='i'){const r=o.big?1.6:1.25;if(Math.abs(dz)<1.1&&Math.abs(o.q-G.q)<r&&Math.abs(o.h-(G.y+(o.h?1.2:0)))<(o.h?2.3:1.4)&&!G.lost){o.x=1;const s=surf(o.q,o.d);gain(o.big?.12:.024,o.big,V3(cx(o.d)+s.x,s.y+1+o.h,-dz));if(o.big)tell('big','Большая лечит укусы')}}
   else if(o.k==='m'){if(Math.abs(dz)<.9&&!o.hit&&G.y<1.4&&Math.abs(o.qq-G.q)<1.75&&G.st==='play'){o.hit=1;lose(.14);shout(MSAY[0])}}
   else if(o.k==='k'&&Math.abs(dz)<1.2&&Math.abs(o.q-G.q)<1.75&&!G.air&&G.st==='play'){o.x=1;G.air=1;G.vy=9.4;G.y=.5;G.spin=0;snd.jump()}}
  // чайка
  G.gcd-=dt;const g=gulls[0],u=g.userData;if(G.st==='play'&&!u.st&&G.sun>1.15&&G.gcd<0&&D<END-120){u.st=1;u.t=0;u.sd=amp(D+20,-1)>amp(D+20,1)?1:-1;u.x=G.q+u.sd*3;snd.gull();tell('gull','Чайка! Прячься под волну',1.8)}
  // конец
  if(G.st==='end'&&rem<.15){G.stop+=dt;if(!G.dn){G.dn=1;snd.door();G.lost?0:snd.win();rider.getWorldPosition(wp);wp.y+=2;burst(50,wp,cIce,7,.18,1.3)}if(G.stop>1.0&&mode==='play')finish()}
 }
 trail.push([D,G.q]);while(trail.length>2&&trail[1][0]<D-14)trail.shift();
 // сжатие от ударов
 G.sqv+=((1-G.sq)*190-G.sqv*13)*dt;G.sq=cl(G.sq+G.sqv*dt,.72,1.25);G.shake=damp(G.shake,0,5,dt);G.big=damp(G.big,G.m,6,dt);
 place(dt);parts(dt,(menu?17:G.sp)*dt*.8)}
const qa=new T.Quaternion(),e3=new T.Euler(),m4=new T.Matrix4(),im=new T.Matrix4(),tmp=V3(),look=V3(),camP=V3();
function place(dt){const t=U.uTime.value,s=surf(G.q,D),wx=cx(D)+s.x,run=mode==='menu'?17:G.sp,mv=cl(run/18),park=G.st==='end'&&mode!=='menu'?sm(9,.3,END+DF-1-D):0,sand=sm(END,END+4,D);
 const bob=(Math.sin(t*3.1)*.05+Math.sin(t*5.3)*.03)*(1-sand);const nx=-Math.sin(s.th),ny=Math.cos(s.th),lift=.23+.12*Math.abs(Math.sin(s.th))+bob+G.y;
 rider.position.set(wx+nx*lift,s.y+ny*lift+(park*.35),0);
 const dq=(G.v||0)/Math.max(8,run);rider.rotation.set(.05*Math.sin(t*2.3)*(1-sand)-(G.air?.22*G.vy/9:0)+.06*mv,-dq*1.0-G.spin,s.th+G.lean*(G.air?1:.7),'ZYX');
 const lost=G.lost&&mode!=='menu',stand=lost?park:0;board.rotation.x=stand*PI*.5;board.position.set(0,stand*2.0,-stand*.1);
 // тело
 const m=cl(G.big),grow=1+Math.max(0,G.big-1)*.75;IU.uH.value=3.5*mix(.17,1,m);IU.uA.value=.95*mix(.55,1,Math.pow(m,.6));IU.uT.value=.45*mix(.72,1,m);IU.uC.value=IU.uH.value*mix(.18,1.16,sm(.04,.98,m));IU.uMelt.value=1-m;
 for(let i=0;i<6;i++)if(bites[i].w>0){const b=BITE[i];bites[i].set(b[0]*IU.uA.value,b[1]*IU.uH.value,b[2],b[3]*mix(.6,1,m))}
 body.visible=!(lost&&G.big<.03);const crouch=.10+.10*Math.abs(G.lean)+(G.air?-.12:0)+.05*Math.sin(t*4.1);body.scale.set(SC*grow*(2-G.sq),SC*grow*G.sq,SC*grow*(2-G.sq));if(lost)body.scale.multiplyScalar(cl(G.big*8));body.position.y=(.90-crouch)*SC*grow*G.sq;body.rotation.set(-.05,0,-G.lean*.5+.03*Math.sin(t*2.6));
 IU.uFt.value.forEach((f,i)=>f.y=-(.86-crouch));IU.uShade.value=G.shade*(1-sm(END-60,END-20,D));IU.uHot.value=damp(IU.uHot.value,1-G.shade,2,dt);
 // камера
 const pf=portrait?1.22:1,back=7.6*pf,cq=G.q*.60,cs=surf(cq,D-back*.7),up=(portrait?5.0:4.25)+G.y*.45;
 camP.set(cx(D-back*.7)+cs.x-Math.sin(cs.th)*up*.80,cs.y+Math.max(1.6,Math.cos(cs.th)*up)+.2,back);
 const as=surf(G.q*.86,D+7);look.set(cx(D+7)+as.x*.92+(wx-cx(D)-as.x*.92)*.25,as.y*.5+s.y*.3+1.55+G.y*.6,-7);
 if(mode==='menu'||camB>0){const a=t*.22,mx=wx-3.9-.5*Math.sin(a),my=2.3+.3*Math.sin(a*1.3);const k=sm(0,1,camB),pm=V3(mx,my,portrait?7.4:5.2),lm=V3(wx+(portrait?-.2:-2.3),s.y+(portrait?.9:1.75),-1.5);camP.lerp(pm,k);look.lerp(lm,k)}
 if(sand>0||park>0){const k=sm(END-6,END+DF-2,D),f=V3(wx-(portrait?.0:4.1),3.2+s.y*.6,portrait?13:9.6);camP.lerp(f,k);look.lerp(V3(wx-(portrait?0:2.5),portrait?.9:3.75,-1),k)}
 cam.position.lerp(camP,first?1:1-Math.exp(-11*dt));camL.lerp(look,first?1:1-Math.exp(-10*dt));first=false;
 const sk=G.shake*.16;cam.position.x+=Math.sin(t*61)*sk;cam.position.y+=Math.sin(t*47)*sk;cam.up.set(-Math.sin(s.th*.16-G.lean*.22),1,0).normalize();cam.lookAt(camL);
 const fov=(portrait?74:60)+cl((run-20)/10)*7*(1-sand);if(Math.abs(cam.fov-fov)>.02){cam.fov=damp(cam.fov,fov,4,dt);cam.updateProjectionMatrix()}
 cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert();rider.updateMatrixWorld(true);
 im.copy(iceM.matrixWorld).invert();IU.uCam.value.copy(cam.position).applyMatrix4(im);IU.uMVP.value.multiplyMatrices(cam.projectionMatrix,m4.multiplyMatrices(cam.matrixWorldInverse,iceM.matrixWorld));IU.uNM.value.setFromMatrix4(m4.extractRotation(iceM.matrixWorld));
 // вода
 WU.uD.value=D;WU.uRider.value.set(wx,s.y,0,(G.air?0:1)*(1-sand)*cl(run/10));WU.uShore.value=D-END;rows();
 beach.position.set(cx(END+DF),0,D-END);beach.visible=END-D<330;if(sand>0||park>0)rider.position.x+=(beach.position.x-wx)*sm(END-20,END+6,D);
 // брызги от доски и гребня
 if(run>4&&!G.air&&sand<.2){const n=dt*(26+Math.abs(G.v||0)*9);for(let i=0;i<n||Math.random()<n-i;i++){const sd=G.v?-Math.sign(G.v):R()<.5?-1:1;spark(rider.position.x+sd*.35,rider.position.y+.02,R(-.9,.9),sd*R(1,2.4+Math.abs(G.v||0)*.35),R(1.4,3.4+Math.abs(G.v||0)*.22),R(-2,2),R(.05,.15),R(.3,.7),cW,.85)}
  for(const sd of[-1,1]){const dd=R(4,55),a=amp(D+dd,sd);if(a>.75&&Math.random()<dt*50){const l=sect(S*.99,a);spark(cx(D+dd)+sd*(F+l[0]),l[1],-dd,R(-.6,.6),R(-1,1.5),0,R(.06,.17),1.3,cW,.75,11)}}}
 // предметы
 let ci=0,mi=0,ki=0;for(const o of items){const dz=o.d-D;if(dz<-9||dz>210)continue;if(o.k==='i'){if(o.x||ci>=ICEN)continue;const p=surf(o.q,o.d),z=o.big?1.5:.78,h=o.h+z*.28+.12*Math.sin(t*2.4+o.r)+(o.h?0:.1);tmp.set(cx(o.d)+p.x-Math.sin(p.th)*h,p.y+Math.cos(p.th)*h,-dz);qa.setFromEuler(e3.set(.35+.15*Math.sin(t*1.7+o.r),o.r+t*.8,p.th+.3));cubes.setMatrixAt(ci++,m4.compose(tmp,qa,look2.setScalar(z*sm(210,175,dz))))}
  else if(o.k==='m'&&mi<5){const g=mouths[mi++],up=sm(78,46,dz);o.qq=o.q+(o.mv?Math.sin(t*1.5+o.d)*o.mv:0);const p=surf(o.qq,o.d);g.visible=true;const h=mix(-4,.18,up)+.08*Math.sin(t*3+o.d);g.position.set(cx(o.d)+p.x-Math.sin(p.th)*h,p.y+Math.cos(p.th)*h,-dz);g.rotation.set(0,0,p.th);const ch=o.hit?0:Math.pow(Math.abs(Math.sin(t*3.6+o.d)),.6);g.userData.u.rotation.x=-.12-.62*ch;g.userData.u.position.set(0,.62+.25*ch,-.55*ch);if(up>.02&&up<.95&&Math.random()<dt*50)spark(g.position.x+R(-1.6,1.6),g.position.y+1.2,-dz+1.3,R(-1,1),R(2,6),0,R(.12,.3),.7,cW)}
  else if(o.k==='k'&&ki<3){const g=kick[ki++],p=surf(o.q,o.d);g.visible=true;g.position.set(cx(o.d)+p.x,p.y+.08*Math.sin(t*2),-dz);g.rotation.z=.03*Math.sin(t*1.7)}}
 for(;mi<5;mi++)mouths[mi].visible=false;for(;ki<3;ki++)kick[ki].visible=false;cubes.count=ci;cubes.instanceMatrix.needsUpdate=true;
 // чайки
 gulls.forEach((g,i)=>{const u=g.userData;let f=7;if(u.amb){const a=t*.35+i*2.1;g.position.set(cx(D+50)+Math.sin(a)*(13+i*3),11+i*1.6+Math.sin(a*2),-48-i*9+Math.cos(a)*12);g.rotation.set(0,PI/2-a+PI*.5+PI,.35);g.visible=true}
  else if(!u.st)g.visible=false;else{g.visible=true;u.t+=dt;const T1=1.75;
   if(u.st===1){u.x+=cl(G.q-u.x,-5.2*dt-Math.max(0,.9-u.t)*12*dt,5.2*dt+Math.max(0,.9-u.t)*12*dt);const k=cl(u.t/T1),e=k*k*(3-2*k),p=surf(u.x,D),sd=u.sd;g.position.set(cx(D)+p.x+sd*(1-e)*7.5,p.y+mix(6.4,2.7,e)+.15*Math.sin(t*9),mix(-17,-.7,e));g.rotation.set(-.1,Math.atan2(sd*(1-e)*7.5,mix(-17,-.7,e)+.2)*.999,sd*.35*(1-e));f=13;
    if(u.t>T1){if(G.shade<.5&&Math.abs(u.x-G.q)<1.5&&!G.air&&G.st==='play'){lose(.13);shout(SHOUT[shN++%3]);u.loot.visible=true;snd.gull()}else if(G.st==='play'&&G.shade<.5)shout('Мимо!',.9);u.st=2;u.t=0;u.p=g.position.clone();G.gcd=2.6;G.sun=0}}
   else{const k=u.t/1.9;g.position.set(u.p.x+u.sd*k*10,u.p.y+k*k*11+k*2.5,u.p.z-k*30);g.rotation.set(.3,-u.sd*.4,-u.sd*.3);f=16;if(k>1){u.st=0;u.loot.visible=false}}}
  const w=Math.sin(t*f+u.ph)*(u.amb?.32:.62);u.l.rotation.z=-w;u.r.rotation.z=w});
 if(door)door.rotation.y=-.38+.05*Math.sin(t);
 sunL.intensity=2.6*(1-.6*G.shade);
 // надписи
 if(mode==='play'){const p=Math.max(0,Math.round(G.m*100));if(p!==hud.p){hud.p=p;pct.textContent=p+'%'}const h=G.hot>.5&&G.st==='play',c=G.shade>.6&&G.st==='play';root.classList.toggle('hot',h);root.classList.toggle('cold',c);const hv=(G.hot*(.55+.25*Math.sin(t*7))*(G.st==='play'?1:0)).toFixed(2),fv=(c?.55:0);if(hv!==hud.h)heat.style.opacity=hud.h=hv;hud.f=damp(hud.f||0,fv,4,dt);frost.style.opacity=hud.f.toFixed(2);way.style.transform=`scaleX(${cl(D/(END+DF)).toFixed(3)})`;ctl.classList.toggle('on',G.st==='play'&&(G.used?G.t<2.2:G.t>.4))}
 if(hintT>0&&(hintT-=dt)<=0)hint.classList.remove('on');
 if(sayT>0){sayT-=dt;tmp.set(rider.position.x,rider.position.y+IU.uH.value*SC+.9,0).project(cam);const w=say.offsetWidth,x=cl((tmp.x*.5+.5)*W+40,12,W-w-12),y=cl((.5-tmp.y*.5)*H-64,90,H-90),a=cl(sayT*6);say.style.opacity=a;say.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(-3deg) scale(${(.7+.3*a).toFixed(2)})`}else if(hud.s!==0){say.style.opacity=0}
 if(mode==='menu')camB=1;else camB=Math.max(0,camB-dt/1.1);
 if(sea){sea.gain.value=damp(sea.gain.value,.30+.25*G.shade,3,dt);seaF.frequency.value=mix(1500,520,G.shade)}}
const hud={},pct=$('#pct'),heat=$('#heat'),frost=$('#frost'),way=$('#way i'),ctl=$('#ctl'),camL=V3(),look2=V3();let first=true;

/* ---------- цикл: не чаще 60 кадров, разрешение само подстраивается ---------- */
let last=0,acc=0,slow=0,fast=0,frames=0;
function draw(){IU.uPx.value=2*Math.tan(cam.fov*PI/360)/gl.domElement.height;pts.material.uniforms.uP.value=gl.domElement.height/(2*Math.tan(cam.fov*PI/360));gl.render(sc,cam);frames++}
function loop(t){requestAnimationFrame(loop);const dt=(t-last)/1000;if(dt<1/75)return;last=t;if(window.__hold)return;step(Math.min(dt,.045));draw();
 if(dt>.024&&dt<.09){slow++;fast=0}else{slow=Math.max(0,slow-.25);fast++}if(slow>24&&scale>.55){scale*=.85;slow=0;fit()}}
fit();reset();seg=[{side:1,s:-200,e:1e9}];items=[];END=1e9;
const q=new URLSearchParams(location.search);
gl.compileAsync?gl.compileAsync(sc,cam).catch(()=>{}).then(go):go();
function go(){step(.016);// один скрытый кадр со всеми моделями, чтобы потом не дёргалось
 const vis=[];sc.traverse(o=>{if(!o.visible){vis.push(o);o.visible=true}});cubes.count=1;gl.render(sc,cam);vis.forEach(o=>o.visible=false);step(.001);draw();$('#menu').classList.add('on');$('#load').style.opacity=0;setTimeout(()=>$('#load').remove(),450);requestAnimationFrame(t=>{last=t;loop(t)})}
window.__g={T,sc,cam,water,far,iceM,step,draw,start,keys,get G(){return G},get D(){return D},set D(v){D=v},get END(){return END},get items(){return items},surf,lipX,amp,die,gl,get scale(){return scale},get frames(){return frames},get mode(){return mode},lose};
