/* Illustrative ideal clamped plate. Precomputed shapes: scripts/plate_modes.py. */
(() => {
  'use strict';
  const get=id=>document.getElementById(id);
  const canvas=get('mesh'),ctx=canvas.getContext('2d');
  if(!ctx||typeof cantileverShapes==='undefined')return;
  const buttons=[...document.querySelectorAll('[data-mode]')];
  const toggle=get('motion'),probe=get('show-sites'),info=get('plate-info');
  const en=()=>document.documentElement.lang==='en';
  let mode=2,playing=false,showSites=false,phase=0,previous=0,request=0;

  const N=14, rows=32, columns=46;
  // u: 0 at the clamp, 1 at the opposite free edge. v: across the width.
  // In each polynomial expansion the u² factor enforces w = dw/du = 0.
  function basis(t) {
    const z=2*t-1,p=[1,z];
    for(let n=2;n<N;n++)p[n]=((2*n-1)*z*p[n-1]-(n-1)*p[n-2])/n;
    return p;
  }
  function fieldAt(coeff,u,v){
    const [parity,,c]=coeff,A=basis(u),B=basis(v);
    let w=0;
    for(let i=0;i<N;i++){
      let sum=0;
      for(let j=0;j<N/2;j++)sum+=B[2*j+parity]*c[i*N/2+j];
      w+=A[i]*sum;
    }
    return u*u*w;
  }
  function node(coeff,u,v){
    return {x:40+375*v+185*u,base:214+116*v-115*u,z:fieldAt(coeff,u,v),y:0};
  }
  function geometry(coeff){
    const grid=Array.from({length:rows+1},(_,i)=>Array.from(
      {length:columns+1},(_,j)=>node(coeff,i/rows,j/columns)
    ));
    // Nine layout sites: offsets measured from the clamp and from a side edge.
    const sites=[50,200,340].flatMap(h=>[10,250,490].map(w=>node(coeff,h/350,w/500)));
    return {grid,sites,points:[...grid.flat(),...sites]};
  }

  // This band is outside the combined envelopes of all ten modes.
  function coastBand(offset) {
    return [
      [331,27+offset], [378,4+offset], [409,14+offset], [448,33+offset],
      [485,51+offset], [491,86+offset], [535,86+offset],
      [569,86+offset], [589,48+offset], [620,51+offset]
    ];
  }
  function sunrise(){
    const sun=ctx.createLinearGradient(528,5,537,75);
    sun.addColorStop(0,'#ffaf3d');sun.addColorStop(.51,'#fa7426');sun.addColorStop(1,'#d9382a');
    ctx.fillStyle=sun;
    ctx.beginPath();ctx.arc(532,41,35,0,Math.PI*2);ctx.fill();
    const horizon=ctx.createLinearGradient(331,0,620,0);
    horizon.addColorStop(0,'rgba(255,192,96,0)');
    horizon.addColorStop(.30,'#ffac48');horizon.addColorStop(.60,'#f87821');
    horizon.addColorStop(.82,'#df4432');horizon.addColorStop(1,'rgba(201,47,50,0)');
    ctx.strokeStyle=horizon;ctx.lineWidth=1.15;
    for(let k=0;k<10;k++){
      const points=coastBand(16*k/9);
      ctx.beginPath();ctx.moveTo(...points[0]);
      for(let i=1;i<points.length;i+=3){
        ctx.bezierCurveTo(...points[i],...points[i+1],...points[i+2]);
      }
      ctx.globalAlpha=.92-k*.04;
      ctx.stroke();
    }
    ctx.globalAlpha=1;
  }

  const shapes=cantileverShapes.map(geometry);
  const tones=Array.from({length:101},(_,k)=>{
    const a=k/100;
    return 'rgb('+Math.round(43+169*a)+','+Math.round(100+137*a)+','+Math.round(167+88*a)+')';
  });
  function path(points){
    ctx.beginPath();
    for(const p of points)ctx.lineTo(p.x,p.y);
  }
  function polyline(points,ink,width=1){
    path(points);ctx.lineWidth=width;ctx.strokeStyle=ink;ctx.stroke();
  }
  function polygon(points,fill,ink,width=1){
    path(points);ctx.closePath();ctx.fillStyle=fill;ctx.fill();
    if(ink){ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.stroke()}
  }
  function circle(p,r,fill,border,weight){
    ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
    if(border){ctx.lineWidth=weight;ctx.strokeStyle=border;ctx.stroke()}
  }
  function clamp(grid){
    // Draw the 50 mm support band at the same scale as the 350 mm span.
    const A=grid[0][0],B=grid[0][columns];
    const front=p=>({x:p.x-185/7,y:p.y+115/7});
    const below=p=>({x:p.x,y:p.y+10});
    const C=front(B),D=front(A);
    polygon([D,C,below(C),below(D)],'#143f73','#113c6d',1.5);
    polygon([B,C,below(C),below(B)],'#406ea4','#123d71',1.4);
    const steel=ctx.createLinearGradient(A.x,A.y,B.x,B.y);
    steel.addColorStop(0,'#b7cfe8');steel.addColorStop(.5,'#e2eefb');steel.addColorStop(1,'#98b7d9');
    polygon([A,B,C,D],steel,'#143f73',1.65);
    for(let j=1;j<26;j++){
      const p={x:A.x+375*j/26,y:A.y+116*j/26};
      polyline([p,front(p)],'#426c98',1.3);
    }
    polyline([A,B],'#143f73',3.5);
  }

  function sheet(grid,amp){
    // Move back to front, including for bends that hide part of a face.
    // Lightness follows local slope; the orange stroke follows the free tip.
    const end=grid[rows];
    ctx.setLineDash([5.5,5.5]);
    const base=p=>({x:p.x,y:p.base});
    polyline([base(grid[0][0]),base(end[0]),base(end[columns]),base(grid[0][columns])],'#8fabcb',1.3);
    ctx.setLineDash([]);
    for(let i=rows;i>0;i--){
      const far=grid[i],near=grid[i-1];
      for(let j=0;j<columns;j++){
        const a=far[j],b=far[j+1],c=near[j+1],d=near[j];
        const sx=amp*((b.z+c.z)-(a.z+d.z))*columns/2;
        const sy=amp*((a.z+b.z)-(c.z+d.z))*rows/2;
        const light=64+7*(j/columns-.5)+16*amp*a.z-25*Math.tanh(.28*sx+.15*sy);
        const tone=tones[Math.max(0,Math.min(100,Math.round(light)))];
        polygon([a,b,c,d],tone,'rgba(19,67,121,.60)',.84);
        if(j%4===0)polyline([a,d],'rgba(16,60,105,.42)',1.15);
        if(i%4===0)polyline([a,b],'rgba(16,60,105,.42)',1.15);
        if(!j)polyline([a,d],'#194c80',2.25);
        if(j===columns-1)polyline([b,c],'#194c80',2.25);
      }
      if(i===rows){
        polyline(end,'#fff6e7',4.7);
        polyline(end,'#ef6724',2.9);
      }
    }
    clamp(grid);
  }
  function annotate(grid){
    const textSize=Math.min(26,Math.max(17,14*620/canvas.clientWidth));
    const free=grid[rows][0], anchor={x:98,y:247};
    ctx.font='600 '+textSize+'px "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';
    ctx.textAlign='left';ctx.textBaseline='middle';
    const guide=(text,x,y,tip,ink)=>{
      ctx.fillStyle=ink;ctx.fillText(text,x,y,125);
      const a=x+Math.min(125,ctx.measureText(text).width)+9;
      const joint={x:Math.max(a,148),y};
      polyline([{x:a,y},joint,tip],ink,1.3);
      if(showSites&&tip===free){
        // Keep the callout distinct from the measurement site near this corner.
        const dx=tip.x-joint.x,dy=tip.y-joint.y,length=Math.hypot(dx,dy);
        const wing=s=>({x:tip.x-(12*dx+s*dy)/length,y:tip.y-(12*dy-s*dx)/length});
        polygon([tip,wing(4.5),wing(-4.5)],ink);
      }else circle(tip,4.5,ink,'#fff',1.7);
    };
    guide(en()?'Free edge':'自由端',12,35,free,'#a64b08');
    guide(en()?'Clamped':'固支区',12,305,anchor,'#143f73');
  }
  function draw(amp){
    const {grid,sites,points}=shapes[mode];
    for(const p of points)p.y=p.base-76*amp*p.z;
    ctx.setTransform(canvas.width/620,0,0,canvas.height/378,0,0);
    ctx.clearRect(0,0,620,378);
    ctx.lineJoin='round';ctx.lineCap='round';
    sunrise();
    sheet(grid,amp);
    annotate(grid);
    if(showSites)for(const p of sites){
      circle(p,6.4,'#b6322c','#fff',2.35);
      circle(p,1.8,'#fff');
    }
  }

  function tick(now){
    if(!playing)return;
    request=requestAnimationFrame(tick);
    if(!previous)previous=now;
    if(now-previous<32)return;
    // All modes run at the same slowed rate; actual frequencies are not playback rates.
    phase=(phase+Math.min(75,now-previous)*Math.PI/1850)%(2*Math.PI);
    previous=now;
    draw(Math.cos(phase));
  }
  function label(){
    const selected=mode+1;
    const hz=cantileverShapes[mode][1].toFixed(1)+' Hz';
    const title=en()?'Mode '+selected:'第 '+selected+' 阶';
    get('mode-name').textContent=title;
    get('mode-hz').textContent=hz;
    canvas.setAttribute('aria-label',en()?
      'Cantilever plate, '+title+', calculated '+hz+'. Hatched support, three free edges.':
      '单边固支薄板，'+title+'，理论频率 '+hz+'。斜线为固支区，其余三边自由。');
    buttons.forEach((btn,i)=>{
      btn.setAttribute('aria-pressed',String(i===mode));
      const name=en()?'Mode '+(i+1):'第 '+(i+1)+' 阶';
      btn.setAttribute('aria-label',name);
      btn.title=name+' · '+cantileverShapes[i][1].toFixed(1)+' Hz';
    });
    probe.setAttribute('aria-pressed',String(showSites));
    probe.title=en()?'Show or hide nine measurement sites':'显示或隐藏 9 个测点';
    toggle.setAttribute('aria-pressed',String(playing));
    const playLabel=playing?(en()?'Pause animation':'暂停振型动画'):(en()?'Play animation':'播放振型动画');
    toggle.setAttribute('aria-label',playLabel);toggle.title=playLabel;
  }
  function setMotion(active){
    playing=active;
    previous=0;
    cancelAnimationFrame(request);
    label();
    if(active)request=requestAnimationFrame(tick);
  }
  function choose(i){
    mode=i;phase=0;previous=0;
    label();draw(1);
  }
  buttons.forEach((btn,i)=>{
    btn.addEventListener('click',()=>choose(i));
    btn.addEventListener('keydown',event=>{
      const next={ArrowLeft:(i+9)%10,ArrowRight:(i+1)%10,Home:0,End:9}[event.key];
      if(next===undefined)return;
      event.preventDefault();
      buttons[next].focus({preventScroll:true});
      choose(next);
    });
  });
  toggle.addEventListener('click',()=>setMotion(!playing));
  probe.addEventListener('click',()=>{
    showSites=!showSites;label();draw(Math.cos(phase));
  });
  get('model-notes').addEventListener('click',()=>{setMotion(false);info.showModal()});
  function resize(){
    const scale=Math.min(2.5,Math.max(1.75,window.devicePixelRatio||1));
    const frameWidth=canvas.parentElement.clientWidth;
    if(!frameWidth)return;
    canvas.width=Math.round(frameWidth*scale);
    canvas.height=Math.round(canvas.width*378/620);
    draw(Math.cos(phase));
  }
  canvas.parentElement.classList.add('ready');
  resize();label();
  window.addEventListener('resize',resize);
  document.addEventListener('languagechange',()=>{label();resize()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)setMotion(false)});
  if('IntersectionObserver' in window){
    new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)setMotion(false)}).observe(canvas);
  }
})();
