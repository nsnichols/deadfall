'use strict';

function isMobileDevice(agent) {
  if (agent.userAgentData?.mobile) return true;
  if (/Android|iPhone|iPad|iPod|Windows Phone/i.test(agent.userAgent)) return true;
  return agent.platform==='MacIntel' && agent.maxTouchPoints>1;
}

if (isMobileDevice(navigator)) {
  const stage=$('stage');
  const controls=$('touch-controls');
  const dpad=$('touch-dpad');
  const grapple=$('touch-grapple');
  const fullscreen=$('fullscreen');
  const menu=$('mobile-menu');
  const options=$('game-options');
  const portrait=matchMedia('(orientation: portrait)');
  let dpadPointer=null, gesture=null;

  mobileDisplay=true;
  stage.dataset.mobile='true';
  $('keyboard-help').hidden=true;
  $('touch-help').hidden=false;
  fullscreen.hidden=false;
  menu.hidden=false;

  function setMenu(open) {
    options.hidden=!open;
    menu.setAttribute('aria-expanded',String(open));
  }
  menu.onclick=()=>setMenu(options.hidden);
  document.addEventListener('pointerdown',e=>{
    if(!options.hidden && !menu.contains(e.target) && !options.contains(e.target)) setMenu(false);
  });
  function sizePlayfield() {
    if(mobilePortrait) return;
    const {width,height}=stage.getBoundingClientRect();
    if(width<=0 || height<=0) return;
    const target=Math.round(H*width/height);
    if(target===W) return;
    W=canvas.width=lightMask.width=target;
  }

  function syncMobileScreen() {
    setMenu(false);
    dpadPointer=null;
    gesture=null;
    touchKeys.clear();
    touchAiming=false;
    dpad.dataset.x='0';
    dpad.dataset.y='0';
    const playing=mode==='run' && !mobilePortrait;
    controls.hidden=!playing;
    $('touch-pause').hidden=!playing;
  }
  function syncOrientation() {
    mobilePortrait=portrait.matches;
    $('rotate-screen').hidden=!mobilePortrait;
    $('panel').inert=mobilePortrait;
    sizePlayfield();
    if(mobilePortrait && mode==='run') show('pause');
    else syncMobileScreen();
  }
  document.addEventListener('deadfall-screen',syncMobileScreen);
  if(portrait.addEventListener) portrait.addEventListener('change',syncOrientation);
  else portrait.addListener(syncOrientation);
  window.addEventListener('resize',sizePlayfield);
  syncOrientation();

  function updateDpad(e) {
    const box=dpad.getBoundingClientRect();
    const x=(e.clientX-box.left)/box.width-.5;
    const y=(e.clientY-box.top)/box.height-.5;
    const dx=Math.abs(x)>.15?Math.sign(x):0;
    const dy=Math.abs(y)>.15?Math.sign(y):0;
    const horizontal=dx<0?'ArrowLeft':dx>0?'ArrowRight':null;
    const vertical=dy<0?'ArrowUp':dy>0?'ArrowDown':null;
    const newPump=horizontal && !touchKeys.has(horizontal);
    touchKeys.clear();
    if(horizontal) touchKeys.add(horizontal);
    if(vertical) touchKeys.add(vertical);
    if(newPump) moveDirection(dx);
    dpad.dataset.x=String(dx);
    dpad.dataset.y=String(dy);
  }
  dpad.addEventListener('pointerdown',e=>{
    if(dpadPointer!==null || mode!=='run' || mobilePortrait) return;
    e.preventDefault();
    caveAudio.unlock();
    dpadPointer=e.pointerId;
    dpad.setPointerCapture(e.pointerId);
    updateDpad(e);
  });
  dpad.addEventListener('pointermove',e=>{
    if(e.pointerId===dpadPointer) updateDpad(e);
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture']) {
    dpad.addEventListener(name,e=>{
      if(e.pointerId!==dpadPointer) return;
      dpadPointer=null;
      touchKeys.clear();
      dpad.dataset.x='0';
      dpad.dataset.y='0';
    });
  }

  grapple.addEventListener('pointerdown',e=>{
    if(gesture || mode!=='run' || mobilePortrait) return;
    e.preventDefault();
    caveAudio.unlock();
    gesture={pointer:e.pointerId,x:e.clientX,y:e.clientY,dragged:false};
    grapple.setPointerCapture(e.pointerId);
  });
  function updateGrapple(e) {
    if(gesture?.pointer!==e.pointerId) return;
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
    const travel=Math.hypot(dx,dy);
    if(travel>=10) gesture.dragged=true;
    if(!gesture.dragged || travel<4) return;
    touchAiming=true;
    if(Math.abs(dx)>4) face(Math.sign(dx));
    aimPitch=Math.atan2(dy,Math.abs(dx));
  }
  grapple.addEventListener('pointermove',updateGrapple);
  grapple.addEventListener('pointerup',e=>{
    if(gesture?.pointer!==e.pointerId) return;
    updateGrapple(e);
    const tapped=!gesture.dragged;
    gesture=null;
    touchAiming=false;
    if(tapped && mode==='run' && !mobilePortrait) fire();
  });
  for(const name of ['pointercancel','lostpointercapture']) {
    grapple.addEventListener(name,e=>{
      if(gesture?.pointer!==e.pointerId) return;
      gesture=null;
      touchAiming=false;
    });
  }
  $('touch-jump').addEventListener('pointerdown',e=>{
    e.preventDefault();
    if(mode==='run' && !mobilePortrait) jump();
  });
  $('touch-pause').onclick=()=>show('pause');

  async function toggleFullscreen() {
    setMenu(false);
    const status=$('mobile-status');
    status.hidden=true;
    if(document.fullscreenElement) {
      try { await document.exitFullscreen(); } catch {}
      return;
    }
    try {
      if(!stage.requestFullscreen) throw new Error('Fullscreen unavailable');
      await stage.requestFullscreen();
    } catch {
      status.textContent=/iPhone|iPad|iPod/i.test(navigator.userAgent) || navigator.platform==='MacIntel'
        ? 'For an app-style view, use Safari’s Add to Home Screen.'
        : 'Fullscreen is unavailable in this browser. Rotate sideways to play.';
      status.hidden=false;
      return;
    }
    try { await screen.orientation?.lock?.('landscape'); } catch {}
  }
  fullscreen.onclick=$('rotate-fullscreen').onclick=toggleFullscreen;
  document.addEventListener('fullscreenchange',()=>{
    const label=document.fullscreenElement?'Exit fullscreen':'Fullscreen';
    fullscreen.textContent=label;
    $('rotate-fullscreen').textContent=label;
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && mode==='run') show('pause');
  });
}
