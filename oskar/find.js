// Поиск по смыслу прямо в телефоне: ничего не отправляет. Нейросеть (mind.js) узнаёт вопрос из каталога → заранее выбранные ответы → близкие мысли → честное «не нашёл».
import {toks,stem,STOP,near1} from './text.js';import {Mind} from './mind.js';
export const TH={lex:3.2,sem:16,word:4,good:1.8,vote:20,near:.42,guest:.55,hit:.55,tail:7};
export class Find{
 constructor(J,buf){const N=this.n=J.n;this.dim=J.net.dim;this.entries=J.entries;this.mind=new Mind(J.net,buf);let o=this.mind.end;const nw=J.words.length;this.off=new Uint32Array(buf,o,nw+1);o+=(nw+1)*4;this.it=new Int8Array(buf,o,N*this.dim);o+=N*this.dim;this.len=new Uint8Array(buf,o,N);o+=N;this.good=new Uint8Array(buf,o,N);o+=N;this.ps=new Uint8Array(buf,o);
  this.list=J.words;this.id=new Map(J.words.map((w,i)=>[w,i]));this.cw=new Map();this.inn=new Float32Array(N);for(let i=0;i<N;i++){let s=0;for(let k=0;k<this.dim;k++)s+=this.it[i*this.dim+k]**2;this.inn[i]=Math.sqrt(s)||1}
  const df=new Map();this.V=[];J.entries.forEach((e,i)=>{for(const s of[e[0],...e[1]]){const st=[...new Set(this.words(s))];st.forEach(w=>df.set(w,(df.get(w)||0)+1));this.V.push({e:i,st})}});const n=this.V.length;this.idf=w=>Math.log(1+n/(1+(df.get(w)||0)));this.V.forEach(v=>v.w=v.st.reduce((a,w)=>a+this.idf(w)**2,0));this.byW=new Map();this.V.forEach((v,i)=>v.st.forEach(w=>(this.byW.get(w)||this.byW.set(w,[]).get(w)).push(i)));this.vn=[...this.byW.keys()].filter(w=>w.length>3)}
 words(s){return toks(s).filter(t=>!STOP.has(t)||t.length>3).map(stem)}
 // незнакомое слово: опечатка или другая форма
 fix(w){if(this.id.has(w)||this.byW.has(w)||w.length<4)return w;if(this.cw.has(w))return this.cw.get(w);const r=this.vn.find(x=>x[0]===w[0]&&near1(x,w))||this.list.find(x=>x.length>3&&x[0]===w[0]&&near1(x,w))||this.vn.find(x=>near1(x,w))||w;this.cw.set(w,r);return r}
 post(w){const i=this.id.get(w);if(i==null)return[];const r=[];let p=this.off[i],e=this.off[i+1],c=0;while(p<e){let x=0,s=0,b;do{b=this.ps[p++];x|=(b&127)<<s;s+=7}while(b&128);c+=x;r.push(c)}return r}
 match(q){if(this.last?.q0===q)return this.last;const st=[...new Set(this.words(q).map(w=>this.fix(w)))],E=this.entries.length;if(!st.length&&!toks(q).length)return null;const M=this.mind.ask(q),qw=st.reduce((a,w)=>a+this.idf(w)**2,0)||1,lex=new Float32Array(E),L=new Float32Array(this.V.length);
  for(const w of st)for(const i of this.byW.get(w)||[])L[i]+=this.idf(w)**2;this.V.forEach((x,i)=>{if(L[i])lex[x.e]=Math.max(lex[x.e],L[i]/Math.sqrt(qw*x.w))});
  let mx=-99,z=0;const l=new Float32Array(E+1);for(let e=0;e<=E;e++){l[e]=M.s[e]*22+(e<E?TH.lex*lex[e]:0);if(l[e]>mx)mx=l[e]}for(let e=0;e<=E;e++)z+=l[e]=Math.exp(l[e]-mx);const top=[];for(let e=0;e<=E;e++)if(l[e]/z>.004)top.push([e,l[e]/z,M.s[e],e<E?lex[e]:0]);top.sort((a,b)=>b[1]-a[1]);const none=top.find(t=>t[0]===E)?.[1]||0,b=top.find(t=>t[0]!==E)||[0,0,0,0];
  // «об этом не говорил»: чужой вопрос узнан сетью или ни на один вопрос каталога не похож ни смыслом, ни словами
  return this.last={q0:q,st,v:M.p,top:top.slice(0,10),none,no:none>b[1]&&none>.12||none>=.05&&b[1]<.25&&b[3]<.2||none>=.02&&b[1]<.15&&b[2]<.375&&b[3]<.2,far:none>.1||b[1]<.2&&b[2]<.395&&b[3]<.3}}
 // мысли напрямую: смысл + слова (в словах и вопросы, на которые мысль отвечает) + насколько это сильный ответ
 items(m,ok,vote){const d=this.dim,N=this.n,lx=new Float32Array(N);let mx=0;for(const w of m.st){const p=this.post(w),id=Math.log(1+N/(p.length||1));mx+=id;for(const i of p)lx[i]+=id}const r=[];for(let i=0;i<N;i++){if(!ok(i))continue;let s=0;for(let a=0;a<d;a++)s+=m.v[a]*this.it[i*d+a];s/=this.inn[i];const v=vote?.get(i)||0;if(s<.2&&!v)continue;const l=mx?lx[i]/mx/(.75+this.len[i]/110):0;r.push([i,TH.sem*s+TH.word*l+TH.good*this.good[i]+TH.vote*v,s,l])}return r.sort((a,b)=>b[1]-a[1])}
 // → {level: 2 прямо, 1 близко, 0 нет; list}
 find(q,isOskar,near=(a,b)=>a===b){const m=this.match(q);if(!m)return{level:0,list:[]};const E=this.entries,NO=E.length,none=m.none,vote=new Map(),list=[];
  // похожие вопросы каталога голосуют за свои ответы
  for(const t of m.top)if(t[0]!==NO)E[t[0]][3].forEach((i,k)=>vote.set(i,(vote.get(i)||0)+t[1]*(E[t[0]][2]===2?1:.4)/(1+k*.35)));
  const I=this.items(m,isOskar,vote),b=I[0];m.best=I.slice(0,5);if(!b||m.no||b[2]<TH.near&&!((vote.get(b[0])||0)>.25))return{level:0,list:[],m,none};
  for(const[i,s,c]of I){if(list.length>=60||s<b[1]-TH.tail)break;if(!list.some(j=>near(i,j)))list.push(i)}return{level:!m.far&&(b[2]>=TH.hit||(vote.get(b[0])||0)>.4)?2:1,list,m,none}}
 guests(q,isGuest){const m=this.match(q);return m&&!m.no?this.items(m,isGuest).filter(x=>x[2]>=TH.guest&&x[3]>.2).slice(0,40).map(x=>x[0]):[]}
}
