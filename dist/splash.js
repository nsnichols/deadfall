'use strict';

function drawSplash(t) {
  const playCamera=camera;
  camera=START_X-158;
  try {
    const x=82, floor=H-116, y=floor-42*3;
    const lamp={
      x:x+81,y:y+20,angle:-.19+Math.sin(t*.9)*.07,
      output:.96,reach:680
    };
    backdrop(t);
    const mushrooms=terrain(t);
    paintSplashLedge(floor);
    foreground(t);
    drawCaveLighting(lamp,mushrooms,riverGlow(t),roofShafts(),t);

    for(let i=0;i<21;i++) {
      const distance=25+(i*43+t*(5+i%4))%420;
      const spread=((i*17)%23-11)*distance*.019;
      const dx=Math.cos(lamp.angle),dy=Math.sin(lamp.angle);
      const tone=i%6===0?'#cfad78':'#756451';
      fill(tone,lamp.x+dx*distance-dy*spread,lamp.y+dy*distance+dx*spread,i%6===0?2:1,1);
    }
    paintSplashSurveyor(x,y,t);
  } finally {
    camera=playCamera;
  }
}

function paintSplashLedge(floor) {
  for(let x=0;x<251;x+=3) {
    const outer=x<72 ? -(72-x)*.21 : x>193 ? (x-193)*.59 : 0;
    const y=floor+Math.round(outer)+(x<72 || x>193?Math.floor(Math.sin(x*.17)*3):0);
    fill('#111824',x,y,3,H-y);
    fill('#45424c',x,y,3,3);
    fill('#302d38',x,y+3,3,7);
    const joint=y+15+Math.floor(x*.15)+Math.round(Math.sin(x*.16)*2);
    fill('#252936',x,joint,3,2);
    if(x%21===0) fill('#413e48',x,joint+2,3,6);
  }
}

const portraitPalette={
  o:'#111622',h:'#5c4132',H:'#c38b49',L:'#f1c57d',
  a:'#a4614c',A:'#de9a70',W:'#f8c18d',
  v:'#203b46',V:'#39697a',T:'#659ba0',
  r:'#7c3c47',R:'#bc5b55',b:'#293043',B:'#4d5963',m:'#a1a294',
  g:'#23354c',G:'#598394',q:'#b8e1db'
};
const splashSurveyor=[
  '..........ooooooooo..............',
  '........ooLLLLLLLLLoo............',
  '......ooLLLHHHHHHHHHoo...........',
  '.....oLLHHHHHHHHHHHHHho..........',
  '.....oLHHHHHHHHHHHHHHHho.........',
  '....ooHHHHHHHHHHHHHHHhhhoo.......',
  '....ohhhhhhhhhhhhhhhhhhhHooo.....',
  '.....ooooooBBBBBBBBBBoooooo......',
  '.......oaaoogggggggggoaaaao......',
  '.......oaaooGGGggggggoaaaoo......',
  '.......oaaaooqqGGgggooAAAAo......',
  '........oAAAAoooooooAAAAAAao.....',
  '........oAAAAAAAAAAAAAWWAo......',
  '.........oAAAAaAAAAAAAaaooo......',
  '......oooooAAaaaAAAAaaoo.........',
  '.....obBBVooaaaAAAAaooo..........',
  '....obVVVVoVroooooVVoo...........',
  '....obTVVVoVRoVTVTTTVVoo.........',
  '....obVTVVoVRVVTTTTTVVVo.........',
  '....obVVVVoVVRVTTTVbVVVoo........',
  '....obVVVVoVVRVVVVboVVVbbooooo...',
  '....obVTVVoVVVRVVVoobVVbbbBBbbo..',
  '....obVVVVoVVVRVTVooobbVVbbbBmo..',
  '.....obVbooVVVRVVVoooobbbVBBbmo..',
  '.....oooooVVVRVVVVoo.oooooo......',
  '.........oVVRVVVVToo.............',
  '.........oVRVVVTTVo..............',
  '.........oRVVVVVVVo..............',
  '.........oRRbbbRRoo..............',
  '.........oobBBBbboo..............',
  '.........obBBbbBbo...............',
  '.........obBVbbBBbo..............',
  '........obBVboobVBbo.............',
  '........obBBbo.obVBbo............',
  '.......obBVbo...obBBbo...........',
  '.......obBBbo...obBVBoo..........',
  '.......obbbbo....obBBbbo.........',
  '.......obBBbbo...obbbbbbo........',
  '......obBBBBbo...obBBBBbboo......',
  '......obbbbbbbo..obbbbbbbbo......',
  '......oBBBBBBBo..oBBBBBBBBo......',
  '......ooooooooo..oooooooooo......'
];
function paintSplashSurveyor(x,y,t) {
  ctx.save();
  ctx.translate(Math.round(x),Math.round(y));
  ctx.scale(3,3);
  for(const [row,pixels] of splashSurveyor.entries()) {
    for(const [col,pixel] of [...pixels].entries()) {
      if(portraitPalette[pixel]) fill(portraitPalette[pixel],col,row,1,1);
    }
  }
  fill('#473441',24,4,5,5);
  fill('#d29351',25,5,4,3);
  fill('#fff1ba',27,6,3,2);
  fill('#e6c284',25,8,4,1);
  const angle=-.13;
  drawLauncher(24,21,angle);
  const muzzleX=24+Math.cos(angle)*17, muzzleY=21+Math.sin(angle)*17;
  paintReadyClaw(muzzleX,muzzleY);
  fill('#76898a',27,22,3,2);
  fill('#b7c1af',29,22,1,1);
  fill(Math.sin(t*2)>.55?'#ffdf9f':'#cc8b54',38,18,1,1);
  ctx.restore();
}

