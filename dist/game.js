'use strict';

const T = TUNING;
const canvas = document.querySelector('#cave');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);
const W = canvas.width, H = canvas.height, CELL = 256;
const keys = new Set();
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
const mix = (a, b, t) => a + (b - a) * t;
let seed, hash, chunks, player, rope, shot, camera, peak, aim, nudges, time;
let swingDirection;
let mode = 'title', previousMode, lineEvent, lineEventTime;
let records = [];
try {
  const saved = JSON.parse(localStorage.getItem('deadfall-scores'));
  if (Array.isArray(saved)) records = saved;
} catch {}

function hashSeed(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h;
}
function random(i) {
  let state = (hash ^ Math.imul(i, 0x9e3779b9)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let v = Math.imul(state ^ state >>> 15, state | 1);
    v ^= v + Math.imul(v ^ v >>> 7, v | 61);
    return ((v ^ v >>> 14) >>> 0) / 4294967296;
  };
}
function chunk(i) {
  if (chunks.has(i)) return chunks.get(i);
  const r = random(i);
  const edge = (n) => 40 + random(n)() * 42;
  const roof = [edge(i), 42+r()*44, 63+r()*38, 40+r()*30, 50+r()*56, 40+r()*36, 51+r()*35, 41+r()*40, edge(i+1)];
  const shelf = r() < .61;
  const floor = shelf ? [480, 475, 380-r()*48, 322-r()*27, 344-r()*53, 302-r()*24, 352-r()*42, 470, 480] : Array(9).fill(480);
  const bats = [];
  if (i*CELL >= T.batStart) {
    const density = clamp((i*CELL-T.batStart)/T.batRamp,0,1);
    const count = r() < .64 + density*.33 ? 1 + Number(r() < density*.66) : 0;
    for (let b=0;b<count;b++) bats.push([i*CELL+65+r()*125, 123+r()*94, r()*6.28]);
  }
  const decor = Array.from({length:22}, () => [r()*CELL, r(), r()]);
  const data = {roof,floor,decor,bats};
  chunks.set(i,data);
  return data;
}
function rock(x, floor = false) {
  const i = Math.floor(x/CELL), p = (x-i*CELL)/32, j = Math.floor(p);
  const heights = chunk(i)[floor?'floor':'roof'];
  return mix(heights[j], heights[j+1], p-j);
}
function solid(x,y) {
  const floor = rock(x,true);
  return y <= rock(x) || (floor < 389 && y >= floor);
}
function reset(value) {
  seed = value;
  hash = hashSeed(seed);
  chunks = new Map();
  const anchorX = 174, anchorY = rock(anchorX);
  player = {x:79,y:176,vx:150,vy:105};
  rope = {x:anchorX,y:anchorY,length:Math.hypot(player.x-anchorX,player.y-anchorY),taut:true};
  shot = null;
  camera = 0; peak = 79; aim = -0.85; nudges = new Set(); swingDirection = 1; time = 0; setLineEvent('');
}
function setLineEvent(label) {
  lineEvent = label;
  lineEventTime = label ? 1.5 : 0;
}
function fire() {
  if (rope || shot) {
    setLineEvent(rope ? 'LINE RELEASED' : 'SHOT CANCELED');
    rope = shot = null;
    return;
  }
  setLineEvent('');
  shot = {x:player.x,y:player.y,dx:Math.cos(aim),dy:Math.sin(aim),distance:0};
}
function flyHook(dt) {
  if (!shot) return;
  const distance = Math.min(T.hookSpeed*dt,T.hookRange-shot.distance);
  const steps = Math.ceil(distance/2);
  for (let i=0;i<steps;i++) {
    const x = shot.x+shot.dx*distance/steps, y = shot.y+shot.dy*distance/steps;
    if (solid(x,y)) {
      const length = Math.hypot(x-player.x,y-player.y);
      if (length <= T.hookRange) {
        rope = {x,y,length:Math.max(T.minimumLine,length),taut:false};
        nudges.clear();
        swingDirection = Math.sign(player.vx);
      } else setLineEvent('OUT OF RANGE');
      shot = null;
      return;
    }
    shot.x=x; shot.y=y;
  }
  shot.distance += distance;
  if (shot.distance >= T.hookRange) {
    shot=null;
    setLineEvent('HOOK MISSED');
  }
}
function constrainRope(dt) {
  if (!rope) return;
  const {x,y,length} = rope;
  const dx=player.x-x, dy=player.y-y, distance=Math.hypot(dx,dy);
  if (distance < .001) return;
  const nx=dx/distance, ny=dy/distance;
  const radial=player.vx*nx+player.vy*ny;
  const reelIn=keys.has('ArrowUp'), reelOut=keys.has('ArrowDown');
  const rate=reelIn===reelOut ? 0 : reelIn ? -T.reelIn : T.reelOut;
  rope.length=clamp(length+rate*dt,T.minimumLine,T.hookRange);
  const payingUnderLoad = rate>0 && rope.taut && distance>=length && radial>0;
  const pullingUnderLoad = rate<0 && distance>rope.length;
  if (payingUnderLoad || pullingUnderLoad) {
    const radius = payingUnderLoad ? rope.length : Math.min(distance,length);
    const targetRadius = payingUnderLoad ? radius : rope.length;
    const scale = payingUnderLoad ? length/radius : radius/targetRadius;
    const tangent = (-player.vx*ny+player.vy*nx)*scale;
    player.vx=-ny*tangent+nx*radial;
    player.vy=nx*tangent+ny*radial;
    if (payingUnderLoad) {
      player.x=x+nx*rope.length;
      player.y=y+ny*rope.length;
    }
  }
  rope.taut = distance>=rope.length || payingUnderLoad;
  if (!rope.taut) return;
  player.x=x+nx*rope.length; player.y=y+ny*rope.length;
  if (radial>0) {
    player.vx-=nx*radial;
    player.vy-=ny*radial;
  }
}
function batPosition(b,t) {
  return [b[0]+95*Math.sin(t*1.55+b[2]),b[1]+53*Math.sin(t*2.05+b[2]*2)];
}
function lineSag() {
  return Math.min(55, Math.max(0,rope.length-Math.hypot(player.x-rope.x,player.y-rope.y))*.6);
}
function batCuts(bx,by) {
  const dx=player.x-rope.x,dy=player.y-rope.y,sag=lineSag();
  const segments=sag>1?8:1;
  let ax=rope.x, ay=rope.y;
  for(let i=1;i<=segments;i++) {
    const t=i/segments;
    const x=rope.x+dx*t, y=rope.y+dy*t+2*sag*t*(1-t);
    const sx=x-ax, sy=y-ay;
    const fraction=clamp(((bx-ax)*sx+(by-ay)*sy)/(sx*sx+sy*sy||1),0,1);
    if(Math.hypot(bx-ax-sx*fraction,by-ay-sy*fraction)<T.batCutRadius) return true;
    ax=x;ay=y;
  }
  return false;
}
function step(dt) {
  time+=dt; lineEventTime=Math.max(0,lineEventTime-dt);
  if (keys.has('Shift')) aim+=T.aimSpeed*dt*(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')));
  const oldX=player.x, oldY=player.y;
  const drag = Math.exp(-(rope?.taut ? T.swingDrag : T.airDrag)*dt);
  player.vx *= drag;
  player.vy *= drag;
  player.vy+=T.gravity*dt;
  player.x+=player.vx*dt; player.y+=player.vy*dt;
  flyHook(dt);
  constrainRope(dt);
  if (player.y<rock(player.x)+8) {
    if (player.y<rock(oldX)+8) {player.x=oldX;player.vx*=.48;}
    player.y=rock(player.x)+8;
    if (player.vy<0) player.vy*=-.18;
  }
  const floor=rock(player.x,true);
  if (floor<389 && player.y>floor-8) {
    if (oldY>floor-7) {player.x=oldX;player.vx*=-.18;player.y=oldY;}
    else {player.y=floor-8;player.vy=Math.min(0,-player.vy*.13);player.vx*=Math.exp(-3*dt);}
  }
  if (rope?.taut && Math.abs(player.vx)>=T.swingReversalSpeed) {
    const direction=Math.sign(player.vx);
    if (swingDirection && direction!==swingDirection) nudges.clear();
    swingDirection=direction;
  }
  for(let i=Math.floor(player.x/CELL)-2;i<=Math.floor(player.x/CELL)+2 && rope;i++) {
    for(const bat of chunk(i).bats) {
      const [x,y]=batPosition(bat,time);
      if(!solid(x,y) && batCuts(x,y)) {
        rope=null;
        setLineEvent('BAT CUT LINE');
        break;
      }
    }
  }
  peak=Math.max(peak,player.x);
  camera=mix(camera,player.x-158,1-Math.exp(-5*dt));
  if (player.y>381 && rock(player.x,true)>=389) finish();
}
function fill(color,x,y,w,h) {
  ctx.fillStyle=color;
  ctx.fillRect(Math.floor(x),Math.floor(y),w,h);
}
function line(color,x,y,a,b) {
  ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(Math.round(x)+.5,Math.round(y)+.5);
  ctx.lineTo(Math.round(a)+.5,Math.round(b)+.5);ctx.stroke();
}
function backdrop(t) {
  fill('#101b28',0,0,W,H);
  for (let layer=0;layer<3;layer++) {
    const speed=[.16,.32,.55][layer], scroll=camera*speed;
    const start=Math.floor(scroll/105)-1;
    for (let i=start;i<start+9;i++) {
      const r=random(i+300+layer*91);
      const x=i*105-scroll, top=20+r()*72, base=235+r()*97;
      const color=['#152837','#1a3240','#203b46'][layer];
      for(let j=0;j<11;j++) {
        const tooth=Math.round((18+r()*52)*Math.sin(j*Math.PI/11));
        fill(color,x+j*10,0,10,top+tooth);
        fill(color,x+j*10,base-tooth/2,10,H);
      }
      if(r()<.63) {
        const fx=x+22+r()*45, height=base-top;
        fill('#254d59',fx,top,layer+4,height);
        for(let j=0;j<8;j++) {
          const y=top+(t*(36+layer*17)+j*33)%height;
          fill(layer===2?'#4d8991':'#37616d',fx+j%3,y,1,10);
        }
      }
      for(let j=0;j<3;j++) {
        const y=(t*(30+layer*19)+r()*300)%300;
        fill('#467984',x+12+j*23,y,1,3);
      }
    }
  }
  fill('#16333d',0,325,W,35);
  for(let i=0;i<56;i++) {
    const x=((i*97+t*(13+i%4)-camera*.51)%690+690)%690-20;
    fill(i%5?'#265661':'#39818a',x,326+i*13%33,8+i%12,1);
  }
}
function terrain(t) {
  const start=Math.floor(camera/CELL), end=Math.floor((camera+W)/CELL);
  for(let x=0;x<W;x+=2) {
    const world=camera+x, ceiling=rock(world), floor=rock(world,true);
    fill('#10121d',x,0,2,ceiling);
    fill('#514052',x,ceiling-4,2,4);
    fill('#2f2638',x,ceiling-10,2,6);
    if(floor<H) {
      fill('#121521',x,floor,2,H-floor);
      fill('#534350',x,floor,2,3);
      fill('#2f2b3a',x,floor+3,2,6);
    }
  }
  for(let i=start;i<=end;i++) {
    const {decor}=chunk(i);
    for(const [offset,a,b] of decor) {
      const world=i*CELL+offset,x=world-camera;
      const roof=rock(world), floor=rock(world,true);
      fill(a>.5?'#282438':'#222130',x,roof*(.2+b*.66),4+b*16,2+a*3);
      if(a>.88) {
        const glint=Math.sin(t*3+b*28)>.67;
        fill('#8d6347',x,roof-13,7,3);fill(glint?'#fff2ac':'#c28a4e',x+2,roof-14,2,2);
      }
      if(a<.21) {
        const y=roof+((t*(32+40*b)+offset)%255);
        fill('#71b4ba',x,y,1,4);
        if(floor<H && y>floor) fill('#101620',x,y,1,4);
      }
      if(floor<H-3 && a>.58) {
        const sway=Math.round(Math.sin(t*2+offset));
        fill('#baa296',x,floor-6,2,6);
        fill('#9f5267',x-3+sway,floor-8,8,3);
        fill('#eaa891',x-1+sway,floor-9,3,2);
      }
    }
  }
}
function foreground(t) {
  const scroll=camera*1.24;
  for(let i=Math.floor(scroll/160)-1;i<=Math.floor((scroll+W)/160)+1;i++) {
    const r=random(i+9000);
    const x=i*160-scroll+r()*55;
    const height=12+r()*25;
    for(let j=0;j<8;j++) {
      fill('#080e18',x+j*5,0,5,height*(1-j/9));
      fill('#090f19',x+55+j*5,H-height*j/8,5,height);
    }
    const y=height+(t*105+i*43%130)%290;
    fill('#8fc9c9',x+4,y,2,5);
  }
}
function hero(t) {
  const x=Math.round(player.x-camera),y=Math.round(player.y);
  const sway=Math.round(Math.sin(t*13)*2);
  const direction=player.vx< -4?-1:1;
  ctx.save();ctx.translate(x,y);ctx.scale(direction,1);
  fill('#080e17',-7,-13,13,24);
  fill('#3f221e',-4,-12,8,4);fill('#cf8858',-3,-10,8,7);
  fill('#e64f4b',-5,-11,11,2);fill('#c83943',-9-sway,-10,5,2);
  fill('#29212b',3,-8,2,1);fill('#dca274',-5,-2,12,4);
  fill('#77835c',-4,-3,8,10);fill('#b2aa69',-4,-2,3,7);
  fill('#2f363a',-4,6,8,4);
  fill('#52646b',-5+sway,9,4,5);fill('#36444e',2-sway,9,4,5);
  fill('#1e2530',-6+sway,13,5,2);fill('#1e2530',2-sway,13,5,2);
  ctx.restore();
}
function render(t) {
  backdrop(t);terrain(t);
  const start=Math.floor(camera/CELL)-1,end=Math.floor((camera+W)/CELL)+1;
  for(let i=start;i<=end;i++) for(const b of chunk(i).bats) {
    const [world,y]=batPosition(b,t),x=world-camera;
    if(solid(world,y)) continue;
    const flap=Math.round(Math.sin(t*20+b[2])*5);
    fill('#311a34',x-9,y+flap,5,3);fill('#61324c',x-5,y-1,10,4);
    fill('#311a34',x+4,y+flap,5,3);fill('#bd6378',x-2,y-3,4,5);
    fill('#ffd09c',x+1,y-1,1,1);
  }
  foreground(t);
  const x=player.x-camera,y=player.y;
  if(rope || shot) {
    const hook=rope||shot, hx=hook.x-camera, hy=hook.y;
    const color=rope?.taut?'#ffd18d':rope?'#dbc2ac':'#fff2cd';
    const sag=rope ? lineSag() : 0;
    if(sag>1) {
      ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(x,y);
      ctx.quadraticCurveTo((x+hx)/2,(y+hy)/2+sag,hx,hy);ctx.stroke();
    } else line(color,x,y,hx,hy);
    fill('#ffe8b1',hx-2,hy-2,4,4);
  }
  if(!rope || keys.has('Shift')) {
    const dx=Math.cos(aim),dy=Math.sin(aim), tx=x+dx*37,ty=y+dy*37;
    for(let j=13;j<32;j+=6) fill('#82c9ba',x+dx*j,y+dy*j,2,2);
    fill('#c6fff0',tx-3,ty,7,1);fill('#c6fff0',tx,ty-3,1,7);
  }
  hero(t);
}
function score() {return Math.floor((peak-79)/10);}
function finish() {
  records.push({seed,distance:score()});
  records.sort((a,b)=>b.distance-a.distance);
  records=records.slice(0,10);
  try {localStorage.setItem('deadfall-scores',JSON.stringify(records));} catch {}
  show('ended');
}
function show(next) {
  mode=next;keys.clear();
  $('panel').hidden=next==='run';
  $('launch').hidden=next==='scores' || next==='pause';
  $('board').hidden=next!=='scores';
  $('back').hidden=next!=='scores' && next!=='pause';
  $('back').textContent=next==='pause'?'Resume':'Back';
  $('scores').hidden=next==='scores';
  $('title').textContent={title:'DEADFALL',ended:'RUN OVER',pause:'PAUSED',scores:'SCORES'}[next]||'';
  $('message').textContent={
    title:'Swing through the cavern. Keep clear of the abyss.',
    ended:`You reached ${score()} m in cave ${seed}.`,
    pause:`Cave ${seed} · ${score()} m`,
    scores:records.length?'Best distances on this browser.':'No completed runs yet.'
  }[next]||'';
  $('play').textContent=next==='ended'?'Start another run':'Start run';
  if(next==='scores') {
    $('board').replaceChildren(...records.map(({seed,distance})=>{
      const li=document.createElement('li');
      li.textContent=`${distance} m · ${seed}`;
      return li;
    }));
  }
}
$('launch').addEventListener('submit',e=>{
  e.preventDefault();
  const value=$('seed').value.trim()||'IRON-87';
  $('seed').value=value;reset(value);show('run');
});
$('shuffle').onclick=()=>{
  $('seed').value=crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase();
  reset($('seed').value);
};
$('scores').onclick=()=>{previousMode=mode==='run'?'pause':mode;show('scores');};
$('back').onclick=()=>show(mode==='pause'?'run':previousMode);
window.addEventListener('keydown',e=>{
  const {key}=e;
  if(key==='Escape') {
    if(mode==='run') show('pause');
    else if(mode==='pause') show('run');
    else if(mode==='scores') show(previousMode);
    return;
  }
  if(mode!=='run' || ![' ','Shift','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(key)) return;
  e.preventDefault();
  keys.add(key);
  if(e.repeat) return;
  if(key===' ') fire();
  if((key==='ArrowLeft'||key==='ArrowRight') && !e.shiftKey && !keys.has('Shift') && !nudges.has(key)) {
    const previousDirection=Math.sign(player.vx);
    player.vx+=key==='ArrowLeft'?-T.nudge:T.nudge;
    // A direct reversal from a nudge cannot replenish that same impulse.
    const direction=Math.sign(player.vx);
    if (rope && direction && direction!==previousDirection) swingDirection=direction;
    nudges.add(key);
  }
});
window.addEventListener('keyup',e=>keys.delete(e.key));
window.addEventListener('blur',()=>{if(mode==='run')show('pause');else keys.clear();});
reset($('seed').value);
let last=performance.now(), accumulator=0;
function frame(now) {
  if(mode==='run') {
    accumulator+=Math.min(.05,(now-last)/1000);
    while(accumulator>=1/120 && mode==='run') {step(1/120);accumulator-=1/120;}
  } else accumulator=0;
  last=now;
  render(mode==='title'?now/1000:time);
  $('distance').textContent=`${score()} m`;
  $('rope').textContent=lineEventTime?lineEvent:rope?(rope.taut?'LINE TAUT':'LINE SLACK'):shot?'HOOK OUT':'READY';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
