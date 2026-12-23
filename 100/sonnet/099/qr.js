/* Мини-генератор QR (байтовый режим, коррекция L, версии 1–9) — без библиотек и сети. Используется табличкой poster.html */
window.makeQR=(function(){
  var EXP=[],LOG=[],x=1,i;
  for(i=0;i<255;i++){EXP[i]=x;LOG[x]=i;x<<=1;if(x&256)x^=0x11d}
  for(i=255;i<512;i++)EXP[i]=EXP[i-255];
  function gm(a,b){return a&&b?EXP[LOG[a]+LOG[b]]:0}
  var INFO=[0,[19,7,1],[34,10,1],[55,15,1],[80,20,1],[108,26,1],[136,18,2],[156,20,2],[194,24,2],[232,30,2]];
  var ALIGN=[0,[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46]];
  function rs(data,n){
    var g=[1],j,k;
    for(k=0;k<n;k++){var ng=[];for(j=0;j<=g.length;j++)ng[j]=0;for(j=0;j<g.length;j++){ng[j]^=g[j];ng[j+1]^=gm(g[j],EXP[k])}g=ng}
    var r=[];for(k=0;k<n;k++)r.push(0);
    data.forEach(function(d){var f=d^r[0];r.shift();r.push(0);for(var q=0;q<n;q++)r[q]^=gm(g[q+1],f)});
    return r;
  }
  function bit(v,k){return (v>>k)&1}
  return function(text){
    var bytes=[],u=unescape(encodeURIComponent(text));
    for(i=0;i<u.length;i++)bytes.push(u.charCodeAt(i));
    var v=0;for(i=1;i<=9;i++)if(INFO[i][0]-2>=bytes.length){v=i;break}
    if(!v)return null;
    var D=INFO[v][0],E=INFO[v][1],NB=INFO[v][2],n=17+4*v;
    var bits=[];function put(val,len){for(var k=len-1;k>=0;k--)bits.push((val>>k)&1)}
    put(4,4);put(bytes.length,8);bytes.forEach(function(b){put(b,8)});
    put(0,Math.min(4,D*8-bits.length));while(bits.length%8)bits.push(0);
    var cw=[];for(i=0;i<bits.length;i+=8){var by=0;for(var k=0;k<8;k++)by=by*2+bits[i+k];cw.push(by)}
    for(var pad=0;cw.length<D;pad^=1)cw.push(pad?0x11:0xEC);
    var per=D/NB,blocks=[],ecs=[];
    for(i=0;i<NB;i++){var b=cw.slice(i*per,(i+1)*per);blocks.push(b);ecs.push(rs(b,E))}
    var fin=[];
    for(i=0;i<per;i++)blocks.forEach(function(b){fin.push(b[i])});
    for(i=0;i<E;i++)ecs.forEach(function(b){fin.push(b[i])});
    var stream=[];fin.forEach(function(c){for(var k=7;k>=0;k--)stream.push((c>>k)&1)});
    var M=[],F=[];
    for(var y=0;y<n;y++){M.push([]);F.push([]);for(var xx=0;xx<n;xx++){M[y].push(0);F[y].push(0)}}
    function set(g,cx,cy,d,mark){g[cy][cx]=d?1:0;if(mark)F[cy][cx]=1}
    function finder(fx,fy){
      for(var dy=-1;dy<=7;dy++)for(var dx=-1;dx<=7;dx++){
        var cx=fx+dx,cy=fy+dy;if(cx<0||cy<0||cx>=n||cy>=n)continue;
        var inn=dx>=0&&dx<=6&&dy>=0&&dy<=6;
        var dark=inn&&(dx==0||dx==6||dy==0||dy==6||(dx>=2&&dx<=4&&dy>=2&&dy<=4));
        set(M,cx,cy,dark,1);
      }
    }
    finder(0,0);finder(n-7,0);finder(0,n-7);
    var al=ALIGN[v];
    al.forEach(function(ay){al.forEach(function(ax){
      if(F[ay][ax])return;
      for(var dy=-2;dy<=2;dy++)for(var dx=-2;dx<=2;dx++)set(M,ax+dx,ay+dy,Math.max(Math.abs(dx),Math.abs(dy))!=1,1);
    })});
    for(i=8;i<n-8;i++){if(!F[6][i])set(M,i,6,i%2==0,1);if(!F[i][6])set(M,6,i,i%2==0,1)}
    function fmt(g,mask,mark){
      var data=(1<<3)|mask,rem=data,k;
      for(k=0;k<10;k++)rem=(rem<<1)^((rem>>9)*0x537);
      var bs=((data<<10)|rem)^0x5412;
      for(k=0;k<=5;k++)set(g,8,k,bit(bs,k),mark);
      set(g,8,7,bit(bs,6),mark);set(g,8,8,bit(bs,7),mark);set(g,7,8,bit(bs,8),mark);
      for(k=9;k<15;k++)set(g,14-k,8,bit(bs,k),mark);
      for(k=0;k<8;k++)set(g,n-1-k,8,bit(bs,k),mark);
      for(k=8;k<15;k++)set(g,8,n-15+k,bit(bs,k),mark);
      set(g,8,n-8,1,mark);
    }
    fmt(M,0,1);
    if(v>=7){
      var rem=v;for(i=0;i<12;i++)rem=(rem<<1)^((rem>>11)*0x1F25);
      var vb=(v<<12)|rem;
      for(i=0;i<18;i++){var a=n-11+i%3,bb=Math.floor(i/3);set(M,a,bb,bit(vb,i),1);set(M,bb,a,bit(vb,i),1)}
    }
    var si=0,up=true;
    for(var c=n-1;c>0;c-=2){
      if(c==6)c--;
      for(var t=0;t<n;t++){
        var r=up?n-1-t:t;
        for(var dc=0;dc<2;dc++){
          var cc=c-dc;
          if(!F[r][cc]){M[r][cc]=si<stream.length?stream[si]:0;si++}
        }
      }
      up=!up;
    }
    var conds=[
      function(r,c){return (r+c)%2==0},function(r){return r%2==0},function(r,c){return c%3==0},
      function(r,c){return (r+c)%3==0},function(r,c){return (Math.floor(r/2)+Math.floor(c/3))%2==0},
      function(r,c){return (r*c)%2+(r*c)%3==0},function(r,c){return ((r*c)%2+(r*c)%3)%2==0},
      function(r,c){return ((r+c)%2+(r*c)%3)%2==0}
    ];
    function penalty(g){
      var p=0,dark=0,r,c,run,k;
      for(r=0;r<n;r++){
        for(k=0;k<2;k++){
          run=1;
          for(c=1;c<=n;c++){
            var cur=c<n?(k?g[c][r]:g[r][c]):-1,prev=k?g[c-1][r]:g[r][c-1];
            if(cur===prev)run++;else{if(run>=5)p+=run-2;run=1}
          }
        }
        for(c=0;c<n;c++){
          dark+=g[r][c];
          if(r<n-1&&c<n-1&&g[r][c]==g[r][c+1]&&g[r][c]==g[r+1][c]&&g[r][c]==g[r+1][c+1])p+=3;
        }
      }
      p+=Math.floor(Math.abs(dark*100/(n*n)-50)/5)*10;
      return p;
    }
    var best=null,bp=1e9;
    for(var m=0;m<8;m++){
      var g=M.map(function(row,r){return row.map(function(val,c){return F[r][c]?val:val^(conds[m](r,c)?1:0)})});
      fmt(g,m,0);
      var pp=penalty(g);if(pp<bp){bp=pp;best=g}
    }
    var N=n+8,d='';
    for(var yy=0;yy<n;yy++)for(var x2=0;x2<n;x2++)if(best[yy][x2])d+='M'+(x2+4)+','+(yy+4)+'h1v1h-1z';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+N+' '+N+'" shape-rendering="crispEdges" role="img" aria-label="QR-код"><rect width="'+N+'" height="'+N+'" fill="#fff"/><path d="'+d+'" fill="#000"/></svg>';
  };
})();
