'use strict';

function drawSplash(t) {
  const playCamera=camera;
  camera=START_X-158;
  try {
    const worldX=START_X-15;
    const x=worldX-camera, y=rock(worldX,true)-FEET_OFFSET*3;
    const lamp={
      x:x+15,y:y-24,angle:.14+Math.sin(t*.9)*.08,
      output:.96,reach:680,offset:4,shear:0
    };
    backdrop(t);
    const mushrooms=terrain(t);
    foreground(t);
    drawCaveLighting(lamp,mushrooms,riverGlow(t),roofShafts(),t);

    const anchorX=216-camera, anchorY=rock(216);
    const direction=Math.atan2(anchorY-y,anchorX-x);
    const tipX=x+Math.cos(direction)*34, tipY=y+Math.sin(direction)*34;
    line('#dfab75',tipX,tipY,anchorX,anchorY);
    ctx.save();
    ctx.translate(Math.round(anchorX),Math.round(anchorY));
    ctx.scale(2,2);
    drawClaw(0,0,direction,3);
    ctx.restore();

    for(let i=0;i<21;i++) {
      const distance=25+(i*43+t*(5+i%4))%420;
      const spread=((i*17)%23-11)*distance*.019;
      const dx=Math.cos(lamp.angle),dy=Math.sin(lamp.angle);
      const tone=i%6===0?'#cfad78':'#756451';
      fill(tone,lamp.x+dx*distance-dy*spread,lamp.y+dy*distance+dx*spread,i%6===0?2:1,1);
    }
    paintSurveyor(lamp,x,y,3,1,{grounded:true});
    ctx.save();
    ctx.translate(Math.round(x),Math.round(y));
    ctx.scale(2,2);
    drawLauncher(0,0,direction);
    ctx.restore();
  } finally {
    camera=playCamera;
  }
}

// Each bit is a block of granite. Beveled edges and flecks stay on the pixel grid.
const stoneLetters={
  A:[14,27,27,31,27,27,27],
  C:[15,27,24,24,24,27,15],
  D:[30,27,27,27,27,27,30],
  E:[31,24,24,30,24,24,31],
  F:[31,24,24,30,24,24,24],
  G:[15,27,24,29,27,27,15],
  L:[24,24,24,24,24,24,31],
  M:[17,27,31,31,27,27,27],
  O:[14,27,27,27,27,27,14],
  P:[30,27,27,30,24,24,24],
  R:[30,27,27,30,28,26,27],
  S:[15,24,24,14,3,3,30],
  U:[27,27,27,27,27,27,14],
  V:[27,27,27,27,27,14,4]
};

function titleMushroom(ctx,x,floor,height,width,palette) {
  const y=floor-height;
  ctx.fillStyle='#2b3438';
  ctx.fillRect(x-1,y+2,3,height-2);
  ctx.fillStyle=palette.rim;
  ctx.fillRect(x,y+2,1,height-2);
  ctx.fillStyle=palette.gills;
  ctx.fillRect(x-width/2,y+2,width,2);
  ctx.fillStyle=palette.cap;
  ctx.fillRect(x-width/2,y,width,2);
  ctx.fillRect(x-width/2+2,y-2,width-4,2);
  ctx.fillStyle=`rgb(${palette.glow})`;
  ctx.fillRect(x-width/2+2,y-3,width-5,1);
  ctx.fillRect(x-2,y,1,1);
}

function drawSplashTitle(canvas,headline) {
  const ctx=canvas.getContext('2d');
  const unit=6, left=5, top=18;
  canvas.width=headline.length*36+left*2;
  canvas.height=top+7*unit+7;
  const faces=['#737379','#828084','#8e8987','#99918a','#77767c'];
  const perches=[];
  let origin=left;
  for(const [index,letter] of [...headline].entries()) {
    const rows=stoneLetters[letter];
    if(!rows) {
      origin+=36;
      continue;
    }
    const crown=top+(index%3===1?2:0);
    const solid=(col,row)=>col>=0 && col<5 && row>=0 && row<7 && Boolean(rows[row]&(1<<(4-col)));
    for(let row=0;row<7;row++) {
      for(let col=0;col<5;col++) {
        if(!solid(col,row)) continue;
        ctx.fillStyle='#30303d';
        ctx.fillRect(origin+col*unit+2,crown+row*unit+3,unit,unit);
      }
    }
    for(let row=0;row<7;row++) {
      for(let col=0;col<5;col++) {
        if(!solid(col,row)) continue;
        const vein=(index*53+row*17+col*11)%23;
        const x=origin+col*unit, y=crown+row*unit;
        const upper=!solid(col,row-1), leftEdge=!solid(col-1,row);
        const lower=!solid(col,row+1), rightEdge=!solid(col+1,row);
        ctx.fillStyle=faces[vein%faces.length];
        ctx.fillRect(x,y,unit,unit);
        ctx.fillStyle='#c1b3a5';
        if(upper) ctx.fillRect(x+(vein%3===0?1:0),y,unit-(vein%3===0?1:0),1);
        if(leftEdge) ctx.fillRect(x,y+1,1,unit-1);
        ctx.fillStyle='#514e56';
        if(lower) ctx.fillRect(x,y+unit-1,unit,1);
        if(rightEdge) ctx.fillRect(x+unit-1,y+1,1,unit-1);
        ctx.fillStyle=vein%3===0?'#4d4850':'#aaa297';
        ctx.fillRect(x+1+vein%4,y+1+vein%3,1+(vein%7===0?1:0),1);
        if(vein<4) {
          ctx.fillStyle='#54515b';
          ctx.fillRect(x+2,y+3,3,1);
          ctx.fillRect(x+4,y+4,1,1);
        }
        if(upper && leftEdge && vein%2===0) {
          ctx.clearRect(x,y,2,1);
          ctx.clearRect(x,y+1,1,1);
        }
      }
    }
    if(headline==='DEADFALL' && (index===1 || index===5 || index===7)) {
      perches.push({x:origin+(index===7?4:index===5?11:16),y:crown,index});
    }
    origin+=36;
  }
  for(const {x,y,index} of perches) {
    const color=mushroomColors[index===7?2:0];
    titleMushroom(ctx,x,y,10,10,color);
    titleMushroom(ctx,x+7,y,6,8,color);
  }
}
