'use strict';

function drawSplash(t) {
  const playCamera=camera;
  camera=START_X-158;
  try {
    const x=82, floor=H-116, y=floor-42*3;
    const lamp={
      x:x+66,y:y+23,angle:-.19+Math.sin(t*.9)*.07,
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
  o:'#101621',k:'#674d38',h:'#967149',H:'#c3945e',L:'#ebc590',
  a:'#785749',A:'#b6886c',g:'#263747',G:'#55747d',q:'#9ab4b2',
  d:'#213537',v:'#305254',V:'#537e77',T:'#87a598',
  r:'#643c40',R:'#a46152',b:'#262c35',B:'#47515b',m:'#8c9690'
};
const splashSurveyor=[
  '.........ooooooo.............',
  '.......ooHHHHHHHoo...........',
  '......oHLLLLLLHHHho..........',
  '.....oHLLHHHHHHHHHho.........',
  '.....oHHHHHHHHHHHhhho........',
  '.....ohHHHHHHHHHHHHhoo.......',
  '.....okkkkkkkkkkkkkkkko......',
  '......oBBBBBBBBBBBBBBo.......',
  '......oBBgggggggGGoAao.......',
  '......oBBgggggGGqoAaao.......',
  '.......obggGGGogoAAao........',
  '.......oBooaaaaAAAao.........',
  '........oaAAAAAaaao..........',
  '.........oAAAAaaoo...........',
  '.......ooooaaaaoo............',
  '.....oooooobaaaooooo.........',
  '....odVVVVoovVVVVTVo.........',
  '...odTVVVVvoRVVVTTTVoo.......',
  '...odVTVVVvoVRVVVVVTVoo......',
  '...odVVVVVvoVVRVVVVVVVo......',
  '...odVVVVVvoVVVRVVTTTVVo.....',
  '...odVVVVVvoVVVVRVVTTVVo.....',
  '....odVVdvoVVVVRooVVVVoo.....',
  '....oddddooVVVRVoobVVVbbo....',
  '.....oooooRVVVVvoobbbbBBoo...',
  '........oRVVVVVvo..obmmmoo...',
  '........oRVVVVVvo............',
  '........orRRmRRvo............',
  '........oobBBBboo............',
  '........obBBbBBbo............',
  '........obBBbBBBbo...........',
  '.......obBBbbVBBo............',
  '.......obBBboobVBBo..........',
  '.......obBBbo.obBBbo.........',
  '......obBBbbo.obBBbbo........',
  '......obBBbo...obBBbo........',
  '......obBBbo...obBBbo........',
  '......obBBbo...obBBbo........',
  '.....ooBBbbo...obBBboo.......',
  '.....obbbbbbbo.obbbbbboo.....',
  '.....oBBBBBBBo.oBBBBBBBo.....',
  '.....ooooooooo.ooooooooo.....'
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
  fill('#3d3838',19,5,5,4);
  fill('#bd955e',20,6,3,3);
  fill('#fff1ba',22,6,2,2);
  fill('#27323b',22,21,14,5);
  fill('#697982',24,21,13,3);
  fill('#a8b0a4',25,21,11,1);
  fill('#34424f',24,24,8,2);
  fill('#62564a',24,25,4,3);
  fill('#b18b60',25,25,2,1);
  fill('#263039',23,24,3,3);
  fill('#64757a',23,24,2,1);
  fill(Math.sin(t*2)>.55?'#f8d796':'#9c7755',32,22,1,1);
  paintReadyClaw(36,22);
  ctx.restore();
}

function paintReadyClaw(x,y) {
  fill('#393e43',x-1,y-2,4,5);
  fill('#a78e6d',x,y-2,2,4);
  for(const side of [-1,1]) {
    fill('#546974',x+2,y+side*2,3,2);
    fill('#9aaaab',x+4,y+side*4,3,2);
    fill('#d3d4c3',x+6,y+side*3,1,2);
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

function drawSplashTitle(canvas,headline) {
  const ctx=canvas.getContext('2d');
  const unit=7, left=9, top=15, advance=42;
  canvas.width=headline.length*advance+left*2;
  canvas.height=top+7*unit+7;
  const strata=['#9b9188','#978e87','#8e8682','#89817e','#857d7c','#807a79','#797476'];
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
        ctx.fillStyle=strata[row];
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
        if(vein%3===0) {
          ctx.fillStyle=vein%2?'#b0a69a':'#645d5d';
          ctx.fillRect(x+1+vein%5,y+1+vein%4,1,1);
        }
        const fracture=14+(index%3)*5+Math.floor((col*unit)/4);
        if(fracture>=row*unit && fracture<row*unit+unit-1) {
          const cutY=crown+fracture;
          ctx.fillStyle='#625957';
          ctx.fillRect(x+(col%2),cutY,unit-1,1);
          ctx.fillStyle='#a79a8e';
          ctx.fillRect(x+2,cutY+1,unit-3,1);
        }
        if(upper && leftEdge && vein%2===0) {
          ctx.clearRect(x,y,2,1);
          ctx.clearRect(x,y+1,1,1);
        }
      }
    }
    origin+=advance;
  }
}
