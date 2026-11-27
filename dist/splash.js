'use strict';

function splashPolygon(ctx,color,points) {
  ctx.fillStyle=color;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for(const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fill();
}
function splashStroke(ctx,color,width,points) {
  ctx.strokeStyle=color;
  ctx.lineWidth=width;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for(const point of points.slice(1)) ctx.lineTo(...point);
  ctx.stroke();
}
function splashRandom(i) {
  return ((Math.imul(i+103,0x6c078965) ^ Math.imul(i+29,0x9e3779b9))>>>0)/4294967296;
}

function drawSplash(ctx,t,ended) {
  ctx.save();
  ctx.lineJoin='round';
  ctx.lineCap='round';
  ctx.fillStyle='#090f18';
  ctx.fillRect(0,0,800,450);
  splashPolygon(ctx,'#151d2a',[[0,44],[141,21],[281,6],[411,73],[483,48],[620,81],[698,57],[800,38],[800,352],[660,391],[494,370],[329,403],[0,375]]);
  splashPolygon(ctx,'#202835',[[114,192],[237,103],[293,117],[349,78],[444,96],[523,150],[438,154],[380,203],[332,187],[299,263],[302,356],[257,450],[0,450],[0,340]]);
  splashPolygon(ctx,'#101723',[[0,15],[143,0],[305,0],[403,29],[446,12],[594,0],[800,0],[800,85],[723,67],[695,104],[655,76],[597,86],[578,109],[550,86],[488,94],[485,115],[430,77],[375,86],[329,62],[286,81],[264,121],[235,119],[165,168],[97,181],[22,240],[0,261]]);
  splashPolygon(ctx,'#28303b',[[0,205],[85,181],[106,161],[164,145],[218,105],[282,88],[300,66],[342,54],[363,64],[345,88],[311,101],[279,148],[225,143],[193,180],[154,180],[95,232],[0,294]]);
  splashPolygon(ctx,'#121a25',[[0,303],[69,244],[107,253],[151,225],[185,229],[198,215],[237,220],[264,188],[291,173],[308,188],[289,212],[269,217],[242,261],[201,256],[186,277],[139,273],[96,337],[18,369],[0,398]]);
  for(let i=0;i<54;i++) {
    const x=splashRandom(i*5)*335;
    const y=24+splashRandom(i*5+1)*330;
    const length=4+splashRandom(i*5+2)*24;
    splashStroke(ctx,i%3===0?'#38424c':'#222c37',i%4===0?1.2:.65,
      [[x,y],[x+length*.48,y-4],[x+length,y-6-splashRandom(i+701)*10]]);
  }
  splashPolygon(ctx,'#0b121f',[[0,383],[91,336],[133,339],[179,327],[210,352],[257,348],[274,360],[318,363],[336,384],[289,411],[274,450],[0,450]]);
  splashPolygon(ctx,'#303a44',[[0,384],[88,335],[132,338],[175,327],[212,350],[251,347],[270,360],[310,362],[324,373],[282,368],[251,365],[210,360],[179,341],[134,352],[89,346],[10,400]]);
  splashStroke(ctx,'#51606a',1,[[14,383],[90,337],[134,340],[174,329],[210,353],[248,349]]);

  if(ended) {
    splashPolygon(ctx,'#192a35',[[288,418],[393,401],[469,415],[534,400],[681,407],[800,395],[800,450],[268,450]]);
    for(let i=0;i<10;i++) {
      const x=306+splashRandom(i+406)*490;
      const y=414+i%4*8+Math.sin(t*1.1+i)*2;
      splashStroke(ctx,i%2?'#40616a':'#27434f',1.3,[[x,y],[x+21,y-1],[x+48,y]]);
    }
  }
  // The rope catches the light where it crosses the darker strata.
  splashStroke(ctx,'#111723',4.3,[[142,286],[204,222],[267,157],[333,98]]);
  splashStroke(ctx,'#ac8761',1.9,[[142,285],[202,222],[267,156],[333,98]]);
  splashStroke(ctx,'#605643',.9,[[144,287],[210,218],[298,128],[337,96]]);

  ctx.save();
  ctx.translate(151,258);
  ctx.rotate(-.142+Math.sin(t*.66)*.027);
  ctx.globalCompositeOperation='screen';
  const light=ctx.createLinearGradient(0,0,642,0);
  light.addColorStop(0,'rgba(255,204,121,.64)');
  light.addColorStop(.24,'rgba(235,169,83,.33)');
  light.addColorStop(.73,'rgba(220,154,78,.18)');
  light.addColorStop(1,'rgba(206,144,76,0)');
  splashPolygon(ctx,light,[[0,-3],[220,-56],[487,-94],[668,-102],[668,81],[440,62],[172,27],[0,4]]);
  const core=ctx.createLinearGradient(0,0,580,0);
  core.addColorStop(0,'rgba(255,225,165,.38)');
  core.addColorStop(1,'rgba(219,155,82,0)');
  splashPolygon(ctx,core,[[0,-2],[300,-24],[579,-45],[578,43],[285,23],[0,2]]);
  for(let i=0;i<25;i++) {
    const x=17+splashRandom(i+940)*580+Math.sin(t*.9+i)*4;
    const y=(splashRandom(i+1020)-.5)*(16+x*.20)+Math.sin(t*.51+i*2)*3;
    const alpha=.19+.18*(1+Math.sin(t*.85+i))*.5;
    ctx.fillStyle=`rgba(255,223,168,${alpha})`;
    ctx.fillRect(x,y,i%9===0?2:1,i%9===0?2:1);
  }
  ctx.restore();

  // Claw, catch plate, and the fresh scratches in the stone.
  splashPolygon(ctx,'#9b7958',[[326,107],[325,101],[334,93],[338,83],[343,84],[341,96],[331,106]]);
  splashStroke(ctx,'#e7bb84',2.2,[[330,101],[337,94],[335,85],[341,77],[348,75]]);
  splashStroke(ctx,'#ba8a61',2.2,[[336,101],[346,95],[350,89],[347,85]]);
  splashStroke(ctx,'#6c5746',1.1,[[344,78],[349,74],[352,70]]);
  splashStroke(ctx,'#d5a36e',.8,[[349,88],[354,86],[359,86]]);
  splashStroke(ctx,'#b79168',.8,[[336,84],[333,78],[334,73]]);

  // Surveyor silhouette, harness, and helmet catching the lamp's spill.
  splashPolygon(ctx,'#101923',[[105,338],[112,306],[106,286],[116,271],[135,269],[148,281],[149,304],[158,328],[153,335],[136,334],[128,314],[122,333],[121,341]]);
  splashPolygon(ctx,'#35464b',[[106,293],[117,277],[134,274],[146,285],[143,306],[132,320],[113,312]]);
  splashPolygon(ctx,'#22333d',[[110,294],[100,291],[99,279],[111,275],[118,278],[118,295]]);
  splashPolygon(ctx,'#47595a',[[124,274],[136,270],[143,275],[148,285],[146,289],[137,287],[135,278]]);
  splashStroke(ctx,'#9f6650',3,[[119,278],[121,294],[139,302]]);
  splashStroke(ctx,'#b47e5f',2,[[141,284],[132,295],[113,301]]);
  splashStroke(ctx,'#596468',1.3,[[112,334],[118,319],[120,309]]);
  splashStroke(ctx,'#6b746b',1,[[137,310],[143,323],[147,328]]);
  splashPolygon(ctx,'#867563',[[128,267],[131,255],[145,252],[151,258],[150,267],[142,272],[137,274]]);
  splashPolygon(ctx,'#a68155',[[119,257],[124,250],[134,246],[144,247],[151,253],[153,259],[141,258],[132,260],[117,261]]);
  splashStroke(ctx,'#d7b176',1.7,[[124,252],[134,247],[143,248],[149,253]]);
  splashStroke(ctx,'#584637',1.3,[[121,258],[133,256],[146,256]]);
  splashStroke(ctx,'#473f37',1,[[136,271],[144,265],[145,258]]);
  splashPolygon(ctx,'#39444a',[[137,282],[147,279],[149,283],[145,289],[141,289],[135,286]]);
  splashStroke(ctx,'#b8986c',2.1,[[139,285],[146,281],[151,277],[157,272]]);
  splashStroke(ctx,'#e5c493',1,[[148,281],[153,275],[158,272]]);
  const halo=ctx.createRadialGradient(151,258,1,151,258,16);
  halo.addColorStop(0,'rgba(255,241,197,.78)');
  halo.addColorStop(1,'rgba(255,196,109,0)');
  ctx.fillStyle=halo;
  ctx.fillRect(135,242,32,32);
  ctx.fillStyle='#fff1c0';
  ctx.fillRect(148,256,6,3);

  const vignette=ctx.createRadialGradient(444,224,170,444,224,462);
  vignette.addColorStop(0,'rgba(5,9,16,0)');
  vignette.addColorStop(1,'rgba(5,9,16,.7)');
  ctx.fillStyle=vignette;
  ctx.fillRect(0,0,800,450);
  ctx.restore();
}

// The headline uses uneven marker strokes, with quieter serif type elsewhere.
const splashLetters={
  A:[[[0,68],[14,4],[19,1],[35,68]],[[6,43],[27,40]]],
  C:[[[34,10],[28,4],[16,4],[6,13],[3,34],[5,56],[14,66],[29,64],[34,57]]],
  D:[[[1,67],[3,4],[20,3],[31,12],[34,30],[32,51],[25,61],[14,67],[1,67]]],
  E:[[[33,3],[5,4],[3,67],[34,65]],[[5,34],[26,33]]],
  F:[[[2,68],[5,5],[34,2]],[[5,34],[28,32]]],
  G:[[[34,11],[27,3],[15,4],[6,15],[3,37],[7,58],[15,66],[29,65],[34,56],[34,38],[22,38]]],
  L:[[[6,3],[3,67],[34,64]]],
  M:[[[0,68],[5,4],[11,4],[20,42],[31,4],[36,3],[38,67]]],
  O:[[[16,4],[27,4],[34,16],[36,40],[32,57],[23,65],[12,66],[5,58],[2,39],[3,22],[9,8],[16,4]]],
  P:[[[2,68],[5,5],[21,3],[32,9],[34,21],[28,34],[5,36]]],
  R:[[[1,67],[5,5],[21,3],[31,10],[34,22],[27,33],[5,35]],[[20,35],[35,67]]],
  S:[[[34,10],[26,4],[13,5],[5,14],[6,26],[16,34],[27,37],[34,47],[33,56],[25,64],[11,66],[3,59]]],
  U:[[[5,3],[3,45],[6,59],[13,66],[25,65],[33,55],[35,2]]],
  V:[[[0,4],[13,62],[18,68],[34,2]]]
};

function drawSplashTitle(canvas,headline) {
  const ctx=canvas.getContext('2d');
  const glyphs=[...headline].map((letter,index)=>({
    strokes:splashLetters[letter],
    width:letter===' '?19:49,
    tilt:(splashRandom(index+1062)-.5)*.12
  }));
  const width=glyphs.reduce((sum,glyph)=>sum+glyph.width,0);
  const scale=Math.min(1.62,600/Math.max(1,width));
  canvas.width=Math.ceil(width*scale+24);
  canvas.height=Math.ceil(88*scale);
  ctx.save();
  ctx.translate(12,8*scale);
  ctx.scale(scale,scale);
  ctx.lineJoin='bevel';
  ctx.lineCap='square';
  for(const {strokes,width,tilt} of glyphs) {
    if(strokes) {
      ctx.save();
      ctx.rotate(tilt);
      for(const points of strokes) {
        splashStroke(ctx,'#26252e',9,points.map(([x,y])=>[x+2,y+3]));
        splashStroke(ctx,'#e5cfaa',7.8,points);
        splashStroke(ctx,'#f7e5bf',2.1,points.map(([x,y])=>[x-.7,y-1]));
      }
      // A few dry-brush breaks keep the lettering from looking machined.
      ctx.fillStyle='#b79c7f';
      for(const points of strokes) {
        for(let i=0;i<points.length-1;i+=2) {
          const [x,y]=points[i], [nextX,nextY]=points[i+1];
          ctx.fillRect(x+(nextX-x)*.62,y+(nextY-y)*.62,2.2,.7);
        }
      }
      ctx.restore();
    }
    ctx.translate(width,0);
  }
  ctx.restore();
}
