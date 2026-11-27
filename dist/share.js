'use strict';

function replayUrl({seed,points}) {
  const entry=/^https?:$/.test(location.protocol) ?
    location.href : 'https://nsnichols.github.io/deadfall/';
  const url=new URL(entry);
  url.search='';
  url.hash='';
  url.searchParams.set('seed',seed);
  url.searchParams.set('points',String(points));
  return url.href;
}

function drawScoreCard(result,url) {
  const card=document.createElement('canvas');
  card.width=720;
  card.height=380;
  const art=card.getContext('2d');
  const rect=(color,x,y,w,h)=>{
    art.fillStyle=color;
    art.fillRect(x,y,w,h);
  };
  function caption(text,x,y,size,color,maxWidth) {
    art.textAlign='center';
    art.fillStyle=color;
    art.font=`${size}px "Deadfall Pixel", monospace`;
    art.fillText(text,x,y,maxWidth);
  }
  rect('#0a101c',0,0,720,380);
  for(let x=0;x<720;x+=4) {
    const depth=17+Math.round(21*Math.abs(Math.sin(x*.021))+38*Math.max(0,Math.sin(x*.067)));
    rect('#202637',x,0,4,depth);
    rect('#524150',x,depth-3,4,3);
    rect('#121d2a',x,380-depth,4,depth);
  }
  for(let i=0;i<37;i++) {
    const x=15+i*97%690,y=33+i*41%310;
    rect(i%5?'#385360':'#807555',x,y,i%4+1,1);
  }

  rect('#6d5961',53,49,614,286);
  rect('#101724',55,51,610,282);
  rect('#bf905f',55,51,610,3);
  const logo=document.createElement('canvas');
  drawSplashTitle(logo,'DEADFALL');
  art.imageSmoothingEnabled=false;
  art.drawImage(logo,183,71);
  rect('#394654',86,157,548,1);

  caption(formatRunScore(result),360,218,32,'#ffcc85',550);
  rect('#394654',86,252,548,1);
  caption(`CAVE ${result.seed}`,360,280,19,'#e1c7a4',520);
  caption(url,360,307,15,'#a6bfbd',550);
  return card;
}

const shareScore=$('share-score');
const replaySeedLink=$('replay-seed');
let sharedImage=null;

document.addEventListener('deadfall-screen',async()=>{
  shareScore.hidden=replaySeedLink.hidden=mode!=='ended' || !lastRun;
  shareScore.disabled=true;
  sharedImage=null;
  if(mode!=='ended' || !lastRun) return;
  const result=lastRun;
  const url=replayUrl(result);
  replaySeedLink.href=url;
  try {
    await document.fonts?.load('24px "Deadfall Pixel"');
  } catch {}
  if(mode!=='ended' || lastRun!==result) return;
  drawScoreCard(result,url).toBlob(blob=>{
    if(!blob || mode!=='ended' || lastRun!==result) return;
    sharedImage=new File([blob],'deadfall-score.png',{type:'image/png'});
    shareScore.disabled=false;
  },'image/png');
});

shareScore.onclick=async()=>{
  const file=sharedImage;
  if(!file) return;
  const payload={files:[file],url:replaySeedLink.href};
  if(navigator.share && navigator.canShare?.(payload)) {
    try {
      await navigator.share(payload);
      return;
    } catch(error) {
      if(error.name==='AbortError') return;
    }
  }
  const url=URL.createObjectURL(file);
  const download=document.createElement('a');
  download.href=url;
  download.download=file.name;
  download.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
