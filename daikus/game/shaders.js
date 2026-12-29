// Шейдеры: вода, небо, эскимо. Всё считается на лету, картинок воды нет.
export const COMMON=`
precision highp float;
const vec3 SUN=normalize(vec3(-.34,.40,-.86));
uniform sampler2D uTex;uniform float uTime;
vec3 skyc(vec3 d){float h=max(d.y,0.);
 vec3 c=mix(vec3(1.,.50,.27),vec3(.98,.52,.42),smoothstep(0.,.13,h));
 c=mix(c,vec3(.36,.52,.62),smoothstep(.09,.44,h));c=mix(c,vec3(.045,.24,.42),smoothstep(.35,.95,h));
 float s=max(dot(d,SUN),0.);c+=vec3(1.,.55,.25)*pow(s,6.)*.35+vec3(1.,.8,.5)*pow(s,60.)*.7;return c;}
`;
export const SKY_V=`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`;
export const SKY_F=COMMON+`varying vec3 vD;uniform float uEnv;
void main(){vec3 d=normalize(vD);vec3 c=skyc(d);float az=atan(d.x,-d.z);
 if(d.y>0.){vec2 p=d.xz/(d.y+.16);float n=texture2D(uTex,p*.045+vec2(uTime*.0006,0.)).r*.65+texture2D(uTex,p*.13).g*.35;
  float cl=smoothstep(.52,.78,n)*smoothstep(.02,.2,d.y);c=mix(c,mix(vec3(.98,.50,.40),vec3(1.05,.88,.74),smoothstep(.5,.85,n)),cl*.8);
  float sd=dot(d,SUN);c+=vec3(1.,.93,.78)*(smoothstep(.9985,.9992,sd)*5.);}
 // вулкан и берег в дымке
 float e=.205*exp(-pow(abs(az-.30)/.22,1.25))+.05*exp(-pow((az+.55)/.35,2.))+.03*exp(-pow((az-.95)/.3,2.));
 e+=(texture2D(uTex,vec2(az*.55,.3)).r-.5)*.035*smoothstep(.02,.1,e)+.004;
 float m=smoothstep(.0025,-.0025,d.y-e);vec3 hc=mix(vec3(.92,.47,.32),vec3(.24,.26,.38),smoothstep(0.,.18,d.y));c=mix(c,hc,m*.82);
 if(d.y<0.)c=mix(vec3(.92,.47,.32),vec3(.02,.22,.25),smoothstep(0.,uEnv>.5?.25:.05,-d.y));
 gl_FragColor=vec4(c,1.);
 if(uEnv<.5){
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }}`;
export const SECT=`
const float F=1.8,S=16.,TM=3.8;
vec3 sect(float u,float a){float x=0.,y=0.;for(int i=0;i<10;i++){float th=a*TM*pow(max((float(i)+.5)*.1*u/S,1e-5),1.4);x+=cos(th);y+=sin(th);}return vec3(x*u*.1,y*u*.1,a*TM*pow(max(u/S,1e-5),1.4));}
`;
export const WAT_V=COMMON+SECT+`
uniform highp sampler2D uRow;uniform float uFar,uD,uShore;
varying vec3 vP;varying vec2 vQ;varying vec4 vR,vW;varying float vTt;
void main(){int r=int(position.y+.5);vec4 A=texelFetch(uRow,ivec2(r,0),0),B=texelFetch(uRow,ivec2(r,1),0);
 float q=position.x,sg=q<0.?-1.:1.,a=q<0.?A.x:A.y,u=abs(q)-F;vec3 s=vec3(abs(q),0.,0.);float d=uD-position.z;
 if(uFar<.5){if(u>0.){s=sect(u,a);s.x+=F;}
  float t=clamp(u/S,0.,1.);s.y+=(sin(d*.55+q*.4)*.10+sin(d*.23-q*.2)*.16)*smoothstep(.2,1.,t)*a;vTt=t;}
 else vTt=0.;
 vP=vec3(A.z+s.x*sg,s.y+A.w-(uFar>.5?.02+.2*smoothstep(8.,60.,position.z-uShore):0.),position.z);vQ=vec2(q,d);vR=vec4(a,B.z,B.w,s.x*sg);vW=vec4(B.x,B.y,s.z,s.y);
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
export const WAT_F=COMMON+`
varying vec3 vP;varying vec2 vQ;varying vec4 vR,vW;varying float vTt;uniform vec4 uRider;uniform float uFar,uShore;
void main(){float sg=vQ.x<0.?-1.:1.;float a=vR.x,t=vTt;vec3 V=cameraPosition-vP;float dist=length(V);V/=dist;
 float lipN=texture2D(uTex,vec2(vQ.y*.035,vQ.x*.03+uTime*.05)).r;
 if(uFar<.5&&a>.12&&t>.93+lipN*.11)discard;
 vec3 T=uFar>.5?vec3(sg,0.,0.):vec3(cos(vW.z)*sg,sin(vW.z),0.),B=vec3(0.,0.,-1.),N=vec3(-T.y*sg,T.x*sg,0.);
 bool outside=dot(N,V)<0.&&uFar<.5&&vW.z>.25;if(outside)N=-N;else if(dot(N,V)<0.)N=normalize(N-V*dot(N,V)*1.02);
 float wall=smoothstep(.05,.55,t)*smoothstep(.1,.6,a);
 vec2 f=vec2(vQ.x*sg-uTime*1.3,vQ.y);
 vec2 n1=texture2D(uTex,f*vec2(.045,.06)+vec2(uTime*.012,uTime*.02)).ba-.5,n2=texture2D(uTex,f*vec2(.15,.21)-vec2(uTime*.03,-uTime*.018)).ba-.5,n3=texture2D(uTex,f*vec2(.47,.62)+uTime*.05).ba-.5;
 float k=1./(1.+dist*.022);vec2 n=n1*1.5+n2*1.15*k+n3*.7*k*k;
 vec3 N2=normalize(N+(T*sg*n.x+B*n.y)*mix(.62,.42,wall));
 float ax=abs(vR.w),lipL=vR.y,lipR=vR.z;float wob=(lipN-.5)*1.2;
 float shL=smoothstep(-.35,.35,-vR.w-lipL+wob),shR=smoothstep(-.35,.35,vR.w-lipR+wob);float sh=uFar>.5?0.:max(shL*step(vR.w,0.),shR*step(0.,vR.w));
 if(t>.62)sh=max(sh,.6*smoothstep(.6,.9,a));
 float NV=max(dot(N2,V),0.),fr=.02+.98*pow(1.-NV,5.);
 vec3 R=reflect(-V,N2);R.y=abs(R.y);
 float cover=sh*smoothstep(.55,1.,a);
 vec3 refl=mix(skyc(R),vec3(.05,.42,.42)+skyc(R)*.10,cover*.85);
 // толща: чем выше и тоньше стенка, тем сильнее солнце просвечивает
 float thin=smoothstep(.16,.92,t)*smoothstep(.15,.8,a);
 float back=pow(max(dot(-V,normalize(SUN*vec3(1.,.55,1.))),0.),2.5);
 float bands=texture2D(uTex,vec2(vQ.x*.012+uTime*.01,vQ.y*.075)).r;float b2=texture2D(uTex,vec2(f.x*.03,vQ.y*.22)).g;
 vec3 deep=vec3(.0,.050,.080),mid=vec3(.0,.185,.215),lit=vec3(.015,.60,.50),gold=vec3(.62,.95,.55);
 vec3 c=mix(deep,mid,.35+.45*t+.35*(n.x+n.y));
 c+=lit*thin*(.22+.55*bands)*(.45+1.25*back)*(.7+.6*b2);c+=gold*pow(thin,3.)*back*(.35+.9*bands)*.75;
 float sunlit=1.-sh;
 c=mix(c*mix(vec3(1.),vec3(.42,.98,1.06),1.-thin),c*1.3+vec3(.0,.085,.085),sunlit*(1.-thin));
 // блики со дна трубы
 float ca=1.-abs(texture2D(uTex,f*vec2(.10,.12)+n1*.12+uTime*.02).r*2.-1.);ca=pow(ca,9.);c+=vec3(.20,.75,.68)*ca*(sh*.32+.1*thin)*k;
 c=mix(c,refl,fr*(1.-.35*thin));
 float sp=max(dot(normalize(SUN+V),N2),0.);float gl=pow(sp,420.)*7.+pow(sp,60.)*.30;c+=vec3(1.,.82,.55)*gl*(1.-sh*.92)*(1.-.7*wall);
 // пена
 float fm=texture2D(uTex,f*vec2(.11,.12)+n1*.05).r,cell=texture2D(uTex,vec2(f.x*.21,vQ.y*.17)+n2*.05).g;
 float patch_=smoothstep(.50,.72,texture2D(uTex,f*vec2(.018,.013)+.37).r);
 float lace=smoothstep(.62,.95,cell)*smoothstep(.40,.60,fm);
 float foam=lace*(.10+.55*patch_)*(.55*wall+.40*sunlit)*k;
 // тонкие струи, которые волна тянет вверх по стенке
 float st=texture2D(uTex,vec2(f.x*.035,vQ.y*.62)).r;foam=max(foam,smoothstep(.60,.86,st)*wall*.20*k*k*smoothstep(.1,.5,t));
 float lip=smoothstep(.70,.96,t+(lipN-.5)*.34+(cell-.5)*.16)*smoothstep(.25,.7,a);foam=max(foam,lip*(.65+.35*cell));
 // полоса, куда падает гребень: граница тени и солнца
 float e1=vR.w>0.?vR.w-lipR:-vR.w-lipL;float hit=exp(-pow(abs(e1+wob*.6)*1.5,1.6))*smoothstep(.82,1.,a)*step(t,.6);
 foam=max(foam,hit*smoothstep(.40,.95,cell+hit*.42)*.9);
 // след доски
 if(vW.y>=0.&&uFar<.5){float w=abs(vQ.x-vW.x),ag=vW.y;float v=exp(-pow((w-.32-ag*.16)*(3.2/(1.+ag*.22)),2.));float in_=smoothstep(.45+ag*.13,.0,w)*.75;
  float wk=max(v,in_*smoothstep(.35,.6,cell+.12))*exp(-ag*.085)*uRider.w;foam=max(foam,wk*smoothstep(.30,.95,cell+.50*wk));}
 // тень под доской
 vec2 rp=vec2(vP.x-uRider.x-.25,(vP.z-uRider.z)*.45);c*=1.-.5*smoothstep(1.,.15,length(rp))*sunlit*step(vP.y-uRider.y,1.5);
 // накат у берега
 float so=vP.z-uShore;float sf=exp(-pow((so-4.-2.*sin(uTime*.8+vP.x*.08))*.35,2.))+exp(-pow(so*.4,2.))+.8*exp(-pow((so-15.-3.*sin(uTime*.5+vP.x*.05))*.3,2.));foam=max(foam,smoothstep(.55,.95,cell*.8+.5*sf)*smoothstep(.1,.5,sf));
 vec3 fc=mix(vec3(.52,.80,.82),vec3(1.,.95,.88),clamp(sunlit+lip*.8,0.,1.));c=mix(c,fc,clamp(foam,0.,1.)*.92);
 if(outside)c=mix(c,mix(vec3(.01,.24,.27),lit,.35*t)+lip*.6,.55);
 vec3 hz=skyc(normalize(vec3(-V.x,.012,-V.z)));float fog=1.-exp(-pow(dist*.0052,1.7));c=mix(c,hz*vec3(.92,.96,.98),fog);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export const ICE_V=`varying vec3 vL;void main(){vL=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
export const ICE_F=COMMON+`
varying vec3 vL;uniform vec3 uCam;uniform mat4 uMVP;uniform mat3 uNM;uniform float uH,uA,uT,uC,uMelt,uShade,uHot,uFoot,uPx;uniform vec4 uB[6];uniform vec3 uFt[2];
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float base(vec3 p){float h=uH*.5,R=min(.70,min(h,uA)*.92);p.x+=uMelt*.05*sin(p.y*3.1+1.);float spread=1.+uMelt*.16*smoothstep(uH*.5,0.,p.y);p.xz/=spread;
 vec2 q=abs(vec2(p.x,p.y-h))-vec2(uA,h)+R;float d2=min(max(q.x,q.y),0.)+length(max(q,0.))-R;float r=min(.36,uT-.02);vec2 w=vec2(d2+r,abs(p.z)-(uT-r));return min(max(w.x,w.y),0.)+length(max(w,0.))-r;}
float edge(vec3 p){float a=p.x*1.0+(p.z>0.?0.:2.3);return uC+.20*sin(a*4.6+.6)+.13*sin(a*9.7+2.)+.05*sin(a*17.);}
float cov(vec3 p){return smoothstep(.05,-.05,p.y-edge(p));}
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float gN;float gK;
float nuts(vec3 p,float b,float c){gN=0.;if(c<.4||b>.3)return 9.;vec2 f=abs(p.x)>uA-.18?vec2(p.z+sign(p.x)*7.,p.y):vec2(p.x+(p.z>0.?0.:20.),p.y);
 float s=.27;f+=vec2(.09*sin(f.y*5.3),.10*sin(f.x*6.1+1.));vec2 g=f/s;g.x+=.5*mod(floor(g.y),2.);vec2 id=floor(g),r=h2(id+3.),r2=h2(id+41.);vec2 o=(fract(g)-.5-(r-.5)*.62)*s;float sz=r2.x>.84?.115:(r2.x>.30?.026+.044*r2.y*r2.y:.0);if(sz<.01)return 9.;
 float an=r.x*6.28;vec2 oo=mat2(cos(an),-sin(an),sin(an),cos(an))*o;vec3 v=vec3(oo,b-.05-(r2.x>.84?.03:.02));float d;
 if(r2.x>.84){d=length(v*vec3(1.,.86,1.15))-sz;if(r.y>.45){d=max(d,v.z-.035);}gN=r.y>.45?2.:1.;}
 else{vec3 a=abs(v);d=max(max(a.x*.8+a.y*.6,a.y*.9+a.z*.45),a.z*.9+a.x*.4)-sz;gN=3.;}
 gK=length(o)/max(sz,.01);return d*.8;}
float bite(vec3 p){float d=9.;for(int i=0;i<6;i++){if(uB[i].w<.01)continue;vec3 v=p-uB[i].xyz;v.z*.55;float an=atan(v.y,v.x);float l=length(v*vec3(1.,1.,.62));d=min(d,l-uB[i].w*(1.+.085*abs(cos(an*3.5+float(i)))-.04));}return d;}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-r;}
float legs(vec3 p,out float sh){float d=9.;sh=9.;for(int i=0;i<2;i++){float s=i==0?-1.:1.;vec3 f=uFt[i],h=vec3(s*uA*.42,.12,-s*.05),k=mix(h,f,.5)+vec3(s*.20,.05,-.10);
 d=min(d,smin(cap(p,h,k,.15),cap(p,k,f+vec3(0.,.16,0.),.125),.08));vec3 q=p-f-vec3(s*.07,.10,0.);q.xz=mat2(.8,-.6*s,.6*s,.8)*q.xz;q.y=max(q.y,-.02);sh=min(sh,(length(q/vec3(.30,.19,.19))-1.)*.18);}return d;}