function paintReadyClaw(x,y) {
  fill('#262b38',x-3,y-3,10,7);
  fill('#64737b',x-2,y-2,7,5);
  fill('#d3a268',x-1,y-2,2,5);
  const fingers=[
    [3,2,4],[4,3,5],[6,4,5],[8,6,5],[10,8,5],
    [12,9,5],[14,9,4],[16,8,4],[18,7,3],[19,5,2]
  ];
  for(const side of [-1,1]) {
    for(const [reach,spread,thickness] of fingers) {
      const edge=side<0 ? y-spread-thickness+1 : y+spread;
      fill('#29303b',x+reach,edge-1,2,thickness+2);
      fill('#758891',x+reach,edge,2,thickness);
      fill('#d0d4cb',x+reach,side<0?edge:edge+thickness-1,2,1);
    }
    fill('#e2d8b7',x+20,y+side*5,1,2);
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
  const unit=7, left=9, top=15, advance=42;
  canvas.width=headline.length*advance+left*2;
  canvas.height=top+7*unit+7;
  const faces=['#66666f','#77767d','#8e8886','#9b938b','#6d6d77'];
  let origin=left;
  for(const [index,letter] of [...headline].entries()) {
    const rows=stoneLetters[letter];
    if(!rows) {
      origin+=advance;
      continue;
    }
    const crown=top+[2,-1,1,4,0,3,1,-2][index%8];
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
        ctx.fillStyle='#baada0';
        if(upper) {
          const bite=vein%4;
          ctx.clearRect(x,y,bite,1);
          ctx.fillRect(x+bite,y,unit-bite,1);
          if(bite>1) ctx.clearRect(x,y+1,bite-1,1);
        }
        if(leftEdge) {
          const bite=vein%3;
          if(bite) ctx.clearRect(x,y+2,bite,2);
          ctx.fillRect(x+bite,y+2,1,2);
          ctx.fillRect(x,y+unit-2,1,2);
        }
        ctx.fillStyle='#514e56';
        if(lower) {
          ctx.fillRect(x,y+unit-1,unit-1,1);
          if(vein%3===2) ctx.clearRect(x+2,y+unit-2,3,2);
        }
        if(rightEdge) {
          ctx.fillRect(x+unit-1,y+1,1,unit-2);
          if(vein%3===1) ctx.clearRect(x+unit-2,y+3,2,2);
        }
        ctx.fillStyle=vein%3===0?'#4d4850':'#aaa297';
        ctx.fillRect(x+1+vein%4,y+1+vein%3,1+(vein%7===0?1:0),1);
        if(vein<7) {
          ctx.fillStyle='#514e59';
          ctx.fillRect(x+1,y+1,1,2);
          ctx.fillRect(x+2,y+3,2,1);
          ctx.fillRect(x+4,y+4,1,2);
          ctx.fillStyle='#aba299';
          ctx.fillRect(x+5,y+5,1,1);
        }
        ctx.fillStyle=vein%2?'#68676f':'#b0a69a';
        ctx.fillRect(x+1+(vein*3)%4,y+1+(vein*5)%4,1,1);
        if(upper && leftEdge && vein%2===0) {
          ctx.clearRect(x,y,2,1);
          ctx.clearRect(x,y+1,1,1);
        }
      }
    }
    if(headline==='DEADFALL') {
      if(index===1) titleMushroom(ctx,origin+16,crown+3*unit,7,9,mushroomColors[0]);
      if(index===2) titleMushroom(ctx,origin+14,crown,8,10,mushroomColors[0]);
      if(index===3) titleShelf(ctx,origin+32,crown+17,12,mushroomColors[1]);
      if(index===7) titleShelf(ctx,origin+10,crown+32,16,mushroomColors[2]);
    }
    origin+=advance;
  }
}

function titleShelf(ctx,x,y,width,palette) {
  for(let tier=0;tier<2;tier++) {
    const size=width-tier*4, top=y+tier*4;
    ctx.fillStyle=palette.gills;
    ctx.fillRect(x-3,top+1,size,4);
    ctx.fillStyle=palette.cap;
    ctx.fillRect(x-4,top,size,3);
    ctx.fillStyle=palette.rim;
    ctx.fillRect(x-2,top-1,size-3,1);
    ctx.fillStyle=`rgb(${palette.glow})`;
    ctx.fillRect(x+1,top,size-7,1);
    for(let rib=3;rib<size-4;rib+=3) {
      ctx.fillStyle=palette.gills;
      ctx.fillRect(x+rib,top+2,1,2);
    }
  }
}
