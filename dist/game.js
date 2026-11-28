'use strict';

const T = TUNING;
const canvas = document.querySelector('#cave');
const ctx = canvas.getContext('2d');
const lightMask = document.createElement('canvas');
lightMask.width = canvas.width;
lightMask.height = canvas.height;
const lightCtx = lightMask.getContext('2d');
const $ = (id) => document.getElementById(id);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const W = canvas.width, H = canvas.height, CELL = 256;
const LAST_SOLID_LEDGE = 389;
const OPENING_INTERVAL = 7;
const RETICLE_DISTANCE = 37, RETICLE_RADIUS = 3;
const RETICLE_HOLD = .5, RETICLE_FADE = .2;
const FALL_LIMIT = H + RETICLE_DISTANCE + RETICLE_RADIUS + 1;
const BAT_SWAY = 76, BAT_BOB = 34;
const START_X = 90, FEET_OFFSET = 15, BODY_RADIUS = 4;
const MAX_WALK_GRADE = Math.tan(T.maxWalkSlopeDegrees*Math.PI/180);
const keys = new Set();
const touchKeys = new Set();
let touchAiming=false, mobilePortrait=false, mobileDisplay=false;
let reticleFadeAt=-Infinity;
const pressed=(key)=>keys.has(key) || touchKeys.has(key);
let spacePress = null;
let hookHeat=0, hookJammed=false, hookShots=0, nextHeatWarning=0;
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
const mix = (a, b, t) => a + (b - a) * t;
let seed, hash, chunks, player, rope, shot, detachedHooks, camera, peak, aimPitch, facing, pumps, time;
let swingDirection, bufferedPump, pumpTiming, leanDirection, leanUntil, lean;
let soundClock, slideDirection, slickContact, jumpSteerUntil, prone, standAt, slipFallDirection;
let worldTime, hallucinationUntil, pickedMushrooms;
let tremor, nextTremor, tremorRandom, fallingRocks, shatteredRocks, stunUntil;
let mode = 'title', previousMode, lineEvent, lineEventTime, cutFlash, deathEndsAt;
let nextSplashTheme, nextSplashDrip;
let records = [], lastRun;
try {
  const saved = JSON.parse(localStorage.getItem('deadfall-scores'));
  if (Array.isArray(saved)) {
    records=saved.filter(run=>typeof run?.seed==='string' && Number.isFinite(run.distance))
      .map(run=>({...run,bonus:run.bonus??0,points:run.points??run.distance}))
      .sort(compareRuns).slice(0,10);
  }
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
function difficulty(distance) {
  return distance<1000 ? 1 : 1.25+.75*clamp((distance-1000)/1000,0,1);
}
function hasDeepCavern(i) {
  return i*CELL>=START_X+5000 && random(i+0x6a431)()<.36;
}
function chunk(i) {
  if (chunks.has(i)) return chunks.get(i);
  const r = random(i);
  const edge = (n) => 40 + random(n)() * 42;
  const roof = [edge(i), 23+r()*54, 78+r()*29, 16+r()*46, 72+r()*35, 19+r()*44, 62+r()*45, 30+r()*51, edge(i+1)];
  const shelf = r() < .61;
  const floor = shelf ? [480, 475, 373-r()*82, 349-r()*35, 339-r()*111, 318-r()*32, 367-r()*75, 470, 480] : Array(9).fill(480);
  if (i===0) floor.splice(0,floor.length,480,194,194,194,480,480,480,480,480);
  const bats = [];
  const quietChunk = (i+(hash>>>0)%4)%4===0;
  if (i*CELL >= T.batStart && !quietChunk) {
    const batRandom=random(i+0x47d);
    const density = clamp((i*CELL-T.batStart)/T.batRamp,0,1);
    const count = batRandom() < .64 + density*.33 ? 1 + Number(batRandom() < density*.66) : 0;
    // Flights stay inside their own chunk and leave room under the ceiling.
    for (let b=0;b<count;b++) {
      bats.push([i*CELL+88+batRandom()*80, 202+batRandom()*34, batRandom()*Math.PI*2]);
    }
  }
  const decor = Array.from({length:22}, () => [r()*CELL, r(), r()]);
  const slicks=[];
  if (i*CELL>=T.guanoStart && shelf) {
    const guano=random(i+0x9db1);
    for(let j=1;j<7;j++) {
      if(Math.max(floor[j],floor[j+1])>=LAST_SOLID_LEDGE || guano()>.24) continue;
      const start=i*CELL+j*32+3+Math.floor(guano()*6);
      slicks.push({start,end:start+14+Math.floor(guano()*10)});
    }
  }
  const openingGroup=Math.floor(i/OPENING_INTERVAL);
  const openingRandom=random(openingGroup+0x51c8);
  const openingChunk=openingGroup*OPENING_INTERVAL+2+Math.floor(openingRandom()*4);
  const opening=i===openingChunk ? {
    center:60+Math.floor(openingRandom()*136),
    halfWidth:18+Math.floor(openingRandom()*11),
    slant:(openingRandom()-.5)*178,
    depth:255+openingRandom()*102
  } : null;
  const cavernRandom=random(i+0x6a431);
  const deepCavern=hasDeepCavern(i);
  cavernRandom();
  const candidates=deepCavern ? Array.from({length:2},(_,n)=>{
    const offset=48+n*105+cavernRandom()*32;
    const segment=Math.floor(offset/32);
    const ground=mix(floor[segment],floor[segment+1],offset/32-segment);
    const rock={
      x:i*CELL+offset,
      y:100+cavernRandom()*100,
      rx:33+cavernRandom()*18,
      ry:17+cavernRandom()*15,
      foreground:cavernRandom()<.5
    };
    return {rock,ground,allowed:ground>=LAST_SOLID_LEDGE || cavernRandom()<.15};
  }) : [];
  const outcrops=candidates.filter(candidate=>candidate.allowed).map(candidate=>candidate.rock);
  if(candidates.length && !outcrops.length) outcrops.push(candidates[0].rock);
  if(outcrops.length && bats.length) {
    const patrol=random(i+0x5b77);
    // Leave most floating ledges clear and keep the occasional patrol below them.
    bats.length=patrol()<.16 ? 1 : 0;
    if(bats.length) bats[0][1]=Math.max(280,...outcrops.map(rock=>rock.y+rock.ry+BAT_BOB+36));
  }
  const looseRandom=random(i+0x327ac);
  const offset=i===0 ? START_X-29 : 54+Math.floor(looseRandom()*144);
  const segment=Math.floor(offset/32);
  const loose=i===0 || (i>0 && !deepCavern && looseRandom()<T.looseRockChance*difficulty(i*CELL/10) &&
    (!opening || Math.abs(offset-opening.center)>opening.halfWidth+9))
    ? {x:i*CELL+offset,y:mix(roof[segment],roof[segment+1],offset/32-segment)-3,
      height:12+Math.floor(looseRandom()*14),radius:5+Math.floor(looseRandom()*4)}
    : null;
  const floorRandom=random(i+0x53bd1);
  const first=floorRandom()<.5 ? 2 : 3;
  const width=floorRandom()<.5 ? 64 : 96;
  const looseFloor=i>0 && shelf && floorRandom()<T.looseFloorChance
    ? {index:i,start:i*CELL+first*32,end:i*CELL+first*32+width,collapsed:false}
    : null;
  const data = {roof,floor,decor,bats,slicks,opening,loose,looseFloor,deepCavern,outcrops};
  if(bats.length && !outcrops.length && i*CELL>=T.batStart+T.batRamp*.35) {
    const stalks=data.mushroomStalks=stalkPatches(i,floor);
    const red=stalks.find(mushroom=>mushroom.color===redMushroom);
    if(red) {
      const position=i*CELL+clamp(red.world-i*CELL+24,100,168);
      bats.push([position,224,bats[0][2]+Math.PI]);
    }
  }
  chunks.set(i,data);
  return data;
}
function insideFloorSection(section,x) {
  return x>=section.start && x<section.end;
}
function rawFloor(x) {
  const i=Math.floor(x/CELL), p=(x-i*CELL)/32, j=Math.floor(p);
  const {floor}=chunk(i);
  return mix(floor[j],floor[j+1],p-j);
}
function rock(x, floor = false) {
  const i=Math.floor(x/CELL), offset=x-i*CELL;
  const p=offset/32, j=Math.floor(p);
  const {roof,opening,looseFloor,deepCavern}=chunk(i);
  if(floor) return looseFloor?.collapsed && insideFloorSection(looseFloor,x) ? Infinity : rawFloor(x);
  if(deepCavern) {
    const transition=72;
    if(offset<transition && !hasDeepCavern(i-1)) return mix(roof[0],-110,offset/transition);
    if(offset>CELL-transition && !hasDeepCavern(i+1)) return mix(-110,roof[8],(offset-(CELL-transition))/transition);
    return -Infinity;
  }
  if(opening && Math.abs(offset-opening.center)<opening.halfWidth) {
    const depth=opening.halfWidth-Math.abs(offset-opening.center);
    return mix(mix(roof[j],roof[j+1],p-j),-110,Math.min(1,depth/18));
  }
  return mix(roof[j],roof[j+1],p-j);
}
function solid(x,y) {
  const floor = rock(x,true);
  return y <= rock(x) || (floor < LAST_SOLID_LEDGE && y >= floor);
}
function outcropBounds(rock,x) {
  const dx=x-rock.x;
  if(Math.abs(dx)>=rock.rx) return null;
  const edge=Math.abs(dx)/rock.rx;
  const taper=Math.max(0,(edge-.72)/.28);
  const ridge=Math.sin(dx*.11+rock.x)*2+Math.sin(dx*.23)*1.5;
  const top=rock.y-rock.ry*.55+ridge+taper*rock.ry*.55;
  const bottom=rock.y+rock.ry+Math.round(Math.sin(dx*.13+rock.x*.03)*4)-taper*rock.ry*.65;
  return {top,bottom};
}
function nearbyOutcrops(x) {
  const index=Math.floor(x/CELL);
  return [...chunk(index-1).outcrops,...chunk(index).outcrops,...chunk(index+1).outcrops];
}
function outcropAt(x,y) {
  return nearbyOutcrops(x).find(rock=>{
    const bounds=outcropBounds(rock,x);
    return bounds && y>=bounds.top && y<=bounds.bottom;
  }) || null;
}
function hookSolid(x,y) {
  return solid(x,y) || Boolean(outcropAt(x,y));
}
function reset(value) {
  hookHeat=0; hookJammed=false; hookShots=0; nextHeatWarning=0;
  reticleFadeAt=-Infinity;
  seed = value;
  hash = hashSeed(seed);
  chunks = new Map();
  player = {x:START_X,y:rock(START_X,true)-FEET_OFFSET,vx:0,vy:0};
  rope = null;
  shot = null;
  detachedHooks=[];
  resetPumpTiming();
  slideDirection=0;
  prone=false; standAt=0; slipFallDirection=1;
  slickContact=null;
  jumpSteerUntil=0;
  worldTime=hallucinationUntil=stunUntil=0;
  tremor=null;
  fallingRocks=[];
  shatteredRocks=[];
  tremorRandom=random(0x609b);
  nextTremor=T.firstTremor;
  pickedMushrooms=new Set();
  soundClock={drip:.75,waterDrip:0,rockfall:8+Math.random()*9,bat:0,reel:0,aim:0,stride:0};
  camera = START_X-158; peak = START_X; aimPitch = -0.55; facing = 1; pumps = new Set(); swingDirection = 0; bufferedPump = null; leanDirection = leanUntil = lean = 0; time = 0; cutFlash=null; setLineEvent('');
}
function setLineEvent(label) {
  lineEvent = label;
  lineEventTime = label ? 1.5 : 0;
}
function aimHeading() {
  return facing===1 ? aimPitch : Math.PI-aimPitch;
}
function fire() {
  if(time<stunUntil || (prone && !rope)) return;
  bufferedPump = null;
  if (rope || shot) {
    setLineEvent(rope ? 'LINE RELEASED' : 'SHOT CANCELED');
    caveAudio.play(rope ? 'release' : 'cancel');
    rope = shot = null;
    return;
  }
  if(hookJammed) {
    caveAudio.play('jam');
    setLineEvent('HOOK OVERHEATED');
    return;
  }
  hookShots++;
  hookHeat=Math.min(1,hookHeat+T.hookHeatPerShot);
  if(hookHeat>=.999) hookJammed=true;
  setLineEvent('');
  const heading=aimHeading();
  caveAudio.play('fire');
  shot = {x:player.x,y:player.y,dx:Math.cos(heading),dy:Math.sin(heading),distance:0};
}
function hookImpact(x,y,targetX,targetY) {
  const steps=Math.max(1,Math.ceil(Math.hypot(targetX-x,targetY-y)/2));
  for(let i=1;i<=steps;i++) {
    let blocked=i/steps;
    if(!hookSolid(mix(x,targetX,blocked),mix(y,targetY,blocked))) continue;
    let clear=(i-1)/steps;
    for(let j=0;j<5;j++) {
      const mid=(clear+blocked)/2;
      if(hookSolid(mix(x,targetX,mid),mix(y,targetY,mid))) blocked=mid;
      else clear=mid;
    }
    return {x:mix(x,targetX,blocked),y:mix(y,targetY,blocked),
      clearX:mix(x,targetX,clear),clearY:mix(y,targetY,clear)};
  }
  return null;
}
function detachShot(impact=null) {
  const hook={...shot,angle:Math.atan2(shot.dy,shot.dx),fallenLine:null,vy:0,restTime:0};
  if(impact) dropDetachedHook(hook,impact);
  detachedHooks.push(hook);
  shot=null;
  setLineEvent('LINE EXHAUSTED');
}
function flyHook(dt) {
  if(!shot) return;
  const distance=Math.min(T.hookSpeed*dt,H-shot.distance);
  const targetX=shot.x+shot.dx*distance, targetY=shot.y+shot.dy*distance;
  const impact=hookImpact(shot.x,shot.y,targetX,targetY);
  if(impact) {
    const {x,y}=impact;
    if(x<camera || x>=camera+W || y<0 || y>=H) {
      shot.distance+=Math.hypot(impact.clearX-shot.x,impact.clearY-shot.y);
      detachShot(impact);
      return;
    }
    const length = Math.hypot(x-player.x,y-player.y);
    caveAudio.play('latch',(x-player.x)/320);
    rope = {x,y,length:Math.max(T.minimumLine,length),taut:false,clawAngle:Math.atan2(shot.dy,shot.dx),attachedAt:time};
    prone=false;
    standAt=0;
    slideDirection=0;
    slickContact=null;
    pumps.clear();
    bufferedPump = null;
    resetPumpTiming();
    swingDirection = Math.sign(player.vx);
    shot = null;
    return;
  }
  shot.x=targetX;
  shot.y=targetY;
  shot.distance += distance;
  if(shot.distance>=H) detachShot();
}
function rockFloorAt(x) {
  let floor=Infinity;
  for (const offset of [-BODY_RADIUS,0,BODY_RADIUS]) {
    const height=rock(x+offset,true);
    if(height<LAST_SOLID_LEDGE) floor=Math.min(floor,height-FEET_OFFSET);
  }
  return floor;
}
function outcropPlayerBounds(outcrop,x) {
  let top=Infinity,bottom=-Infinity;
  for(const offset of [-BODY_RADIUS,0,BODY_RADIUS]) {
    const bounds=outcropBounds(outcrop,x+offset);
    if(!bounds) continue;
    top=Math.min(top,bounds.top-FEET_OFFSET);
    bottom=Math.max(bottom,bounds.bottom+8);
  }
  return top<Infinity ? {top,bottom} : null;
}
function floorAt(x,fromY=player.y,fromX=x) {
  let floor=rockFloorAt(x);
  for(const outcrop of nearbyOutcrops(x)) {
    const bounds=outcropPlayerBounds(outcrop,x);
    const previous=fromX===x ? bounds : outcropPlayerBounds(outcrop,fromX);
    if(bounds && fromY<=(previous ?? bounds).top+.05) floor=Math.min(floor,bounds.top);
  }
  const first=Math.floor((x-42)/CELL),last=Math.floor((x+42)/CELL);
  for(let i=first;i<=last;i++) {
    for(const {caps} of shelfMushrooms(i)) {
      for(const cap of caps) {
        const reach=(x-cap.wallX)*cap.side;
        if(cap.overhang<13 || reach<1 || reach>cap.overhang-2) continue;
        const platform=cap.y-cap.depth-FEET_OFFSET;
        // Shelves support a landing from above and let the hero pass underneath.
        if(fromY<=platform+.05) floor=Math.min(floor,platform);
      }
    }
  }
  return floor;
}
function ceilingAt(x,fromY,fromX) {
  let ceiling=Math.max(rock(x-BODY_RADIUS),rock(x),rock(x+BODY_RADIUS))+8;
  for(const outcrop of nearbyOutcrops(x)) {
    const bounds=outcropPlayerBounds(outcrop,x);
    const previous=fromX===x ? bounds : outcropPlayerBounds(outcrop,fromX);
    if(bounds && fromY>=(previous ?? bounds).bottom-.05) ceiling=Math.max(ceiling,bounds.bottom);
  }
  return ceiling;
}
function slickAt(x) {
  return chunk(Math.floor(x/CELL)).slicks.find(({start,end})=>x>=start && x<end) || null;
}
function slickGrade(direction,distance) {
  const x=player.x;
  return (rock(x+direction*distance,true)-rock(x,true))/distance;
}
function onGround() {
  return Math.abs(player.y-floorAt(player.x))<.5;
}
function walkingVelocity(direction,dt) {
  if(!direction) return 0;
  const stride=T.walkSpeed*dt, x=player.x, y=player.y;
  const rise=floorAt(x+direction*stride,y,x)-floorAt(x,y);
  const grade=Math.abs(rise)/stride;
  if(!Number.isFinite(grade) || grade>=MAX_WALK_GRADE-1e-8) return direction*T.walkSpeed;
  const path=Math.hypot(1,grade);
  const surfaceSpeed=T.walkSpeed*(1-T.walkSlopePenalty*grade/path);
  return direction*surfaceSpeed/path;
}
function sweepPlayer(fromX,fromY,toX,toY,followFloor=false,walking=false) {
  const steps=Math.max(1,Math.ceil(Math.max(Math.abs(toX-fromX),Math.abs(toY-fromY))/2));
  const dx=(toX-fromX)/steps,dy=(toY-fromY)/steps;
  let x=fromX,y=fromY, blockedX=false, blockedY=false;
  for(let i=0;i<steps;i++) {
    const nextX=blockedX ? x : x+dx;
    const nextY=fromY+dy*(i+1);
    const bottom=floorAt(nextX,y,x), top=ceilingAt(nextX,y,x);
    const travel=Math.abs(nextX-x);
    const rise=y-bottom;
    const following=followFloor && dy>=0 && Math.abs(y-floorAt(x,y))<.5;
    const canClimb=following && travel>0 && rise<travel*MAX_WALK_GRADE-1e-8;
    const sideBlocked=travel>0 && nearbyOutcrops(nextX).some(outcrop=>{
      const bounds=outcropPlayerBounds(outcrop,nextX);
      const previous=outcropPlayerBounds(outcrop,x);
      return bounds && !previous && y>bounds.top+.05 && y<bounds.bottom-.05;
    });
    if(sideBlocked || bottom<top || (nextY>bottom && rise>.05 && !canClimb) || (nextY<top && y<top-.05)) {
      blockedX=true;
    } else {
      x=nextX;
    }
    const floor=x===nextX?bottom:floorAt(x,y);
    const ceiling=x===nextX?top:ceilingAt(x,y,x);
    const canDescend=walking && travel>0 && floor-y<travel*MAX_WALK_GRADE-1e-8;
    if (following && (floor-y<=travel+.05 || canDescend)) {
      y=floor;
      blockedY=true;
    } else {
      y=clamp(nextY,ceiling,floor);
      if(y!==nextY) blockedY=true;
    }
  }
  player.x=x;player.y=y;
  if(blockedX) player.vx=0;
  if(blockedY && player.vy*(toY-fromY)>0) player.vy=0;
  return blockedX;
}

function holdingAim() {
  return false;
}
function aimKey(key) {
  return keys.has(key) && !spacePress.preHeldArrows.has(key);
}
function ropePath() {
  const points=[{x:rope.x,y:rope.y},{x:player.x,y:player.y}];
  // Split obstructed segments at the terrain point furthest into the line.
  for(let pass=0;pass<16;pass++) {
    let inserted=false;
    for(let i=0;i<points.length-1;i++) {
      const a=points[i],b=points[i+1],dx=b.x-a.x;
      if(Math.abs(dx)<2) continue;
      const count=Math.ceil(Math.abs(dx)/2);
      let best=null,penetration=0;
      for(let j=1;j<count;j++) {
        const t=j/count,x=mix(a.x,b.x,t),y=mix(a.y,b.y,t);
        const ceiling=rock(x),floor=rock(x,true);
        const roofDepth=ceiling-y, floorDepth=floor<LAST_SOLID_LEDGE ? y-floor : 0;
        const outcrop=outcropAt(x,y);
        if(outcrop) {
          const {top,bottom}=outcropBounds(outcrop,x);
          const depth=Math.min(y-top,bottom-y);
          if(depth>penetration+.05) {
            penetration=depth;
            best={x,y:y-outcrop.y<0 ? top-1.5 : bottom+1.5};
          }
        }
        if(roofDepth>penetration+.05) {
          penetration=roofDepth;
          best={x,y:ceiling-0+1.5};
        }
        if(floorDepth>penetration+.05) {
          penetration=floorDepth;
          best={x,y:floor-1.5};
        }
      }
      if(best && Math.hypot(best.x-a.x,best.y-a.y)>1 &&
        Math.hypot(best.x-b.x,best.y-b.y)>1) {
        points.splice(i+1,0,best);
        inserted=true;
        break;
      }
    }
    if(!inserted) break;
  }
  return points;
}
function ropeFixedLength(points) {
  let length=0;
  for(let i=1;i<points.length-1;i++) {
    length+=Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);
  }
  return length;
}
function shortRopeStrength(distance) {
  const blend=clamp((distance-T.shortRopeFullDistance)/(T.shortRopeEndDistance-T.shortRopeFullDistance),0,1);
  return 1-blend*blend*(3-2*blend);
}
function constrainRope(dt, aiming) {
  if (!rope) return;
  const points=ropePath();
  const fixed=ropeFixedLength(points);
  const {x,y}=points[points.length-2];
  const length=Math.max(.01,rope.length-fixed);
  const dx=player.x-x, dy=player.y-y, distance=Math.hypot(dx,dy);
  if (distance < .001) return;
  const nx=dx/distance, ny=dy/distance;
  let radial=player.vx*nx+player.vy*ny;
  const reelIn=!aiming && pressed('ArrowUp'), reelOut=!aiming && pressed('ArrowDown');
  const rate=reelIn===reelOut ? 0 : reelIn ? -T.reelIn : T.reelOut;
  rope.length=Math.max(T.minimumLine,fixed+.01,rope.length+rate*dt);
  const activeLength=rope.length-fixed;
  const payingUnderLoad = rate>0 && rope.taut && distance>=length && radial>0;
  const pullingUnderLoad = rate<0 && distance>activeLength;
  const stiffShare=rate>0 && activeLength>distance ? shortRopeStrength(fixed+distance) : 0;
  const payingRadius=payingUnderLoad ? activeLength : mix(distance,activeLength,stiffShare);
  if (payingUnderLoad || pullingUnderLoad || stiffShare>0) {
    const oldRadius=payingUnderLoad ? length : Math.min(distance,length);
    const targetRadius=pullingUnderLoad ? activeLength : payingRadius;
    // Apply the reel boost over time so it stays consistent across physics step sizes.
    const boost = activeLength===length ? 1 : T.reelMomentumPerSecond**dt;
    const tangent=(-player.vx*ny+player.vy*nx)*oldRadius/targetRadius*boost;
    if(stiffShare>0 && radial<0) radial*=1-stiffShare;
    player.vx=-ny*tangent+nx*radial;
    player.vy=nx*tangent+ny*radial;
  }
  if(payingUnderLoad || stiffShare>0) {
    player.x=x+nx*payingRadius;
    player.y=y+ny*payingRadius;
  }
  rope.taut=distance>=activeLength || payingUnderLoad || stiffShare===1;
  if (!rope.taut) return;
  player.x=x+nx*activeLength; player.y=y+ny*activeLength;
  if (radial>0) {
    player.vx-=nx*radial;
    player.vy-=ny*radial;
  }
}
function batPosition(b,t) {
  return [b[0]+BAT_SWAY*Math.sin(t*1.55+b[2]),b[1]+BAT_BOB*Math.sin(t*2.05+b[2]*2)];
}
function ropeTouches(bx,by,radius) {
  const points=ropePath();
  for(let i=1;i<points.length;i++) {
    const a=points[i-1],b=points[i],dx=b.x-a.x,dy=b.y-a.y;
    const t=clamp(((bx-a.x)*dx+(by-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
    if(Math.hypot(bx-a.x-dx*t,by-a.y-dy*t)<radius) return true;
  }
  return false;
}
function checkBatCuts() {
  if (!rope) return;
  const margin=BAT_SWAY+T.batCutRadius;
  const start=Math.max(Math.ceil(T.batStart/CELL),Math.floor((Math.min(rope.x,player.x)-margin)/CELL));
  const end=Math.floor((Math.max(rope.x,player.x)+margin)/CELL);
  for(let i=start;i<=end;i++) {
    for(const bat of chunk(i).bats) {
      const [x,y]=batPosition(bat,worldTime);
      if(!solid(x,y) && ropeTouches(x,y,T.batCutRadius)) {
        cutRope(x,y,'BAT CUT LINE');
        return;
      }
    }
  }
}
function cutRope(x,y,message) {
  rope=null;
  bufferedPump=null;
  cutFlash={x,y,at:worldTime};
  caveAudio.play('cut',(x-player.x)/320);
  setLineEvent(message);
}
function collapseFloor(section) {
  const {index,start,end}=section;
  const geology=chunk(index);
  if(rope && insideFloorSection(section,rope.x) && rope.y>=rawFloor(rope.x)) {
    cutRope(rope.x,rope.y,'LEDGE COLLAPSED');
  }
  geology.mushroomStalks=stalkMushrooms(index).filter(m=>!insideFloorSection(section,m.world));
  geology.mushroomShelves=shelfMushrooms(index).map(m=>({
    ...m,caps:m.caps.filter(cap=>!insideFloorSection(section,cap.wallX))
  })).filter(m=>m.caps.length>0);
  section.collapsed=true;
  const x=(start+end)*.5;
  const distance=Math.abs(player.x-x);
  if(distance<460) caveAudio.play('stoneCrash',(x-player.x)/460,1-distance/575);
}
function updateTremor(dt) {
  if(!tremor && worldTime>=nextTremor) {
    const sections=[];
    const first=Math.floor(camera/CELL), last=Math.floor((camera+W)/CELL);
    for(let i=first;i<=last;i++) {
      const {looseFloor}=chunk(i);
      if(looseFloor && !looseFloor.collapsed && looseFloor.start>=camera && looseFloor.end<=camera+W) {
        sections.push(looseFloor);
      }
    }
    tremor={dropAt:worldTime+T.tremorWarning,released:false,sections};
    nextTremor=worldTime+(T.tremorInterval+T.tremorVariance*tremorRandom())/difficulty(score());
    caveAudio.play('tremor');
    setLineEvent('TREMOR');
  }
  if(tremor && !tremor.released && worldTime>=tremor.dropAt) {
    for(let i=Math.floor((camera-160)/CELL);i<=Math.floor((camera+W+160)/CELL);i++) chunk(i);
    for(const {loose} of chunks.values()) {
      if(!loose || loose.fallen) continue;
      loose.fallen=true;
      if(loose.x>=camera-W && loose.x<=camera+W*2) fallingRocks.push({...loose,speed:30});
    }
    for(const section of tremor.sections) collapseFloor(section);
    tremor.released=true;
  }
  if(tremor && worldTime>=tremor.dropAt+T.tremorTail) tremor=null;

  shatteredRocks=shatteredRocks.filter(impact=>worldTime-impact.at<.75);
  fallingRocks=fallingRocks.filter(piece=>{
    piece.speed+=T.debrisGravity*dt;
    piece.y+=piece.speed*dt;
    const {x,y,radius,height}=piece;
    const middle=y+height*.5;
    if(y>H+40) return false;
    if(solid(x,y+height)) {
      const ground=rock(x,true);
      const r=random(Math.floor(x)+0x7d02);
      const fragments=Array.from({length:12},()=>({
        vx:(r()-.5)*180, vy:-(30+r()*105), size:2+Math.floor(r()*4),
        offset:(r()-.5)*radius*2
      }));
      shatteredRocks.push({x,y:ground,at:worldTime,fragments});
      const distance=Math.abs(player.x-x);
      if(distance<460) caveAudio.play('stoneCrash',(x-player.x)/460,1-distance/575);
      return false;
    }
    if(Math.abs(player.x-x)<radius+BODY_RADIUS &&
       y<=player.y+FEET_OFFSET && y+height>=player.y-9 && time>=stunUntil) {
      if(rope) cutRope(x,middle,'HIT BY DEBRIS');
      shot=null;
      stunUntil=time+T.debrisStun;
      player.vy=Math.max(70,player.vy);
      setLineEvent('HIT BY DEBRIS');
      caveAudio.play('stoneHit');
      return false;
    }
    if(rope && ropeTouches(x,middle,Math.max(radius,height*.44))) cutRope(x,middle,'DEBRIS CUT LINE');
    return true;
  });
}
function resetPumpTiming() {
  pumpTiming={turn:0,lastTurn:-2,streak:0,until:-1};
}
function applyPump(direction) {
  const path=ropePath(), pivot=path[path.length-2];
  const dx=player.x-pivot.x, dy=player.y-pivot.y;
  const radius=Math.hypot(dx,dy)||1;
  const side=dy<0?-1:1;
  const tx=dy/radius*side, ty=-dx/radius*side;
  const tangentSpeed=player.vx*tx+player.vy*ty;
  if(direction*tangentSpeed < -1e-8) return;
  const boost=1-clamp(Math.abs(tangentSpeed)/T.pumpBoostSpeed,0,1);
  let multiplier=1;
  if (direction===swingDirection && time<=pumpTiming.until && pumpTiming.lastTurn!==pumpTiming.turn) {
    const consecutive=pumpTiming.lastTurn===pumpTiming.turn-1;
    pumpTiming.streak=consecutive ? Math.min(T.pumpStreakLimit,pumpTiming.streak+1) : 1;
    pumpTiming.lastTurn=pumpTiming.turn;
    multiplier=T.pumpTurnBoost+(pumpTiming.streak-1)*T.pumpStreakBoost;
  }
  const anchorDistance=ropeFixedLength(path)+radius;
  const shortRopeBoost=1+T.shortRopePumpBonus*shortRopeStrength(anchorDistance);
  const impulse=direction*mix(T.pump,T.maxPump,boost)*multiplier*shortRopeBoost;
  const previousDirection=Math.sign(player.vx);
  player.vx+=tx*impulse;
  player.vy+=ty*impulse;
  const nextDirection=Math.sign(player.vx);
  // An impulse-induced reversal keeps the current pump allowance.
  if(nextDirection && nextDirection!==previousDirection) swingDirection=nextDirection;
  pumps.add(direction);
  caveAudio.play('pump',direction*.2,multiplier>1 ? 1.2 : .85);
  leanDirection=-direction;
  leanUntil=time+T.pumpPoseTime;
}
function requestPump(direction) {
  const speed=Math.abs(player.vx);
  const approachingTurn=rope.taut && direction===-swingDirection &&
    speed<=T.pumpBufferSpeed && (player.x-rope.x)*swingDirection>0;
  if (approachingTurn && (speed>=T.swingReversalSpeed || pumps.has(direction))) {
    bufferedPump={direction, expires:time+T.pumpBufferTime};
    caveAudio.play('readyPump',direction*.2);
    leanDirection=-direction;
    leanUntil=time+T.pumpPoseTime;
  } else if (!pumps.has(direction)) {
    applyPump(direction);
  }
}
function face(direction) {
  if (facing===direction) return;
  facing=direction;
  caveAudio.play('turn',direction*.18);
}
function steerJump(direction) {
  if (!direction || rope || player.vy>=0 || time>=jumpSteerUntil) return;
  player.vx=direction*T.walkSpeed;
  face(direction);
}
function jump() {
  if(time<stunUntil || prone || slideDirection || !onGround() || player.vy<0) return;
  player.vy=-T.jumpSpeed;
  jumpSteerUntil=time+T.jumpSteerWindow;
  if(!holdingAim()) steerJump(Number(pressed('ArrowRight'))-Number(pressed('ArrowLeft')));
  caveAudio.play('jump');
}
function moveDirection(direction) {
  if(time<stunUntil || prone) return;
  if(rope) requestPump(direction);
  else steerJump(direction);
}
function updateRunAudio(oldX,oldY,grounded,fallSpeed,previousLength) {
  const landed=onGround();
  if (landed && !grounded && fallSpeed>35) {
    caveAudio.play('land',0,clamp(fallSpeed/180,.44,1));
  }
  if (landed && grounded && !rope && !slideDirection) {
    soundClock.stride+=Math.hypot(player.x-oldX,player.y-oldY);
    if (soundClock.stride>=21) {
      caveAudio.play('walk',facing*.14);
      soundClock.stride-=21;
    }
  } else soundClock.stride=0;

  if (rope && time>=soundClock.reel && Math.abs(rope.length-previousLength)>.1) {
    caveAudio.play(rope.length<previousLength?'reelIn':'reelOut');
    soundClock.reel=time+.095;
  }
  if (worldTime>=soundClock.drip) {
    caveAudio.play('drip',Math.random()*1.6-.8,.65+Math.random()*.35);
    soundClock.drip=worldTime+.95+Math.random()*2.25;
  }
  if (worldTime>=soundClock.rockfall) {
    caveAudio.play('rockfall',Math.random()*1.8-.9,.53+Math.random()*.25);
    soundClock.rockfall=worldTime+12+Math.random()*19;
  }
  if (worldTime<soundClock.bat) return;
  const range=300;
  soundClock.bat=worldTime+.25;
  let nearest=null;
  let closest=range;
  const margin=range+BAT_SWAY;
  const start=Math.max(Math.ceil(T.batStart/CELL),Math.floor((player.x-margin)/CELL));
  const end=Math.floor((player.x+margin)/CELL);
  for(let i=start;i<=end;i++) {
    for(const bat of chunk(i).bats) {
      const [x,y]=batPosition(bat,worldTime);
      const distance=Math.hypot(x-player.x,y-player.y);
      if(distance<closest && !solid(x,y)) {
        closest=distance;
        nearest=x;
      }
    }
  }
  if (nearest!==null) {
    caveAudio.play('bat',(nearest-player.x)/range*1.5,1.15-closest/range*.75);
    soundClock.bat=worldTime+.64+closest/range*.85;
  }
}
function foregroundWaterfalls(minX,maxX) {
  const falls=[];
  const span=1536;
  for(let i=Math.floor(minX/span)-1;i<=Math.floor(maxX/span);i++) {
    if(i<0) continue;
    const r=random(i+0x743d);
    const x=i*span+580+r()*650;
    const width=20+Math.floor(r()*18);
    if(x+width<minX || x>maxX) continue;
    falls.push({x,width,top:0,bottom:rock(x+width/2,true)});
  }
  return falls;
}
function inWaterfall(x,y,fall) {
  return x>=fall.x && x<=fall.x+fall.width && y>=fall.top && y<fall.bottom;
}
function heatColor(color) {
  const amount=Math.sqrt(clamp(hookHeat,0,1));
  const value=parseInt(color.slice(1),16);
  const r=Math.round(mix(value>>16,255,amount));
  const g=Math.round(mix(value>>8&255,45,amount));
  const b=Math.round(mix(value&255,26,amount));
  return `rgb(${r},${g},${b})`;
}
function paintForegroundWaterfalls(t) {
  for(const fall of foregroundWaterfalls(camera,camera+W)) {
    const x=fall.x-camera;
    const bottom=Math.min(H,fall.bottom);
    ctx.save();
    ctx.globalAlpha=.38;
    ctx.beginPath();
    ctx.rect(x,fall.top,fall.width,Math.max(0,bottom-fall.top));
    ctx.clip();
    fill('#497d8d',x,fall.top,fall.width,bottom-fall.top);
    for(let j=2;j<fall.width;j+=5) {
      const y=fall.top+((t*135+j*31)%(bottom-fall.top+40))-20;
      fill('#b1e0df',x+j,y,2,15+j%9);
    }
    ctx.restore();
  }
}
function detachedLineVisible(a,b=a) {
  const margin=16;
  return Math.max(a.x,b.x)>=camera-margin && Math.min(a.x,b.x)<=camera+W+margin &&
    Math.max(a.y,b.y)>=-margin && Math.min(a.y,b.y)<=H+margin;
}
function dropDetachedHook(hook,impact) {
  hook.x=impact.clearX;
  hook.y=impact.clearY;
  const segments=Math.max(1,Math.ceil(hook.distance/16));
  const start=Math.min(4,hook.distance);
  // Leave the line along the shot's path and drop each point in place.
  hook.fallenLine=Array.from({length:segments+1},(_,i)=>{
    const length=mix(start,hook.distance,i/segments);
    return {x:hook.x-hook.dx*length,y:hook.y-hook.dy*length,vy:0,resting:false};
  });
  hook.lineRestTime=0;
}
function advanceDetachedHook(hook,dt) {
  if(!hook.fallenLine) {
    const targetX=hook.x+hook.dx*T.hookSpeed*dt, targetY=hook.y+hook.dy*T.hookSpeed*dt;
    const impact=hookImpact(hook.x,hook.y,targetX,targetY);
    if(impact) {
      dropDetachedHook(hook,impact);
      return true;
    }
    hook.x=targetX;
    hook.y=targetY;
    return detachedLineVisible(hook,{x:hook.x-hook.dx*hook.distance,y:hook.y-hook.dy*hook.distance});
  }

  if(hook.restTime>0) {
    hook.restTime+=dt;
  } else if(hook.y<=H+16) {
    hook.vy+=T.gravity*dt;
    const targetY=hook.y+hook.vy*dt;
    const impact=hookImpact(hook.x,hook.y,hook.x,targetY);
    hook.y=impact ? impact.clearY : targetY;
    if(impact) hook.restTime=dt;
  }

  for(const [i,point] of hook.fallenLine.entries()) {
    if(point.resting || point.y>H+16) continue;
    point.vy+=T.gravity*(.85+.24*Math.sin(i*.63))*dt;
    const targetY=point.y+point.vy*dt;
    const impact=hookImpact(point.x,point.y,point.x,targetY);
    point.y=impact ? impact.clearY : targetY;
    point.resting=Boolean(impact);
  }
  if(hook.fallenLine.every(point=>point.resting || point.y>H+16)) hook.lineRestTime+=dt;
  return (hook.restTime<.35 && detachedLineVisible(hook)) ||
    (hook.lineRestTime<.35 && hook.fallenLine.some((point,i,points)=>detachedLineVisible(point,points[i-1])));
}
function step(dt) {
  detachedHooks=detachedHooks.filter(hook=>advanceDetachedHook(hook,dt));
  if(!shot) hookHeat=Math.max(0,hookHeat-T.hookCoolingRate*dt);
  if(hookJammed && hookHeat<=T.hookRecoveryHeat) hookJammed=false;
  if(hookHeat>=.6 && time>=nextHeatWarning) {
    caveAudio.play('heat',0,(hookHeat-.5)*2);
    nextHeatWarning=time+.8;
  }
  const tilt=Number(pressed('s'))-Number(pressed('w'));
  aimPitch=(aimPitch+T.aimSpeed*dt*tilt)%(2*Math.PI);
  const hook=rope||shot;
  const falls=foregroundWaterfalls(Math.min(player.x,hook?.x??player.x)-T.hookSpeed*dt,
    Math.max(player.x,hook?.x??player.x)+T.hookSpeed*dt);
  if(hook && falls.some(fall=>inWaterfall(hook.x,hook.y,fall) ||
    (shot && inWaterfall(hook.x+hook.dx*T.hookSpeed*dt,hook.y+hook.dy*T.hookSpeed*dt,fall)))) {
    hookHeat=Math.max(0,hookHeat-T.waterfallCooling*dt);
  }
  if(!rope && falls.some(fall=>inWaterfall(player.x,player.y,fall))) {
    player.vy+=T.waterfallDownforce*dt;
  }
  const worldStep=dt*(time<hallucinationUntil ? .5 : 1);
  worldTime+=worldStep;
  time+=dt; lineEventTime=Math.max(0,lineEventTime-dt);
  const grounded=onGround();
  const heldAim=holdingAim();
  const leanTarget=!heldAim && time<leanUntil ? leanDirection : 0;
  lean=mix(lean,leanTarget,1-Math.exp(-T.pumpPoseResponse*dt));
  const horizontal=Number(pressed('ArrowRight'))-Number(pressed('ArrowLeft'));
  if (heldAim) {
    const tilt=Number(aimKey('ArrowDown'))-Number(aimKey('ArrowUp'));
    const turn=Number(aimKey('ArrowRight'))-Number(aimKey('ArrowLeft'));
    if (tilt || turn) spacePress.aimed=true;
    const pitch=clamp(aimPitch+T.aimSpeed*dt*tilt,-Math.PI/2,Math.PI/2);
    if (pitch!==aimPitch && time>=soundClock.aim) {
      caveAudio.play('aim',facing*.12);
      soundClock.aim=time+.13;
    }
    aimPitch=pitch;
    if(turn) face(turn);
  }
  if(prone && !slideDirection && grounded) {
    if(!standAt) standAt=time+T.slipRecovery;
    if(time>=standAt) {prone=false;standAt=0;}
  }
  let walking=false;
  if (grounded && !rope && player.vy>=0 && !slideDirection) {
    const walk=heldAim || time<stunUntil || prone ? 0 : horizontal;
    const slick=Math.abs(player.y-rockFloorAt(player.x))<.5 ? slickAt(player.x) : null;
    if(walk) {
      face(walk);
      if(slick) {
        const grade=slickGrade(walk,T.walkSpeed*dt);
        if(Math.abs(grade)>T.guanoSlideGrade+1e-8) {
          slideDirection=grade>0 ? walk : -walk;
        } else if(slick!==slickContact) {
          slideDirection=walk;
        }
        if(slideDirection) {
          prone=true; standAt=0;
          slipFallDirection=grade>0 ? -walk : walk;
          caveAudio.play('slip',slideDirection*.25);
        }
      }
      slickContact=slick;
    } else if(!slick) slickContact=null;
    walking=Boolean(walk && !slideDirection);
    player.vx=walkingVelocity(walk,dt);
  }
  if (slideDirection && grounded) {
    if(slickAt(player.x)===slickContact && slickGrade(slideDirection,T.slideSpeed*dt)<-T.guanoSlideGrade-1e-8) {
      slideDirection=-slideDirection;
    }
    player.vx=slideDirection*T.slideSpeed;
  }
  const oldX=player.x, oldY=player.y;
  const drag = Math.exp(-(rope?.taut ? T.swingDrag : T.airDrag)*dt);
  player.vx *= drag;
  player.vy *= drag;
  player.vy+=T.gravity*dt;
  const fallSpeed=player.vy;
  const previousLength=rope?.length;
  let nextX=oldX+player.vx*dt;
  let reachedSlickEnd=false;
  if(slideDirection) {
    const edge=slideDirection>0 ? slickContact.end+BODY_RADIUS+T.slideBeyondGuano : slickContact.start-BODY_RADIUS-T.slideBeyondGuano-.001;
    reachedSlickEnd=(nextX-edge)*slideDirection>=0;
    if(reachedSlickEnd) nextX=edge;
  }
  const hitWall=sweepPlayer(oldX,oldY,nextX,oldY+player.vy*dt,grounded,walking || Boolean(slideDirection));
  flyHook(dt);
  if (rope) {
    const beforeX=player.x,beforeY=player.y;
    constrainRope(dt,heldAim && spacePress.aimed);
    if(player.x!==beforeX || player.y!==beforeY) {
      sweepPlayer(beforeX,beforeY,player.x,player.y);
      // Rock can block reeling. Keep enough line to reach the hero on this side.
      const path=ropePath();
      const pivot=path[path.length-2];
      rope.length=Math.max(rope.length,ropeFixedLength(path)+Math.hypot(player.x-pivot.x,player.y-pivot.y));
    }
  }
  const stillGrounded=onGround();
  if(slideDirection && (hitWall || !stillGrounded || reachedSlickEnd)) {
    slideDirection=0;
    if(stillGrounded && !rope) player.vx=0;
    slickContact=stillGrounded ? slickAt(player.x) : null;
  }
  if (rope && stillGrounded) player.vx*=Math.exp(-3*dt);
  if (bufferedPump && time>bufferedPump.expires) bufferedPump=null;
  if (rope?.taut && !grounded && swingDirection && time>=leanUntil &&
      Math.abs(player.x-rope.x)<2 && Math.hypot(player.vx,player.vy)<3) {
    pumps.clear();
    swingDirection=0;
    resetPumpTiming();
  }
  if (rope?.taut && Math.abs(player.vx)>=T.swingReversalSpeed) {
    const direction=Math.sign(player.vx);
    const reversed=swingDirection && direction!==swingDirection;
    swingDirection=direction;
    if (reversed) {
      pumps.clear();
      pumpTiming.turn++;
      pumpTiming.until=time+T.pumpTurnWindow;
      if (bufferedPump?.direction===direction) applyPump(direction);
      bufferedPump=null;
    }
  }
  touchRedMushroom(oldX,oldY);
  checkBatCuts();
  updateTremor(worldStep);
  updateRunAudio(oldX,oldY,grounded,fallSpeed,previousLength);
  peak=Math.max(peak,player.x);
  camera=mix(camera,player.x-158,1-Math.exp(-5*dt));
  if (player.y>=FALL_LIMIT) finish();
}
function fill(color,x,y,w,h) {
  ctx.fillStyle=color;
  ctx.fillRect(Math.floor(x),Math.floor(y),w,h);
}
function line(color,x,y,a,b) {
  ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(Math.round(x)+.5,Math.round(y)+.5);
  ctx.lineTo(Math.round(a)+.5,Math.round(b)+.5);ctx.stroke();
}
function mineralShift(t) {
  return Math.sin(t*1.14)*31+Math.sin(t*.53+1)*17;
}
function tripColor(base,hue,light,strength) {
  if(!strength) return base;
  const h=((hue%360)+360)%360/30;
  const chroma=.61*Math.min(light,1-light);
  const rgb=Number.parseInt(base.slice(1),16);
  const channels=[0,8,4].map((offset,index)=>{
    const k=(offset+h)%12;
    const psychedelic=(light-chroma*Math.max(-1,Math.min(k-3,9-k,1)))*255;
    const normal=(rgb>>(16-index*8))&255;
    return Math.round(mix(normal,psychedelic,strength*.72));
  });
  return `rgb(${channels.join(',')})`;
}
function waterFlow(index,x,bottom,visibleTop) {
  const r=random(index+0x68a3);
  const style=r();
  const kind=style<.34?'cascade':style<.69?'stream':'drips';
  const width=kind==='cascade'?23+Math.floor(r()*20):kind==='stream'?5+Math.floor(r()*6):22+Math.floor(r()*25);
  return {kind,x,top:-12,visibleTop,bottom,width,phase:r()};
}
function paintWaterFlow(flow,t,strength=0) {
  const {kind,x,top,bottom,width,phase}=flow;
  const left=x-width/2;
  const height=bottom-top;
  const hue=175+mineralShift(t);
  const body=tripColor('#396675',hue,.39,strength);
  const streak=tripColor('#63939b',hue+69,.62,strength);
  if(kind==='drips') {
    for(let i=0;i<17;i++) {
      const lane=(i*37+phase*29)%width;
      const life=(t*(.48+i%4*.09)+i*.173+phase)%1;
      const y=top+life*life*height;
      const length=Math.min(2+Math.floor(life*4),bottom-y);
      fill(i%5===0?'#acd9d4':strength?streak:'#61929a',left+lane,y,1,length);
      if(life>.94) fill('#7faab2',left+lane-2,bottom-2,4,1);
    }
    return;
  }
  const wide=kind==='cascade';
  fill('#294b58',left-2,top,width+4,height);
  fill(body,left,top,width,height);
  for(let i=2;i<width;i+=wide?4:2) {
    fill(i%3===0?'#315564':'#4c7e87',left+i,top,wide?2:1,height);
  }
  const streaks=wide?31:12;
  for(let j=0;j<streaks;j++) {
    const y=top+(t*(wide?111:88)+j*39+phase*100)%height;
    fill(j%3?streak:'#9cc6c9',left+(j*13)%width,y,1,Math.min(9+j%11,bottom-y));
  }
  for(let j=0;j<(wide?18:8);j++) {
    const travel=(t*.7+j*.13)%1;
    const sprayX=left+(j*9)%width+(j%2?-1:1)*travel*(6+j*2);
    fill('#66939a',sprayX,bottom-3-Math.sin(travel*Math.PI)*(4+j%5),2,1);
  }
}
function spire(offset,center,width) {
  const slope=Math.max(0,1-Math.abs(offset-center)/width);
  return slope*slope;
}
function paintDriftingForm(x,y,t,phase,size) {
  for(let row=-size;row<=size;row+=2) {
    const shape=Math.sqrt(Math.max(0,1-(row/size)**2));
    const fold=Math.sin(row*.23+t*2+phase);
    const shift=Math.sin(row*.17-t*1.4+phase)*size*.43;
    const half=Math.round(shape*size*(.92+fold*.33));
    if(half<1) continue;
    const tone=fold>.24?'#8995a6':fold<-.22?'#596c85':'#726f87';
    fill(tone,x+shift-half,y+row,half*2,2);
    if(fold>.38) fill('#9ea6af',x+shift-half*.66,y+row,Math.max(1,half*.95),1);
  }
}
function apparitions(t,strength,layer,scroll) {
  if(!strength || layer===2) return;
  const spacing=layer===0?650:495;
  const first=Math.floor(scroll/spacing)-1,last=Math.ceil((scroll+W)/spacing);
  for(let i=first;i<=last;i++) {
    const r=random(i+0x83b2+layer*177);
    const kind=Math.floor(r()*3), phase=r()*Math.PI*2;
    const x=i*spacing-scroll+spacing*(.22+r()*.55)+Math.sin(t*.65+phase)*21;
    const y=131+r()*107+Math.sin(t*1.15+phase)*12;
    if(x<-110 || x>W+110) continue;
    const pulse=(1+Math.sin(t*.83+phase))/2;
    ctx.save();
    ctx.translate(Math.round(x),Math.round(y));
    ctx.globalAlpha=strength*(.20+.52*pulse);
    if(kind===0) {
      // A floating stone mask leaves fragments of its expression behind.
      for(let j=0;j<14;j++) {
        const half=11+Math.round(Math.sin(j*Math.PI/15)*28);
        const row=j*3-23;
        fill(j%4===0?'#62768b':'#354858',-half,row,half*2,3);
        fill('#748297',-half+2,row,3,2);
      }
      fill('#283547',-28,-7,22,10);
      fill('#283547',9,-10,19,10);
      ctx.globalAlpha=strength*(.63+.24*pulse);
      fill('#c3e4bc',-23,-7,13,3);
      fill('#d3e5bb',13,-9,10,3);
      for(let j=-7;j<=7;j++) {
        const smile=14-Math.round(j*j*.29);
        fill('#8c5f7e',j*4-2,smile-2,4,5);
        if(j%2!==0) fill('#e4d3a2',j*4-2,smile,2,2);
      }
    } else if(kind===1) {
      // A long ribbon swims through the rock shadow, led by two lantern eyes.
      for(let j=0;j<26;j++) {
        const curve=Math.round(Math.sin(j*.37-t*2+phase)*(7+j*.28));
        const px=j*4-58, thickness=2+Math.floor(j/5);
        fill(j%5===0?'#8a8f87':'#586a83',px,curve,4,thickness);
        if(j%3===0) fill('#97b4a8',px,curve+thickness,4,1);
      }
      const head=Math.round(Math.sin(25*.37-t*2+phase)*14);
      fill('#746780',43,head-4,14,12);
      fill('#c5dca9',48,head-2,3,4);
      fill('#ecd6a6',54,head,2,3);
    } else {
      for(let j=0;j<3;j++) {
        const drift=Math.sin(t*.86+j+phase)*9;
        const rise=Math.sin(t*1.35+j*.9+phase)*13;
        paintDriftingForm(j*24-25+drift,rise,t,phase+j*1.2,12+j%2*6);
      }
    }
    ctx.restore();
  }
}
function backdrop(t,strength=0) {
  const waterfalls=[];
  const river = H-44;
  const hue=mineralShift(t);
  fill(tripColor('#101a29',hue+266,.24,strength),0,0,W,H);
  fill(tripColor('#152533',hue+238,.21,strength),0,176,W,H-176);
  fill(tripColor('#192e3a',hue+201,.27,strength),0,276,W,H-276);
  for (let layer=0;layer<3;layer++) {
    const speed=[.16,.32,.55][layer], scroll=camera*speed;
    const span=112, start=Math.floor(scroll/span)-1, end=Math.ceil((scroll+W)/span);
    const bandHue=hue+52+layer*113;
    const color=tripColor(['#172938','#1b3141','#233b48'][layer],bandHue,.19+layer*.06,strength);
    const edge=tripColor(['#233947','#2a4250','#314b57'][layer],bandHue+38,.34+layer*.08,strength);
    for (let i=start;i<=end;i++) {
      const r=random(i+300+layer*91);
      const x=i*span-scroll, top=21+r()*35, base=river-82+r()*63;
      const main=7+r()*15, shoulder=main<14 ? main+9 : main-9;
      const depth=49+layer*19+r()*53, bankHeight=34+layer*20+r()*31;
      const rims=[];
      for(let j=0;j<28;j++) {
        const arch=Math.sin(j*Math.PI/27);
        const ridge=depth*(spire(j,main,11)+.45*spire(j,shoulder,7));
        const tooth=Math.floor((18*arch+ridge)/3)*3;
        const peak=bankHeight*(spire(j,27-main,10)+.46*spire(j,27-shoulder,8));
        const openRoof=chunk(Math.floor((camera+x+j*4)/CELL)).deepCavern;
        const rim=openRoof ? -180 : top+tooth;
        const bank=base-Math.floor((arch*17+peak)/3)*3;
        rims.push(rim);
        fill(color,x+j*4,bank,4,H-bank);
        if(j%4!==0) fill(edge,x+j*4,bank,4,2);
      }
      if(layer===2 && ((i%5)+5)%5===2) {
        const flow=waterFlow(i,x+45,river,rims[11]);
        waterfalls.push(flow);
        paintWaterFlow(flow,t,strength);
      }
      for(let j=0;j<3;j++) {
        const y=top+(t*(30+layer*19)+r()*280)%280;
        fill('#4a7380',x+12+j*27,y,1,3);
      }
      for(let j=0;j<rims.length;j++) {
        const rim=rims[j];
        if(rim>0) {
          fill(color,x+j*4,0,4,rim);
          fill(edge,x+j*4,rim-2,4,2);
        }
      }
    }
    if(layer===0) {
      for(const shaft of distantShafts()) paintShaft(ctx,shaft,'166,213,220');
    }
    apparitions(t,strength,layer,scroll);
  }
  fill(tripColor('#17343f',hue+120,.23,strength),0,river,W,H-river);
  fill(tripColor('#28515e',hue+172,.60,strength),0,river,W,2);
  const ripples=[
    tripColor('#285362',hue+154,.45,strength),
    tripColor('#40818b',hue+215,.64,strength),
    tripColor('#54939b',hue+276,.78,strength)
  ];
  const wrap=W+48;
  for(let i=0;i<65;i++) {
    const x=((i*97+t*(13+i%4)-camera*.51)%wrap+wrap)%wrap-24;
    const y=river+3+i*13%(H-river-4);
    fill(i%5?ripples[0]:ripples[1],x,y,8+i%15,1);
    if(i%7===0) fill(ripples[2],x+3,y,4,1);
  }
  const openingLight=ctx.createLinearGradient(0,0,0,155);
  openingLight.addColorStop(0,'rgba(103,139,166,.36)');
  openingLight.addColorStop(1,'rgba(103,139,166,0)');
  for(let x=0;x<W;x+=2) {
    if(rock(camera+x)<=0) fill(openingLight,x,0,2,155);
  }
  return waterfalls;
}
const mushroomColors = [
  {cap:'#478f54',rim:'#8caf6b',gills:'#294735',glow:'170,255,147'},
  {cap:'#bb7450',rim:'#dba36a',gills:'#5b3e38',glow:'255,193,111'},
  {cap:'#689dc6',rim:'#9cc4d2',gills:'#314661',glow:'166,231,255'}
];
const SHELF_MUSHROOM_GRADE = Math.tan(80*Math.PI/180);

const redMushroom = {cap:'#ce333f',rim:'#ff6b5a',gills:'#6b2338',glow:'255,94,110'};
function growStalkMushroom(world,floor,r,color,id) {
  const width=5+Math.floor(r()*12);
  const phase=r()*Math.PI*2;
  const brightness=.29+r()*.36;
  const height=6+Math.floor(r()*12);
  const stemWidth=1+Math.floor(r()*3);
  return {world,floor,width,phase,brightness,height,stemWidth,depth:2+Math.floor(r()*3),color,id};
}
function visibleStalk(m,t,strength) {
  const scale=mushroomScale(t,m.phase,strength);
  const x=m.world-camera, height=Math.round(m.height*scale);
  const bend=Math.round(Math.sin(t*2+m.phase)*height/11);
  const y=m.floor-height;
  const glow=m.brightness+.09*Math.sin(t*2.2+m.phase);
  return {kind:'stalk',color:m.color,glow,
    stem:{x,y,width:m.stemWidth,height,bend},
    caps:[{x:x+bend,y,width:Math.max(3,Math.round(m.width*scale)),depth:Math.max(1,Math.round(m.depth*scale))}]
  };
}
function growShelfMushrooms(index,floor) {
  const mushrooms=[];
  const r=random(index+0x49ccd);
  for(let j=0;j<floor.length-1;j++) {
    const left=floor[j],right=floor[j+1];
    const high=Math.min(left,right), low=Math.max(left,right);
    if(high>=LAST_SOLID_LEDGE) continue;
    const grade=(right-left)/32;
    const side=Math.sign(grade);
    const steepLength=Math.min(low,LAST_SOLID_LEDGE)-high;
    const faceX=index*CELL+j*32;
    let wallX,wallY,run;
    if(Math.abs(grade)+1e-8>=SHELF_MUSHROOM_GRADE && steepLength>=32) {
      wallY=high+10+r()*(steepLength-29);
      wallX=faceX+(wallY-left)/grade;
      run=1/grade;
    } else if(low>=LAST_SOLID_LEDGE) {
      // The drawn ledge ends in a vertical face where the floor drops into the abyss.
      wallX=faceX+(LAST_SOLID_LEDGE-left)/grade;
      wallY=LAST_SOLID_LEDGE+4+Math.floor(r()*16);
      run=0;
    } else continue;
    if(r()>.67) continue;

    const color=mushroomColors[Math.floor(r()*mushroomColors.length)];
    const phase=r()*Math.PI*2;
    const brightness=.29+r()*.36;
    const overhang=r()<.53 ? 14+Math.floor(r()*6) : 5+Math.floor(r()*5);
    const wrap=9+Math.floor(r()*10);
    const tiers=2+Math.floor(r()*2);
    const spacing=3+Math.floor(r()*3);
    const caps=[];
    for(let i=0;i<tiers;i++) {
      const reach=Math.max(4,overhang-2*i);
      const face=wallX+i*spacing*run;
      const inset=wrap-i;
      const x=face+side*(reach-inset)/2;
      caps.push({x,wallX:face,side,overhang:reach,wrap:inset,
        y:wallY+i*spacing,width:reach+inset,depth:4+Math.floor(r()*3)});

    }
    mushrooms.push({kind:'shelf',color,phase,brightness,caps});
  }
  return mushrooms;
}
function shelfMushrooms(index) {
  const geology=chunk(index);
  return geology.mushroomShelves ??= growShelfMushrooms(index,geology.floor);
}
function stalkPatches(index,floor) {
  const mushrooms=[];
  const placement=random(index+0x6f4a), shapes=random(index+0x2f261);
  const rare=random(index+0x3f61d);
  const eligible=[];
  for(let j=0;j<floor.length-1;j++) {
    if(Math.max(floor[j],floor[j+1])<LAST_SOLID_LEDGE &&
       Math.abs(floor[j+1]-floor[j])/32<SHELF_MUSHROOM_GRADE) eligible.push(j);
  }
  const redSlot=index>0 && eligible.length && rare()<T.redMushroomChance ?
    eligible[Math.floor(rare()*eligible.length)] : -2;
  if(redSlot>=0) {
    const offset=11+rare()*10;
    const world=index*CELL+redSlot*32+offset;
    const ground=mix(floor[redSlot],floor[redSlot+1],offset/32);
    mushrooms.push(growStalkMushroom(world,ground,rare,redMushroom,`${index}:red`));
  }
  let lastPatch=-2;
  for(const j of eligible) {
    if(Math.abs(j-redSlot)<=1 || j-lastPatch<=1) continue;
    const growth=placement();
    if(growth>.67) continue;
    const size=growth<.45?3+Math.floor(placement()*2):1;
    const center=index*CELL+j*32+13+placement()*6;
    const color=mushroomColors[Math.floor(placement()*mushroomColors.length)];
    for(let i=0;i<size;i++) {
      const world=center+(i-(size-1)/2)*7+(placement()-.5)*2;
      const ground=mix(floor[j],floor[j+1],(world-index*CELL-j*32)/32);
      mushrooms.push(growStalkMushroom(world,ground,shapes,color,`${index}:${j}:${i}`));
    }
    if(size>1) lastPatch=j;
  }
  return mushrooms;
}
function stalkMushrooms(index) {
  const geology=chunk(index);
  return geology.mushroomStalks ??= stalkPatches(index,geology.floor);
}
function outcropMushrooms(index) {
  const mushrooms=[];
  for(const outcrop of chunk(index).outcrops) {
    const r=random(Math.floor(outcrop.x)+0x89b2);
    const count=2+Math.floor(r()*3);
    const color=mushroomColors[Math.floor(r()*mushroomColors.length)];
    const red=r()<T.redMushroomChance*.35 ? Math.floor(r()*count) : -1;
    for(let n=0;n<count;n++) {
      const x=outcrop.x+(n-(count-1)/2)*7+(r()-.5)*3;
      const surface=outcropBounds(outcrop,x);
      if(!surface) continue;
      mushrooms.push(growStalkMushroom(x,surface.top,r,n===red?redMushroom:color,
        `outcrop:${index}:${Math.floor(outcrop.x)}:${n}`));
    }
  }
  return mushrooms;
}
function touchRedMushroom(oldX,oldY) {
  const first=Math.floor((Math.min(oldX,player.x)-18)/CELL);
  const last=Math.floor((Math.max(oldX,player.x)+18)/CELL);
  for(let i=first;i<=last;i++) {
    for(const m of [...stalkMushrooms(i),...outcropMushrooms(i)]) {
      if(m.color!==redMushroom || pickedMushrooms.has(m.id)) continue;
      const radius=m.width/2+BODY_RADIUS+2;
      if(Math.max(oldX,player.x)<m.world-radius || Math.min(oldX,player.x)>m.world+radius) continue;
      if(Math.max(oldY,player.y)+FEET_OFFSET<m.floor-m.height-m.depth ||
         Math.min(oldY,player.y)-8>m.floor) continue;
      pickedMushrooms.add(m.id);
      hallucinationUntil=time+T.hallucinationDuration;
      caveAudio.play('hallucination');
      return;
    }
  }
}
function mushroomScale(t,phase,strength) {
  return 1+Math.sin(t*4+phase)*.50*strength;
}
function shelfBand(cap,from,to,y,color) {
  const x1=cap.wallX+cap.side*from, x2=cap.wallX+cap.side*to;
  fill(color,Math.min(x1,x2),y,Math.abs(x2-x1)+1,1);
}
function paintShelfCap(cap,color,glow) {
  const {y,wrap,depth,overhang,side,wallX}=cap;
  const top=y-depth;
  for(let row=0;row<=depth+1;row++) {
    // A concave attachment extends across the rock, with a rounded lip outside it.
    const inset=wrap-Math.abs(row-2);
    const edge=overhang-(row===0?2:row>=depth?row-depth+1:0);
    const tone=row===0?color.rim:row>=depth?color.gills:color.cap;
    shelfBand(cap,-inset,edge,top+row,tone);
  }
  shelfBand(cap,-wrap+3,overhang-2,top+2,color.rim);
  if(cap.width>=19) {
    for(let rib=-wrap+4;rib<overhang-1;rib+=4) {
      const front=top+depth-1;
      const start=wallX+side*Math.round(rib*.62);
      const end=wallX+side*rib;
      line(color.gills,start,top+3,end,front);
      fill(color.rim,end+side,front,1,1);
    }
  }
  shelfBand(cap,-wrap+4,overhang-2,top,`rgba(${color.glow},${glow*.8})`);
}
function paintMushroom(mushroom) {
  const {kind,color,glow,stem,caps}=mushroom;
  if(kind==='shelf') {
    for(let i=caps.length-1;i>=0;i--) paintShelfCap(caps[i],color,glow);
    return;
  }
  for(let row=0;row<stem.height;row++) {
    const x=stem.x-Math.floor(stem.width/2)+Math.round(stem.bend*(1-row/stem.height));
    fill(color.gills,x,stem.y+row,stem.width,1);
    fill(color.rim,x,stem.y+row,1,1);
  }
  for(const {x,y,width,depth} of caps) {
    const left=x-width/2;
    fill(color.gills,left,y,width,2);
    fill(color.cap,left,y-depth+1,width,depth);
    fill(color.rim,left+1,y-depth,width-2,1);
    fill(`rgba(${color.glow},${glow+.22})`,x-width*.23,y-depth,Math.max(1,Math.floor(width*.32)),1);
    if(width>=10) {
      for(let spot=2;spot<width-2;spot+=4) {
        fill(color.rim,left+spot,y-depth+1+spot%3,spot%2+1,1);
      }
    }
  }
}
function paintGuano(start,end,t) {
  for(let world=start;world<end;world+=2) {
    const x=world-camera,y=rock(world,true);
    if(y>=LAST_SOLID_LEDGE) continue;
    const edge=Math.min(world-start,end-world);
    const thickness=edge<3?2:3+Math.floor((1+Math.sin(world*.85))*1.5);
    fill('#697c76',x,y-1,2,thickness+1);
    fill('#d9dfcb',x,y-2,2,thickness);
    fill('#f3f2df',x,y-2,2,1);
    if(edge>=4 && (world-start)%6===0) {
      fill('#a9c1b4',x,y,2,thickness-1);
      if(Math.sin(t*3+world*.31)>.03) fill('#fffced',x,y-3,2,1);
    }
  }
}
function terrain(t,strength=0) {
  const mushrooms=[];
  const hue=mineralShift(t)+307;
  const ceilingColor=tripColor('#10121d',hue,.19,strength);
  const floorColor=tripColor('#121521',hue+74,.17,strength);
  const upperRim=tripColor('#514052',hue+58,.62,strength);
  const lowerRim=tripColor('#534350',hue+151,.69,strength);
  const upperBand=tripColor('#2f2638',hue+110,.37,strength);
  const lowerBand=tripColor('#2f2b3a',hue+224,.34,strength);
  const start=Math.floor((camera-42)/CELL), end=Math.floor((camera+W+42)/CELL);
  for(let x=0;x<W;x+=2) {
    const world=camera+x, ceiling=rock(world);
    let floor=rock(world,true);
    const unstable=tremor && !tremor.released &&
      tremor.sections.some(section=>insideFloorSection(section,world));
    if(unstable) {
      floor+=Math.round(2*Math.sin(t*47+Math.floor(world/8)));
    }
    if(Number.isFinite(ceiling) && ceiling>0) {
      fill(ceilingColor,x,0,2,ceiling);
      fill(upperRim,x,ceiling-4,2,4);
      fill(upperBand,x,ceiling-10,2,6);
    }
    if(floor<LAST_SOLID_LEDGE) {
      fill(floorColor,x,floor,2,H-floor);
      fill(lowerRim,x,floor,2,3);
      fill(lowerBand,x,floor+3,2,6);
      if(unstable && Math.floor(world/4)%5<2) {
        fill('#967464',x,floor+2,2,2+Math.floor(world)%4);
      }
    }
  }
  for(let i=start;i<=end;i++) {
    const {decor,slicks,roof,loose}=chunk(i);
    if(loose && !loose.fallen) paintLooseSpike(loose);
    paintRoofDrips(i,roof,loose,t);
    for(const mushroom of shelfMushrooms(i)) {
      const scale=mushroomScale(t,mushroom.phase,strength);
      mushrooms.push({
        ...mushroom,
        glow:mushroom.brightness+.09*Math.sin(t*2.2+mushroom.phase),
        caps:mushroom.caps.map(cap=>{
          const depth=Math.max(2,Math.round(cap.depth*scale));
          return {...cap,x:cap.x-camera,wallX:cap.wallX-camera,depth,y:cap.y-cap.depth+depth};
        })
      });
    }
    for(const m of [...stalkMushrooms(i),...outcropMushrooms(i)]) {
      if(!pickedMushrooms.has(m.id)) mushrooms.push(visibleStalk(m,t,strength));
    }
    for(const {start,end} of slicks) paintGuano(start,end,t);
    for(const [offset,a,b] of decor) {
      const world=i*CELL+offset,x=world-camera;
      const roof=rock(world), floor=rock(world,true);
      if(Number.isFinite(roof)) {
        const seam=roof*(.2+b*.56);
        fill('#242536',x,seam,5+b*11,2);
        fill(a>.5?'#383042':'#2d293a',x+3,seam+2,3+b*8,2);
        fill('#191c2a',x+6,seam+4,3+b*7,2);
        if(a>.88) {
          const glint=Math.sin(t*3+b*28)>.67;
          fill('#8d6347',x,roof-13,7,3);fill(glint?'#fff2ac':'#c28a4e',x+2,roof-14,2,2);
        }
        if(a<.21) {
          const y=roof+((t*(32+40*b)+offset)%255);
          if(floor>=LAST_SOLID_LEDGE || y<floor-3) fill('#71b4ba',x,y,1,4);
        }
      }
    }
  }
  return mushrooms;
}
function foreground(t,strength=0) {
  const scroll=camera*1.24;
  const hue=mineralShift(t)+98;
  const upper=tripColor('#080e18',hue,.19,strength);
  const lower=tripColor('#090f19',hue+138,.22,strength);
  const drip=tripColor('#8fc9c9',hue+216,.79,strength);
  for(let i=Math.floor(scroll/160)-1;i<=Math.floor((scroll+W)/160)+1;i++) {
    const r=random(i+9000);
    const x=i*160-scroll+r()*55;
    const height=29+r()*52, lowerHeight=21+r()*38;
    const tip=2+r()*6;
    for(let j=0;j<11;j++) {
      const rim=7+Math.floor(height*spire(j,tip,5));
      const base=H-5-Math.floor(lowerHeight*spire(j,10-tip,5));
      fill(upper,x+j*5,0,5,rim);
      fill(lower,x+55+j*5,base,5,H-base);
    }
    const y=height+(t*105+i*43%130)%290;
    fill(drip,x+4,y,2,5);
  }
}
const heroPalette = {
  o:'#211d30', h:'#865033', H:'#df9a42', L:'#ffd16d',
  s:'#9f604c', S:'#dea279', d:'#33364a',
  v:'#24414b', V:'#367581', G:'#69abb0',
  r:'#943e53', R:'#d55b59', F:'#ffd78c', p:'#334350', P:'#607e89',
  b:'#513a38', B:'#9a6d4a'
};
const heroBody = [
  '.....ooooo.....',
  '...ooLLLHoo....',
  '..oLHHHHHHho...',
  '..oHHhHHHHho...',
  '.oohhhhhhhhh...',
  '...odsSSsSo....',
  '...odSSdSSo....',
  '....odSSsSo....',
  '....oodSSo.....',
  '..oovGoSSo.....',
  '.ovVGVRvo......',
  '.oVVGRVvo......',
  '.oVvRVGvo......',
  '.ovRVVVvo......',
  '..oRVVvvo......',
  '...oVrvo.......',
  '...orFRro......',
  '...oPPppo......'
];
const heroBoot = [
  'oPPo.',
  'oPpo.',
  'oppo.',
  'obbo.',
  'obBbo',
  '.ooo.'
];
const standingBoot = ['oPPo.', 'oPpo.', ...heroBoot];
function sprite(rows, x, y, shear=0) {
  for(let row=0;row<rows.length;row++) {
    for(let col=0;col<rows[row].length;col++) {
      const color=heroPalette[rows[row][col]];
      if(color) fill(color,x+col-Math.round((y+row)*shear),y+row,1,1);
    }
  }
}
function hero(t, lamp) {
  const x=Math.round(player.x-camera), y=Math.round(player.y);
  const sway=Math.round(Math.sin(t*11)*1.5);
  const grounded=onGround();
  const stride=rope ? Math.round(Math.sin(t*8)*clamp(Math.abs(player.vx)/60,0,2)) : sway;
  const step=slideDirection ? 2 : Math.abs(player.vx)>5 ? Math.round(Math.sin(player.x*.56)*2) : 0;
  const extension=rope ? Math.round(lean*2) : 0;
  if(prone) {
    const recovery=standAt ? clamp((standAt-time)/T.slipRecovery,0,1) : 1;
    ctx.save();
    ctx.translate(x,y+FEET_OFFSET-3);
    ctx.rotate(slipFallDirection*recovery*Math.PI*.46);
    paintSurveyor(lamp,0,-FEET_OFFSET+3,1,facing,{grounded:true});
    ctx.restore();
  } else paintSurveyor(lamp,x,y,1,facing,{grounded,step,stride,extension});
}
function paintSurveyor(lamp,x,y,size,direction,{grounded,step=0,stride=0,extension=0}) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(direction*size,size);
  const {shear}=lamp;
  if (grounded) {
    const bootY=FEET_OFFSET-standingBoot.length;
    sprite(standingBoot,step,bootY);
    sprite(standingBoot,-5-step,bootY);
  } else {
    sprite(heroBoot,-1-stride,5+extension,shear);
    sprite(heroBoot,-5+stride,6+extension,shear);
  }
  sprite(heroBody,-7,-11,shear);
  fill('#352c3d',lamp.offset-2,-10,4,4);
  fill('#d39f5b',lamp.offset-1,-10,3,3);
  fill(lamp.output>.82?'#fff7ca':'#ffe39d',lamp.offset,-9,3,2);
  ctx.restore();
}
function drawLauncher(x,y,angle) {
  const dx=Math.cos(angle), dy=Math.sin(angle);
  const ax=x+dx*3, ay=y+dy*3;
  const gripX=x+dx*9, gripY=y+dy*9;
  const muzzleX=x+dx*17, muzzleY=y+dy*17;
  line('#372732',ax-dy,ay+dx,gripX-dy,gripY+dx);
  line('#cd8863',ax,ay,gripX,gripY);
  line('#ffc28c',ax+dy,ay-dx,gripX+dy,gripY-dx);
  fill('#b46f52',gripX-1,gripY-1,3,3);
  for(let offset=-2;offset<=2;offset++) {
    const color=heatColor(['#262734','#8f9398','#c3c9c4','#5f6973','#262734'][offset+2]);
    line(color,gripX-dy*offset,gripY+dx*offset,muzzleX-dy*offset,muzzleY+dx*offset);
  }
  fill('#332a38',gripX-2-dy*2,gripY-2+dx*2,5,5);
  fill('#bd8653',gripX-1-dy*2,gripY-1+dx*2,3,3);
  fill('#f4c686',gripX-dy*2,gripY+dx*2,1,1);
  line(heatColor('#d2925b'),muzzleX+dy*2,muzzleY-dx*2,muzzleX-dy*2,muzzleY+dx*2);
}
function drawClaw(x,y,angle,spread) {
  const dx=Math.cos(angle), dy=Math.sin(angle);
  for(const side of [-1,1]) {
    const elbowX=x-dx*4-dy*side*spread;
    const elbowY=y-dy*4+dx*side*spread;
    const tipX=x+dx*3-dy*side*(spread-2);
    const tipY=y+dy*3+dx*side*(spread-2);
    line(heatColor('#695069'),x-dx*9,y-dy*9,elbowX,elbowY);
    line(heatColor('#eab878'),elbowX,elbowY,tipX,tipY);
    line(heatColor('#fff0bf'),tipX,tipY,tipX+dy*side*2,tipY-dx*side*2);
  }
  line(heatColor('#8f6573'),x-dx*9,y-dy*9,x,y);
  fill(heatColor('#f7d294'),x-dx*6-1,y-dy*6-1,3,3);
}
function drawClawSparks(x,y,angle,age) {
  if(age>=.24) return;
  for(let i=-2;i<=2;i++) {
    const direction=angle+Math.PI+i*.61;
    const distance=age*(48+Math.abs(i)*15);
    fill(age<.10?'#fff1b7':'#d79056',x+Math.cos(direction)*distance,y+Math.sin(direction)*distance,2,1);
  }
}
function helmetLamp(t) {
  const grounded=onGround();
  const shear=grounded ? -slideDirection*facing*.36 : lean*.54;
  const offset=4+Math.round(9*shear);
  const aiming=holdingAim();
  const bob=grounded && Math.abs(player.vx)>5 ? Math.sin(player.x*.25)*.08 : Math.sin(t*4)*.025;
  const pitch=aiming || !rope ? aimPitch : -.14+lean*.19;
  const localAngle=pitch+bob;
  return {
    x:Math.round(player.x-camera)+facing*(offset+1),
    y:Math.round(player.y)-8,
    angle:facing===1 ? localAngle : Math.PI-localAngle,
    output:.86+Math.sin(t*7)*.06+Math.sin(t*19)*.035,
    shear,offset
  };
}
function lightFade(x,y,radius,strength) {
  const gradient=lightCtx.createRadialGradient(x,y,0,x,y,radius);
  gradient.addColorStop(0,`rgba(255,255,255,${strength})`);
  gradient.addColorStop(.48,`rgba(255,255,255,${strength*.62})`);
  gradient.addColorStop(1,'rgba(255,255,255,0)');
  lightCtx.fillStyle=gradient;
  lightCtx.fillRect(x-radius,y-radius,radius*2,radius*2);
}
function riverGlow(t) {
  const scroll=camera*.51, span=148;
  const patches=[];
  for(let i=Math.floor(scroll/span)-1;i<=Math.ceil((scroll+W)/span);i++) {
    const r=random(i+0x0b11);
    if(r()>.38) continue;
    const x=i*span-scroll+20+r()*108, y=H-37+r()*29;
    if(rock(camera+x,true)<LAST_SOLID_LEDGE) continue;
    const phase=r()*Math.PI*2;
    patches.push({x,y,glow:.49+Math.sin(t*1.7+phase)*.21,phase});
  }
  return patches;
}
function distantShafts() {
  const scroll=camera*.19, span=870, shafts=[];
  for(let i=Math.floor(scroll/span)-1;i<=Math.ceil((scroll+W)/span);i++) {
    const r=random(i+0x5e7b);
    const x=i*span-scroll+span*(.28+r()*.44);
    if(x<-170 || x>W+170) continue;
    shafts.push({x,top:42+r()*33,depth:310+r()*99,slant:(r()-.5)*240,width:32+r()*26,mouth:9});
  }
  return shafts;
}
function roofShafts() {
  const shafts=[];
  const first=Math.floor((camera-160)/CELL),last=Math.floor((camera+W+160)/CELL);
  for(let i=first;i<=last;i++) {
    const {opening,deepCavern}=chunk(i);
    if(!opening || deepCavern) continue;
    const x=i*CELL+opening.center-camera;
    const {halfWidth,slant,depth}=opening;
    shafts.push({x,top:0,depth,slant,width:halfWidth+14,mouth:halfWidth-2});
  }
  return shafts;
}
function paintShaft(context,shaft,color) {
  const {x,top,depth,slant,width,mouth}=shaft;
  const gradient=context.createLinearGradient(x,top,x+slant,depth);
  gradient.addColorStop(0,`rgba(${color},.77)`);
  gradient.addColorStop(.18,`rgba(${color},.55)`);
  gradient.addColorStop(1,`rgba(${color},0)`);
  context.fillStyle=gradient;
  context.beginPath();
  context.moveTo(x-mouth,top);
  context.lineTo(x+mouth,top);
  context.lineTo(x+slant+width,depth);
  context.lineTo(x+slant-width,depth);
  context.closePath();
  context.fill();
}
function updateWaterfallAudio(waterfalls) {
  let nearest=Infinity, selected, pan=0;
  const x=player.x-camera;
  for(const fall of waterfalls) {
    const dx=fall.x-x;
    const dy=player.y-clamp(player.y,fall.visibleTop,fall.bottom);
    const distance=Math.hypot(Math.max(0,Math.abs(dx)-fall.width/2),dy);
    if(distance<nearest) {
      nearest=distance;
      selected=fall;
      pan=clamp(dx/245,-1,1);
    }
  }
  const proximity=mode==='run' ? Math.max(0,1-nearest/290) : 0;
  if(!proximity || selected.kind==='drips') {
    caveAudio.setWaterfall(0);
    if(proximity>.08 && worldTime>=soundClock.waterDrip) {
      const strength=.46*proximity*proximity;
      caveAudio.play('drip',pan,strength);
      soundClock.waterDrip=worldTime+.19+(1-proximity)*.66+Math.random()*.19;
    }
    return;
  }
  caveAudio.setWaterfall(proximity*proximity,pan,selected.kind);
}
function drawCaveLighting(lamp,mushrooms,patches,shafts,t,strength=0,otherLights=[]) {
  lightCtx.globalCompositeOperation='source-over';
  lightCtx.clearRect(0,0,W,H);
  const darkness=mobileDisplay ? .64-strength*.25 : .87-strength*.32;
  lightCtx.fillStyle=`rgba(3,6,15,${darkness})`;
  lightCtx.fillRect(0,0,W,H);
  lightCtx.globalCompositeOperation='destination-out';
  const {x,y,angle,output}=lamp;
  lightFade(x,y,58,output*.65);
  for (const [spread,strength] of [[.43,.40],[.34,.69]]) {
    const reach=lamp.reach ?? 272;
    const left=angle-spread, right=angle+spread;
    lightCtx.save();
    lightCtx.beginPath();
    lightCtx.moveTo(x,y);
    lightCtx.lineTo(x+Math.cos(left)*reach,y+Math.sin(left)*reach);
    lightCtx.lineTo(x+Math.cos(right)*reach,y+Math.sin(right)*reach);
    lightCtx.closePath();
    lightCtx.clip();
    lightFade(x,y,reach,output*strength);
    lightCtx.restore();
  }
  for(const {caps,glow} of mushrooms) {
    const cap=caps[0];
    lightFade(cap.x,cap.y,13+cap.width*.85,glow);
  }
  for(const {x,y,glow} of patches) lightFade(x,y,33,glow);
  for(const {x,y,glow,radius} of otherLights) lightFade(x,y,radius,glow);
  for(const shaft of shafts) paintShaft(lightCtx,shaft,'255,255,255');
  ctx.drawImage(lightMask,0,0);
  for(const shaft of shafts) {
    ctx.globalAlpha=.29;
    paintShaft(ctx,shaft,'255,229,162');
    ctx.globalAlpha=1;
    const sky=ctx.createLinearGradient(shaft.x,0,shaft.x,65);
    sky.addColorStop(0,'rgba(255,238,192,.82)');
    sky.addColorStop(1,'rgba(255,238,192,0)');
    fill(sky,shaft.x-shaft.mouth,0,shaft.mouth*2,65);
    const {x,top,depth,slant,width}=shaft;
    for(let i=0;i<10;i++) {
      const slide=(t*(.065+i%3*.023)+i*.172)%1;
      const drift=Math.sin(i*13+t*.7)*width*slide*.73;
      fill(`rgba(255,232,184,${(1-slide)*.62})`,x+slant*slide+drift,mix(top,depth,slide),i%3===0?2:1,1);
    }
  }
  for(const {x,y,glow,phase} of patches) {
    for(let i=0;i<9;i++) {
      const drift=Math.sin(t*.9+phase+i*4)*25;
      const px=x+drift, py=y+Math.sin(i*3+phase)*8;
      if(rock(camera+px,true)>=LAST_SOLID_LEDGE && py<H) {
        const shimmer=.56+.44*Math.sin(t*2+i*1.5+phase);
        fill(`rgba(98,249,201,${glow*shimmer})`,px,py,3+i%6,1);
      }
    }
  }
  for(const mushroom of mushrooms) paintMushroom(mushroom);
  for(const light of otherLights) {
    if(light.filaments) {
      const {x,y,length,phase,attachment}=light;
      const halo=ctx.createRadialGradient(x,y,0,x,y,38);
      halo.addColorStop(0,'rgba(113,255,192,.28)');
      halo.addColorStop(1,'rgba(113,255,192,0)');
      fill(halo,x-38,y-38,76,76);
      for(let strand=-2;strand<=2;strand++) {
        const strandLength=Math.max(4,length*(.55+.45*(.5+.5*Math.sin(phase+strand*2.1))));
        const breeze=Math.sin(t*.8+phase)+.35*Math.sin(t*1.6+phase+strand*.5);
        const sway=breeze*Math.min(8,2+strandLength*.09);
        const startX=x+strand*3;
        const startY=attachment[strand+2];
        if(!Number.isFinite(startY)) continue;
        fill('#a9dfc0',startX-1,startY-1,3,2);
        let previousX=startX,previousY=startY;
        for(let segment=1;segment<=4;segment++) {
          const fraction=segment/4;
          const strandX=startX+sway*fraction*fraction;
          const strandY=startY+strandLength*fraction;
          line('#b8ffd2',previousX,previousY,strandX,strandY);
          previousX=strandX;previousY=strandY;
        }
        fill('#d9ffe1',previousX-1,previousY-1,3,3);
        if(strand%2===0) fill('#82dfbe',startX+sway*.3-1,startY+strandLength*.55,2,2);
      }
      continue;
    }
    if(!light.cap) continue;
    const halo=ctx.createRadialGradient(light.x,light.y,0,light.x,light.y,25);
    halo.addColorStop(0,light.halo);
    halo.addColorStop(1,'rgba(0,0,0,0)');
    fill(halo,light.x-25,light.y-25,50,50);
    fill(light.stem,light.x-1,light.y+2,2,light.height);
    fill(light.cap,light.x-light.width/2,light.y,light.width,3);
    fill('#f0ffe5',light.x-light.width/2+1,light.y,Math.max(1,light.width-2),1);
    ctx.save();
    ctx.globalAlpha=.22;
    fill(light.cap,light.x-light.width/2-2,light.y-2,light.width+4,7);
    ctx.restore();
  }
}
const batWing = [
  [4,-2,7],[6,-4,8],[8,-6,6],[10,-7,5],
  [12,-7,6],[14,-6,3],[16,-5,2]
];
function paintBat(t,phase,strength,light) {
  const shade=(color)=>{
    const rgb=Number.parseInt(color.slice(1),16);
    const channels=[16,8,0].map(shift=>Math.round(((rgb>>shift)&255)*light));
    return `rgb(${channels.join(',')})`;
  };
  const beat=Math.sin(t*19+phase);
  if(!strength) {
    const flap=Math.round(beat*5), wing=shade('#311a34');
    fill(wing,-9,flap,5,3);
    fill(wing,4,flap,5,3);
    fill(shade('#61324c'),-5,-1,10,4);
    fill(shade('#bd6378'),-2,-3,4,5);
    fill(shade('#ffd09c'),1,-1,1,1);
    return;
  }
  const wing=shade('#28172e'), membrane=shade('#673349');
  for(const side of [-1,1]) {
    for(const [span,edge,depth] of batWing) {
      const flex=Math.round(beat*span*.48);
      const x=side<0?-span-1:span, y=edge+flex;
      fill(wing,x,y,2,depth+2);
      fill(membrane,x,y+1,2,Math.max(1,depth-1));
    }
  }
  const fang=3+Math.round(strength*3);
  fill(shade('#2d192d'),-5,-4,11,10);
  fill(shade('#774053'),-4,-4,9,7);
  fill(shade('#864c5a'),-3,2,7,4);
  fill(shade('#321b30'),-3,3,7,2);
  const ear=shade('#995263'), eye=shade('#ed6d72'), tooth=shade('#d7b891');
  for(const side of [-1,1]) {
    fill(ear,side<0?-6:5,-9,2,5);
    fill(eye,side*3,-2,2,1);
    fill(tooth,side*2,4,1,fang);
  }
  fill(shade('#ad6e75'),-1,1,3,2);
}
function paintBats(t,strength,lamp) {
  const start=Math.floor(camera/CELL)-1,end=Math.floor((camera+W)/CELL)+1;
  for(let i=start;i<=end;i++) for(const b of chunk(i).bats) {
    const [world,y]=batPosition(b,t),x=world-camera;
    if(solid(world,y)) continue;
    const dx=x-lamp.x,dy=y-lamp.y;
    const distance=Math.hypot(dx,dy);
    const beam=dx*Math.cos(lamp.angle)+dy*Math.sin(lamp.angle)>distance*.88;
    const light=clamp(.56+(beam?.47:.20)*Math.max(0,1-distance/300)+strength*.12,0,1);
    const scale=1+strength*(.40+Math.sin(t*3+b[2])*.13);
    ctx.save();
    ctx.translate(Math.round(x),Math.round(y));
    ctx.scale(scale,scale);
    paintBat(t,b[2],strength,light);
    ctx.restore();
  }
}
function paintHallucination(t,strength) {
  if(!strength) return;
  const pulse=(1+Math.sin(t*1.9))/2;
  const hue=mineralShift(t)+210;
  ctx.save();
  ctx.globalCompositeOperation='screen';
  const wash=ctx.createRadialGradient(W*.5,H*.48,32,W*.5,H*.48,W*.61);
  wash.addColorStop(0,`hsla(${hue},57%,48%,${.10*strength})`);
  wash.addColorStop(.65,`hsla(${hue+52},66%,47%,${(.12+pulse*.11)*strength})`);
  wash.addColorStop(1,`hsla(${hue},68%,52%,${.29*strength})`);
  fill(wash,0,0,W,H);
  const elapsed=(T.hallucinationDuration-hallucinationUntil+time)*.5;
  const cycle=Math.floor(elapsed/3.35);
  const moment=elapsed-cycle*3.35-.55;
  if(moment>0 && moment<.82) {
    const flicker=Math.sin(Math.PI*moment/.82)**2*strength;
    const r=random(cycle+0x76d3);
    const x=W*(.23+r()*.54), y=H*(.22+r()*.55);
    const color=['108,169,172','204,143,95','167,113,154'][cycle%3];
    const radius=W*.46;
    const flash=ctx.createRadialGradient(x,y,15,x,y,radius);
    flash.addColorStop(0,`rgba(${color},${flicker*.48})`);
    flash.addColorStop(.4,`rgba(${color},${flicker*.24})`);
    flash.addColorStop(1,`rgba(${color},0)`);
    fill(flash,x-radius,y-radius,radius*2,radius*2);
  }
  ctx.restore();
}
function paintRoofDrips(index,roof,loose,t) {
  const rng=random(index+0x14d72);
  for(let segment=1;segment<roof.length-1;segment++) {
    if(roof[segment]<Math.max(roof[segment-1],roof[segment+1]) || rng()>.48) continue;
    const x=index*CELL+segment*32, tip=rock(x);
    if(!Number.isFinite(tip) || Math.abs(tip-roof[segment])>1) continue;
    if(loose && !loose.fallen && Math.abs(x-loose.x)<=loose.radius) continue;
    paintRoofDrop(x,tip,t,index+segment);
  }
  if(loose && !loose.fallen && rng()<.6) {
    paintRoofDrop(loose.x,loose.y+loose.height,t,index+.5);
  }
}
function paintRoofDrop(x,tip,t,phase) {
  const age=(t+Math.abs(phase)*.37)%1.65;
  if(age>.88) return;
  const y=tip+2+165*age*age;
  if(hookSolid(x,y)) return;
  fill('#71b4ba',x-camera,y,1,Math.min(5,2+Math.floor(age*5)));
  fill('#b4d9d7',x-camera,y,1,1);
}
function paintLooseSpike(piece,falling=false) {
  const {x,y,radius,height}=piece;
  const body=falling?'#424050':'#292736';
  const vein=falling?'#ad8a72':'#544555';
  const wobble=!falling && tremor ? Math.sin(worldTime*34)*1.3 : 0;
  const lean=wobble+Math.sin(x*.17)*1.6;
  for(let column=-radius;column<=radius;column++) {
    const fraction=Math.abs(column-lean)/radius;
    const profile=Math.max(0,1-fraction**.75);
    const root=falling ? y+Math.round(2*Math.sin(column*.6+x)) : rock(x+column)-2;
    const tip=y+height*profile;
    if(!Number.isFinite(root) || (!falling && root<y-radius*2) || tip<=root) continue;
    const screenX=x+column-camera;
    fill(body,screenX,root,1,Math.ceil(tip-root));
    if(column<0 && profile>.25) {
      const highlight=root+(tip-root)*.2;
      fill(vein,screenX,highlight,1,Math.max(1,Math.floor((tip-highlight)*.6)));
    }
    if(!falling && column%3!==0 && column>=-radius+2 && column<=radius-2) {
      fill('#171824',screenX,root+2+Math.sin(column*.7)*1.5,1,1);
    }
  }
}
function paintDebris() {
  if(tremor?.released) {
    const age=worldTime-tremor.dropAt;
    for(const {start,end} of tremor.sections) {
      for(let x=start;x<end;x+=6) {
        const variation=(x*13)%19;
        const y=rawFloor(x)+age*(48+variation*5)+440*age**2;
        if(y>=H+10) continue;
        const drawX=Math.round(x-camera+age*(variation-9)*3);
        fill('#342e3c',drawX,y,4+variation%3,9+variation);
        fill('#8a706b',drawX,y,4,2);
        fill('#6c5b57',drawX-3,y-4-variation%5,2,2);
      }
    }
  }
  for(const piece of fallingRocks) paintLooseSpike(piece,true);
  for(const impact of shatteredRocks) {
    const age=worldTime-impact.at;
    const fade=1-age/.75;
    ctx.save();
    ctx.globalAlpha=fade;
    for(const {vx,vy,size,offset} of impact.fragments) {
      const x=impact.x+offset+vx*age;
      const y=Math.min(rock(x,true)-size,impact.y-size+vy*age+190*age**2);
      fill(size>3?'#958075':'#d4b397',Math.round(x-camera),Math.round(y),size,Math.max(1,size-2));
      fill('#99867b',Math.round(impact.x-camera+offset+vx*age*.45),Math.round(impact.y-3+vy*age*.45),2,2);
    }
    ctx.restore();
  }
  if(time<stunUntil) {
    const x=player.x-camera,y=player.y-15;
    fill('#e7ba82',x-6,y+Math.sin(time*21)*2,2,2);
    fill('#efdaa7',x+5,y+Math.cos(time*21)*2,2,2);
  }
}
function paintOutcrops(foreground) {
  const glowPoints=[];
  const first=Math.floor((camera-80)/CELL),last=Math.floor((camera+W+80)/CELL);
  for(let i=first;i<=last;i++) {
    for(const rock of chunk(i).outcrops) {
      if(foreground) continue;
      ctx.save();
      ctx.globalAlpha=1;
      const x=rock.x-camera;
      const r=random(Math.floor(rock.x)+0x724e);
      const upper='#534350';
      const base='#121521';
      for(let dx=-Math.floor(rock.rx);dx<=rock.rx;dx+=2) {
        const bounds=outcropBounds(rock,rock.x+dx);
        if(!bounds) continue;
        const top=Math.round(bounds.top);
        const bottom=Math.round(bounds.bottom);
        if(bottom<=top) continue;
        fill(base,x+dx,top,2,bottom-top);
        fill(upper,x+dx,top,2,Math.min(3,bottom-top));
        fill('#2f2b3a',x+dx,top+3,2,Math.min(5,Math.max(0,bottom-top-3)));
        if(r()<.2) fill('#383042',x+dx,bottom-3,2,2);
      }
      const spikes=3+Math.floor(r()*4);
      for(let n=0;n<spikes;n++) {
        const dx=(r()-.5)*rock.rx*1.6;
        const y=outcropBounds(rock,rock.x+dx).bottom-2;
        const height=8+Math.floor(r()*16),width=3+Math.floor(r()*4);
        for(let row=0;row<height;row+=2) {
          const half=Math.max(1,Math.ceil(width*(1-row/height)));
          fill('#121521',x+dx-half,y+row,half*2,2);
          if(row%4===0) fill('#514052',x+dx-half,y+row,half,1);
        }
      }
      const fibers=random(Math.floor(rock.x)+0x2a495);
      if(fibers()<.42) {
        const dx=(fibers()-.5)*rock.rx*.8;
        const y=outcropBounds(rock,rock.x+dx).bottom;
        const attachment=Array.from({length:5},(_,n)=>
          outcropBounds(rock,rock.x+dx+(n-2)*3)?.bottom);
        glowPoints.push({x:x+dx,y,glow:.85,radius:56,filaments:true,attachment,
          length:12+Math.floor(fibers()**2*65),phase:fibers()*Math.PI*2});
      }
      ctx.restore();
    }
  }
  return glowPoints;
}
function roofGlow(t) {
  const points=[];
  for(let i=Math.floor(camera/CELL)-1;i<=Math.floor((camera+W)/CELL)+1;i++) {
    if(chunk(i).deepCavern) continue;
    const r=random(i+0x4983);
    for(let j=0;j<3;j++) {
      const x=i*CELL+25+j*75+r()*25;
      if(r()>.43) continue;
      const y=rock(x);
      if(!Number.isFinite(y)) continue;
      const attachment=Array.from({length:5},(_,n)=>rock(x+(n-2)*3));
      const phase=r()*Math.PI*2;
      points.push({x:x-camera,y,glow:.82+.08*Math.sin(t*2+phase),
        radius:78,filaments:true,attachment,length:12+Math.floor(r()**2*78),phase});
    }
  }
  return points;
}
function drawHookThermometer() {
  const x=14,y=14;
  ctx.save();
  ctx.globalAlpha=.9;
  fill('#111a24',x,y,18,54);
  fill('#34444a',x+1,y+1,16,52);
  fill('#141c25',x+2,y+2,14,50);
  fill('#9eafaa',x+6,y+5,6,34);
  fill('#9eafaa',x+4,y+37,10,10);
  fill('#26323a',x+8,y+7,2,32);
  const level=Math.round(30*clamp(hookHeat,0,1));
  const color=hookJammed?'#ff623e':'#df633d';
  if(level) fill(color,x+8,y+39-level,2,level);
  fill(color,x+6,y+39,6,6);
  fill('#ffb677',x+7,y+40,2,2);
  ctx.restore();
}

function render(t,sceneryTime=t) {
  const shaking=tremor && mode==='run' && !reducedMotion.matches;
  if(shaking) {
    const sinceDrop=sceneryTime-tremor.dropAt;
    const pulse=sinceDrop<0
      ? clamp(1+sinceDrop/T.tremorWarning,0,1)**2
      : clamp(1-sinceDrop/T.tremorTail,0,1)**2;
    const x=Math.round(pulse*(3*Math.sin(sceneryTime*53)+2*Math.sin(sceneryTime*89)));
    const y=Math.round(pulse*3*Math.sin(sceneryTime*71));
    ctx.save();
    // Overscan the cave by a few pixels so shaking never exposes the canvas edge.
    ctx.translate(x-5,y-3);
    ctx.scale((W+10)/W,(H+6)/H);
  }
  const strength=clamp(hallucinationUntil-time,0,1);
  const waterfalls=backdrop(sceneryTime,strength);
  const mushrooms=terrain(sceneryTime,strength);
  const outcropGlow=paintOutcrops(false);
  const roofLights=roofGlow(sceneryTime);
  const lamp=helmetLamp(t);
  foreground(sceneryTime,strength);
  drawCaveLighting(lamp,mushrooms,riverGlow(sceneryTime),roofShafts(),sceneryTime,strength,[...outcropGlow,...roofLights]);
  paintHallucination(sceneryTime,strength);
  paintBats(sceneryTime,strength,lamp);
  paintDebris();
  if(cutFlash) {
    const age=worldTime-cutFlash.at;
    if(age<.36) {
      const cx=cutFlash.x-camera,cy=cutFlash.y;
      const reach=2+age*37;
      for(let i=0;i<6;i++) {
        const angle=i*Math.PI/3+.25;
        fill(age<.15?'#ffdfa0':'#bf6574',cx+Math.cos(angle)*reach,cy+Math.sin(angle)*reach,2,2);
      }
    }
  }
  const x=player.x-camera,y=player.y;
  const mountX=Math.round(x), mountY=Math.round(y);
  const hook=rope||shot;
  const hx=hook ? hook.x-camera : mountX, hy=hook ? hook.y : mountY;
  const path=rope ? ropePath() : null;
  const pivot=rope ? path[path.length-2] : null;
  let angle=shot ? Math.atan2(shot.dy,shot.dx) : aimHeading();
  if(rope) angle=Math.atan2(pivot.y-player.y,pivot.x-player.x);
  const muzzleX=mountX+Math.cos(angle)*17, muzzleY=mountY+Math.sin(angle)*17;
  if(hook) {
    const color=heatColor(rope?.taut?'#ffd18d':rope?'#dbc2ac':'#fff2cd');
    if(rope) {
      ctx.strokeStyle=color;
      ctx.beginPath();
      ctx.moveTo(muzzleX,muzzleY);
      for(let i=path.length-2;i>=0;i--) ctx.lineTo(path[i].x-camera,path[i].y);
      ctx.stroke();
    } else if(shot.distance>=17) {
      line(color,muzzleX,muzzleY,hx,hy);
    }
    if(rope) {
      const age=Math.max(0,time-rope.attachedAt);
      drawClaw(hx,hy,rope.clawAngle,2+Math.max(0,1-age/.09)*5);
      drawClawSparks(hx,hy,rope.clawAngle,age);
    } else {
      const flightAngle=Math.atan2(shot.dy,shot.dx);
      const clawX=shot.distance<17?muzzleX:hx, clawY=shot.distance<17?muzzleY:hy;
      drawClaw(clawX,clawY,flightAngle,3+Math.min(1,shot.distance/44)*5);
    }
  }
  for(const hook of detachedHooks) {
    const {angle,fallenLine}=hook;
    const x=hook.x-camera, y=hook.y;
    ctx.save();
    if(fallenLine) {
      ctx.globalAlpha=Math.max(0,1-hook.lineRestTime/.35);
      ctx.strokeStyle='#aa9b91';
      ctx.beginPath();
      ctx.moveTo(fallenLine[0].x-camera,fallenLine[0].y);
      for(const point of fallenLine.slice(1)) ctx.lineTo(point.x-camera,point.y);
      ctx.stroke();
    } else {
      const dx=hook.dx, dy=hook.dy;
      line('#aa9b91',x-dx*4,y-dy*4,x-dx*hook.distance,y-dy*hook.distance);
    }
    ctx.globalAlpha=Math.max(0,1-hook.restTime/.35);
    drawClaw(x,y,angle,8);
    ctx.restore();
  }
  hero(t,lamp);
  if(!prone) drawLauncher(mountX,mountY,angle);
  paintForegroundWaterfalls(sceneryTime);
  const reticleOpacity=!rope || touchAiming || pressed('w') || pressed('s')
    ? 1 : clamp(1-(time-reticleFadeAt)/RETICLE_FADE,0,1);
  if(reticleOpacity>0) {
    ctx.save();
    ctx.globalAlpha*=reticleOpacity;
    const heading=aimHeading();
    const dx=Math.cos(heading),dy=Math.sin(heading), tx=x+dx*RETICLE_DISTANCE,ty=y+dy*RETICLE_DISTANCE;
    for(let j=13;j<32;j+=6) fill('#82c9ba',x+dx*j,y+dy*j,2,2);
    fill('#c6fff0',tx-RETICLE_RADIUS,ty,RETICLE_RADIUS*2+1,1);
    fill('#c6fff0',tx,ty-RETICLE_RADIUS,1,RETICLE_RADIUS*2+1);
    ctx.restore();
  }
  if(shaking) ctx.restore();
  drawHookThermometer();
  return waterfalls;
}
function score() {return Math.floor((peak-START_X)/10);}
function compareRuns(a,b) {
  return b.points-a.points || b.distance-a.distance;
}
function scoreRun(distance,elapsed,shots=hookShots) {
  const average=elapsed>0 ? distance/elapsed : 0;
  const bonus=Math.floor(distance*T.maxSpeedBonus*clamp(average/T.fullBonusSpeed,0,1));
  const speedMultiplier=distance ? (distance+bonus)/distance : 1;
  const ideal=Math.max(1,Math.ceil(distance/T.idealShotDistance));
  const shotMultiplier=1+(shots ? Math.min(1,ideal/shots)**2 : 1);
  const points=Math.round(distance*speedMultiplier*shotMultiplier);
  return {distance,bonus,points,shots,speedMultiplier,shotMultiplier};
}
function scoreMultiplier({distance,points}) {
  if(!distance) return '1.00';
  const factor=points/distance;
  for(let digits=2;digits<=6;digits++) {
    const value=factor.toFixed(digits);
    if(Math.round(distance*Number(value))===points) return value;
  }
  return factor.toFixed(7);
}

function formatRunScore(result) {
  if(result.shotMultiplier===undefined) return `${result.points} pts (${result.distance}m × ${scoreMultiplier(result)} speed bonus)`;
  return `${result.points} pts (${result.distance}m × ${result.speedMultiplier.toFixed(2)} speed × ${result.shotMultiplier.toFixed(2)} shots)`;
}
function finish() {
  deathEndsAt=performance.now()+T.deathScreenMs;
  caveAudio.play('terror');
  caveAudio.play('splash',0,1,T.deathSplashMs/1000);
  lastRun={seed,...scoreRun(score(),time)};
  records.push(lastRun);
  records.sort(compareRuns);
  records=records.slice(0,10);
  try {localStorage.setItem('deadfall-scores',JSON.stringify(records));} catch {}
  show('dying');
}
function show(next) {
  if(next==='pause' || next==='scores') caveAudio.play('menu');
  mode=next;keys.clear();touchKeys.clear();touchAiming=false;spacePress=null;
  const panel=$('panel');
  panel.dataset.screen=next;
  $('stage').dataset.screen=next;
  document.dispatchEvent(new Event('deadfall-screen'));
  panel.hidden=next==='run' || next==='dying';
  $('launch').hidden=next==='scores' || next==='pause';
  $('board').hidden=next!=='scores';
  $('back').hidden=next!=='scores' && next!=='pause';
  $('back').textContent=next==='pause'?'Resume':'Back';
  $('scores').hidden=next==='scores';
  $('scores').disabled=next==='dying';
  const heading={title:'DEADFALL',ended:'GAME OVER',pause:'PAUSED',scores:'SCORES'}[next]||'';
  $('title').textContent=heading;
  if(heading) drawSplashTitle($('splash-title'),heading);
  $('subtitle').hidden=next!=='title';
  const message=$('message');
  const result=lastRun??{seed,...scoreRun(score(),time)};
  message.textContent={
    ended:formatRunScore(result),
    pause:`Cave ${seed} · ${score()}m`,
    scores:records.length?'Top scores on this browser.':'No completed runs yet.'
  }[next]||'';
  message.hidden=!message.textContent;
  const challengeBeaten=next==='ended' && lastRun &&
    challengePoints!==null && (!replaySeed || lastRun.seed===replaySeed) &&
    lastRun.points>challengePoints;
  $('challenge-victory').hidden=$('challenge-fireworks').hidden=!challengeBeaten;
  const play=$('play');
  const startLabel=challengePoints===null ? 'Start run' : `Beat ${challengePoints} pts`;
  play.textContent=next==='ended'?'Start another run':startLabel;
  if(next==='title' || next==='ended') {
    nextSplashTheme=performance.now()+(next==='ended'?1800:0);
    nextSplashDrip=nextSplashTheme+1200;
    play.focus({preventScroll:true});
  }
  if(next==='scores') {
    $('board').replaceChildren(...records.map(({seed,distance,bonus,points})=>{
      const li=document.createElement('li');
      li.textContent=`${points} pts · ${distance}m + ${bonus} speed bonus · ${seed}`;
      return li;
    }));
  }
}
$('launch').addEventListener('submit',e=>{
  e.preventDefault();
  const value=$('seed').value.trim()||'IRON-87';
  caveAudio.unlock();
  $('seed').value=value;reset(value);show('run');
  caveAudio.play('start');
});
$('shuffle').onclick=()=>{
  caveAudio.unlock();
  caveAudio.play('menu');
  $('seed').value=crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase();
  reset($('seed').value);
  $('play').focus({preventScroll:true});
};
$('scores').onclick=()=>{
  caveAudio.unlock();previousMode=mode==='run'?'pause':mode;show('scores');
};
function updateMuteButton() {
  const button=$('mute');
  const caption=caveAudio.muted?'Sound off':caveAudio.ready?'Sound on':'Enable sound';
  if(button.textContent===caption) return;
  button.textContent=caption;
  button.setAttribute('aria-pressed',String(caption==='Sound on'));
}
$('mute').onclick=()=>{
  if(!caveAudio.ready && !caveAudio.muted) caveAudio.unlock();
  else caveAudio.toggle();
  updateMuteButton();
  caveAudio.play('menu');
};
updateMuteButton();
function splashAudio(now) {
  if(!caveAudio.ready || caveAudio.muted) return;
  if(now>=nextSplashTheme) {
    caveAudio.play('splashTheme',-.15,.72);
    nextSplashTheme=now+5900;
  }
  if(now>=nextSplashDrip) {
    caveAudio.play('drip',Math.sin(now/2300)*.55,.51);
    nextSplashDrip=now+2700+Math.random()*1100;
  }
}
function goBack() {
  caveAudio.unlock();
  const next=mode==='pause'?'run':previousMode;
  show(next);
  if(next!=='pause') caveAudio.play('menu');
}
$('back').onclick=goBack;
window.addEventListener('keydown',e=>{
  const {key}=e;
  if(!e.repeat && (mode==='title' || mode==='ended') && e.target!==$('mute')) caveAudio.unlock();
  if(key==='Escape') {
    if(mode==='run') show('pause');
    else if(mode==='pause' || mode==='scores') goBack();
    return;
  }
  if(mode!=='run' || ![' ','Shift','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','s','W','S'].includes(key)) return;
  e.preventDefault();
  if(!e.repeat) caveAudio.unlock();
  if(key===' ') {
    if(!e.repeat) fire();
    return;
  }
  if (key==='Shift') {
    if(!e.repeat) jump();
    return;
  }
  keys.add(key.toLowerCase()==='w' || key.toLowerCase()==='s' ? key.toLowerCase() : key);
  if(e.repeat) return;
  if(holdingAim() && aimKey(key)) spacePress.aimed=true;
  if(key==='ArrowLeft'||key==='ArrowRight') {
    const direction=key==='ArrowLeft'?-1:1;
    if(holdingAim()) face(direction);
    else moveDirection(direction);
  }
});
window.addEventListener('keyup',e=>{
  if(e.key!==' ') {
    const key=e.key.toLowerCase();
    const aiming=key==='w' || key==='s';
    if(keys.delete(aiming ? key : e.key) && aiming && rope && !pressed('w') && !pressed('s')) {
      reticleFadeAt=time+RETICLE_HOLD;
    }
    spacePress?.preHeldArrows.delete(e.key);
    return;
  }
  if(spacePress===null) return;
  const {aimed}=spacePress;
  spacePress=null;
  if(mode==='run' && !aimed) fire();
});
window.addEventListener('pointerdown',e=>{
  if((mode==='title' || mode==='ended') && e.target!==$('mute')) caveAudio.unlock();
});
window.addEventListener('blur',()=>{if(mode==='run')show('pause');else keys.clear();});
const seedInput=$('seed');
const replayParams=new URLSearchParams(window.location.search);
const replaySeed=replayParams.get('seed')?.trim().slice(0,seedInput.maxLength);
const target=replayParams.get('points');
const challengePoints=target!==null && /^\d+$/.test(target) && Number.isSafeInteger(Number(target)) ? Number(target) : null;
if(replaySeed) seedInput.value=replaySeed;
reset(seedInput.value);
show('title');
$('trip-bar').max=T.hallucinationDuration;
let last=performance.now(), accumulator=0;
function frame(now) {
  if(mode==='run' && !mobilePortrait) {
    accumulator+=Math.min(.05,(now-last)/1000);
    while(accumulator>=1/120 && mode==='run') {step(1/120);accumulator-=1/120;}
  } else accumulator=0;
  last=now;
  if(mode==='dying' && now>=deathEndsAt) show('ended');
  if(mode==='title' || mode==='ended') {
    drawSplash(now/1000);
    caveAudio.setWaterfall(0);
    splashAudio(now);
  } else {
    updateWaterfallAudio(render(time,worldTime));
  }
  updateMuteButton();
  const remaining=Math.max(0,hallucinationUntil-time);
  $('trip').hidden=remaining===0 || !['run','pause'].includes(mode);
  $('trip-bar').value=remaining;
  $('distance').textContent=`${score()}m`;
  $('rope').textContent=lineEventTime?lineEvent:rope?(rope.taut?'LINE TAUT':'LINE SLACK'):shot?'HOOK OUT':slideDirection?'SLIPPING':'READY';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