int M;
float map(vec3 p){float b=base(p);float bt=bite(p);float o=9.;
 if(b<.5){float c=cov(p);float shell=b-.075*c-.028*c*smoothstep(.30,.02,edge(p)-p.y)*uMelt;float n=nuts(p,b,c);o=smin(shell,n,.03);if(n<shell-.004)M=2;else M=1;if(-bt>o-.002){o=-bt;M=3;}o=max(o,-bt);}
 else o=min(b-.08,9.);
 float sh,l=legs(p,sh);if(uFoot>.5){if(l<o){if(bt>0.1)o=smin(o,l,.12);else o=l;M=4;}if(sh<o){o=sh;M=5;}}
 return o;}
void main(){vec3 ro=uCam,rd=normalize(vL-uCam);vec3 bmn=vec3(-1.35,-1.05,-1.),bmx=vec3(1.35,uH+.3,1.);vec3 i0=(bmn-ro)/rd,i1=(bmx-ro)/rd,a=min(i0,i1),b=max(i0,i1);float tn=max(max(a.x,a.y),max(a.z,0.)),tf=min(b.x,min(b.y,b.z));if(tn>tf)discard;
 float t=tn,d=1.;float al=1.,me=9.,tm=t;for(int i=0;i<56;i++){d=map(ro+rd*t);if(d<.0022||t>tf)break;float e=d/(t*uPx);if(e<me){me=e;tm=t;}t+=d*.82;}
 if(t>tf||d>.03){if(me>1.)discard;al=1.-me;t=tm;}
 vec3 p=ro+rd*t;map(p);int m=M;float nk=gK,nt=gN;vec2 e=vec2(.0045,-.0045);
 vec3 n=normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));
 float bs=base(p),c=cov(p);vec4 tx=texture2D(uTex,p.xy*.21+p.z*.13),t2=texture2D(uTex,p.xy*.9+p.zy*.31);
 vec3 alb;float gl=.0,pw=40.,ss=0.;
 if(m==3){float cr=bs+.20+(tx.r-.5)*.16;if(bs>-.055){alb=vec3(.13,.043,.018);n=normalize(n+(t2.rga-.5)*.5);gl=.12;}
  else if(abs(cr)<.052){alb=vec3(.72,.24,.025);gl=1.2;pw=120.;n=normalize(n+(tx.bar-.5)*.35);ss=.6;}
  else{alb=vec3(.98,.86,.69);n=normalize(n+(t2.bar-.5)*.85+(texture2D(uTex,p.xy*2.3+p.z).bar-.5)*.6);alb*=.86+.22*t2.g;ss=1.;gl=.08;}}
 else if(m==2){n=normalize(n+(t2.rgb-.5)*.3);if(nt>1.5&&nt<2.5){alb=mix(vec3(.90,.66,.34),vec3(.40,.15,.045),smoothstep(.80,.92,nk));alb*=.85+.25*smoothstep(.12,.2,nk);}else if(nt<1.5){alb=mix(vec3(.42,.17,.06),vec3(.60,.30,.12),t2.r);}else alb=mix(vec3(.72,.36,.11),vec3(.88,.58,.25),t2.g);gl=.25;ss=.3;}
 else if(m==5){alb=vec3(1.,.88,.72);gl=.35;ss=.2;if(p.y<uFt[p.z>0.?0:1].y+.075)alb=vec3(1.,.20,.24);}
 else if(m==4||c>.5){alb=vec3(.105,.032,.0145)*(.8+.5*tx.r);n=normalize(n+(tx.bar-.5)*.13+(t2.bar-.5)*.05);gl=1.;pw=mix(70.,190.,uMelt);}
 else{alb=vec3(.98,.86,.69);n=normalize(n+(t2.bar-.5)*mix(.75,.25,uHot));alb*=.90+.16*t2.g;ss=1.;gl=.10+.5*uHot;pw=60.;}
 // свет: солнце впереди, мягкий ключ из-за камеры, отражение воды снизу
 vec3 W=normalize(uNM*n),V=normalize(uNM*-rd);vec3 K=normalize(vec3(-.62,.62,.58));
 float ao=1.;for(int i=1;i<4;i++){float h=.07*float(i);ao-=max(0.,h-map(p+n*h))*(1.5/float(i));}ao=clamp(ao,.25,1.);
 float kd=max(dot(W,K)*.8+.2,0.),sd=max((dot(W,SUN)+ss*.45)/(1.+ss*.45),0.);float sun=1.-uShade*.85;
 vec3 amb=mix(vec3(.10,.40,.40),mix(vec3(.80,.70,.66),vec3(.46,.66,.70),uShade),W.y*.5+.5);
 vec3 col=alb*(amb*.95*ao+mix(vec3(1.35,1.10,.86),vec3(1.12,1.08,1.0),uShade)*kd*ao+vec3(2.6,1.75,1.05)*sd*sun);
 col+=alb*ss*vec3(1.,.55,.30)*pow(max(dot(-V,SUN),0.),3.)*sun*.5;
 vec3 R=reflect(-V,W);float fr=.04+.96*pow(1.-max(dot(W,V),0.),5.);vec3 env=mix(vec3(.02,.30,.32),skyc(vec3(R.x,abs(R.y),R.z)),smoothstep(-.15,.2,R.y));env=mix(env,vec3(.10,.55,.55)+env*.25,uShade*.8);
 col=mix(col,env,clamp(fr*gl*.75,0.,1.)*ao);
 // мягкий софтбокс: длинный блик по ребру, как на рендере
 float sb=smoothstep(.80,.93,dot(R,normalize(vec3(-.75,.35,.56))))*smoothstep(.985,.80,abs(n.z));col+=mix(vec3(1.,.93,.84),vec3(.6,1.,1.),uShade)*sb*gl*.38*ao;
 col+=vec3(1.,.95,.85)*pow(max(dot(R,K),0.),pw)*gl*.8*ao+vec3(1.,.8,.55)*pow(max(dot(R,SUN),0.),pw)*gl*1.4*sun;
 col+=vec3(1.,.72,.45)*pow(1.-max(dot(W,V),0.),3.)*max(dot(W,SUN)+.35,0.)*sun*.55;
 vec4 cp=uMVP*vec4(p,1.);gl_FragDepth=cp.z/cp.w*.5+.5;
 gl_FragColor=vec4(col,al);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export const CUBE_V=`varying vec3 vN,vP,vO;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vP=w.xyz;vO=position;vN=normalize(mat3(modelMatrix*instanceMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`;
