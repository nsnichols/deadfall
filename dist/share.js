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
let sharedImage=null;

document.addEventListener('deadfall-screen',async()=>{
  shareScore.hidden=mode!=='ended' || !lastRun;
  shareScore.textContent='Share score';
  sharedImage=null;
  if(shareScore.hidden || !navigator.share || !navigator.canShare) return;
  const result=lastRun;
  try {
    await document.fonts?.load('24px "Deadfall Pixel"');
  } catch {}
  if(mode!=='ended' || lastRun!==result) return;
  drawScoreCard(result,replayUrl(result)).toBlob(blob=>{
    if(!blob || mode!=='ended' || lastRun!==result) return;
    sharedImage=new File([blob],'deadfall-score.png',{type:'image/png'});
  },'image/png');
});

async function copyChallengeLink(url) {
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    const field=document.createElement('textarea');
    field.value=url;
    field.readOnly=true;
    field.style.cssText='position:fixed;top:0;left:0;opacity:0;pointer-events:none';
    document.body.append(field);
    try {
      field.select();
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      field.remove();
      shareScore.focus({preventScroll:true});
    }
  }
}

shareScore.onclick=async()=>{
  const result=lastRun;
  if(mode!=='ended' || !result) return;
  const url=replayUrl(result);
  const withImage={files:[sharedImage],url};
  const payload=sharedImage && navigator.canShare(withImage) ? withImage : {url};
  if(navigator.share && (navigator.canShare?.(payload) ?? true)) {
    try {
      await navigator.share(payload);
      return;
    } catch(error) {
      if(error.name==='AbortError') return;
    }
  }
  if(mode!=='ended' || lastRun!==result) return;
  const copied=await copyChallengeLink(url);
  if(mode!=='ended' || lastRun!==result) return;
  if(copied) shareScore.textContent='Link copied';
  else window.prompt('Copy this challenge link',url);
};