export const CUBE_F=COMMON+`varying vec3 vN,vP,vO;
void main(){vec3 V=normalize(cameraPosition-vP),N=normalize(vN);float cr=texture2D(uTex,vO.xy*.5+vO.z*.4).r,c2=texture2D(uTex,vO.yz*1.3+vO.x).b;vec3 N2=normalize(N+(vec3(cr,c2,cr)-.5)*.35);
 float fr=.06+.94*pow(1.-max(dot(N2,V),0.),3.);vec3 R=reflect(-V,N2);R.y=abs(R.y);vec3 T=refract(-V,N2,.76);
 vec3 c=mix(vec3(.10,.52,.60),vec3(.80,.98,1.),smoothstep(-.6,.7,T.y+cr*.5));c+=vec3(.55,.9,.95)*smoothstep(.62,.8,cr)*.6;c+=vec3(.9,1.,1.)*pow(max(dot(-T,vec3(0.,.3,1.)),0.),4.)*.12;
 c=mix(c,skyc(R)*1.15+.1,fr);c+=vec3(1.,.9,.75)*pow(max(dot(R,SUN),0.),60.)*3.;float ed=max(max(min(abs(vO.x),abs(vO.y)),min(abs(vO.y),abs(vO.z))),min(abs(vO.x),abs(vO.z)));c+=vec3(.6,.75,.75)*smoothstep(.40,.47,ed)*.8;
 c=mix(c,skyc(normalize(vec3(-V.x,.012,-V.z))),1.-exp(-pow(length(cameraPosition-vP)*.0052,1.7)));
 gl_FragColor=vec4(c,.90);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
